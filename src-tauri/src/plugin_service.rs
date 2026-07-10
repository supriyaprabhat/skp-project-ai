use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Component, Path, PathBuf},
    process::Command,
    time::{SystemTime, UNIX_EPOCH},
};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PluginMetadata {
    pub id: String,
    pub name: String,
    pub version: String,
    pub author: String,
    pub description: String,
    pub category: String,
    pub permissions: Vec<String>,
    pub tools_provided: Vec<String>,
    pub entry_point: Option<String>,
    pub homepage: Option<String>,
    pub repository: Option<String>,
    pub installed_at: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginState {
    pub installed_plugins: Vec<PluginMetadata>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginInstallInput {
    pub project_path: String,
    pub source_type: String,
    pub source_path: String,
    pub metadata: Option<PluginMetadata>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginIdInput {
    pub project_path: String,
    pub plugin_id: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginEnabledInput {
    pub project_path: String,
    pub plugin_id: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PluginEventInput {
    pub project_path: String,
    pub event_type: String,
    pub summary: String,
}

#[derive(Debug)]
pub enum PluginError {
    InvalidProjectPath,
    InvalidPlugin(String),
    InvalidSource(String),
    PluginNotFound,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for PluginError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::InvalidPlugin(message) => write!(formatter, "{message}"),
            Self::InvalidSource(message) => write!(formatter, "{message}"),
            Self::PluginNotFound => write!(formatter, "Plugin not found."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for PluginError {}

pub fn plugin_state(input: PluginProjectInput) -> Result<PluginState, PluginError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_plugin_dirs(&project_path)?;
    Ok(PluginState {
        installed_plugins: read_plugins(&project_path),
    })
}

pub fn install_plugin(input: PluginInstallInput) -> Result<PluginState, PluginError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_plugin_dirs(&project_path)?;
    let source_path = validate_source_path(&input.source_path)?;

    let provided_metadata = input.metadata.is_some();
    let source_metadata = match input.source_type.as_str() {
        "folder" => read_metadata_from_folder(&source_path)?,
        "zip" => None,
        _ => {
            return Err(PluginError::InvalidSource(
                "Plugins can be imported from a folder or ZIP file only.".to_string(),
            ))
        }
    };
    let fallback_name = source_path
        .file_stem()
        .or_else(|| source_path.file_name())
        .and_then(|value| value.to_str())
        .unwrap_or("Local Plugin");
    let mut plugin = normalize_plugin_metadata(
        input.metadata.or(source_metadata),
        fallback_name,
        input.source_type.as_str(),
    )?;
    let mut plugin_id = sanitize_plugin_id(&plugin.id)?;
    plugin.id = plugin_id.clone();
    plugin.installed_at = now_timestamp();
    plugin.enabled = false;

    let install_root = installed_plugins_dir(&project_path);
    let mut destination = install_root.join(&plugin_id);
    if destination.exists() {
        return Err(PluginError::InvalidPlugin(format!(
            "Plugin ID already installed: {plugin_id}"
        )));
    }
    fs::create_dir_all(&destination).map_err(|error| map_io_error(error, &destination))?;

    match input.source_type.as_str() {
        "folder" => copy_plugin_folder(&source_path, &destination)?,
        "zip" => extract_plugin_zip(&source_path, &destination)?,
        _ => unreachable!(),
    }

    if let Some(extracted_metadata) = read_metadata_from_folder(&destination)? {
        if provided_metadata {
            plugin = merge_extracted_metadata(plugin, extracted_metadata)?;
        } else {
            plugin = normalize_plugin_metadata(Some(extracted_metadata), fallback_name, "folder")?;
            let extracted_id = sanitize_plugin_id(&plugin.id)?;
            if extracted_id != plugin_id {
                let new_destination = install_root.join(&extracted_id);
                if new_destination.exists() {
                    return Err(PluginError::InvalidPlugin(format!(
                        "Plugin ID already installed: {extracted_id}"
                    )));
                }
                fs::rename(&destination, &new_destination)
                    .map_err(|error| map_io_error(error, &new_destination))?;
                destination = new_destination;
                plugin_id = extracted_id;
            }
        }
        plugin.id = plugin_id.clone();
        plugin.installed_at = now_timestamp();
        plugin.enabled = false;
    }

    write_plugin_manifest(&destination, &plugin)?;
    let mut plugins = read_plugins(&project_path);
    plugins.push(plugin.clone());
    plugins.sort_by_key(|plugin| plugin.name.to_lowercase());
    write_plugins(&project_path, &plugins)?;
    append_timeline_event(&project_path, "plugin_installed", &plugin.name)?;
    plugin_state(PluginProjectInput {
        project_path: input.project_path,
    })
}

pub fn set_plugin_enabled(input: PluginEnabledInput) -> Result<PluginState, PluginError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_plugin_dirs(&project_path)?;
    let mut plugins = read_plugins(&project_path);
    let plugin = plugins
        .iter_mut()
        .find(|plugin| plugin.id == input.plugin_id)
        .ok_or(PluginError::PluginNotFound)?;
    plugin.enabled = input.enabled;
    let name = plugin.name.clone();
    write_plugins(&project_path, &plugins)?;
    append_timeline_event(
        &project_path,
        if input.enabled {
            "plugin_enabled"
        } else {
            "plugin_disabled"
        },
        &name,
    )?;
    plugin_state(PluginProjectInput {
        project_path: input.project_path,
    })
}

pub fn delete_plugin(input: PluginIdInput) -> Result<PluginState, PluginError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_plugin_dirs(&project_path)?;
    let plugin_id = sanitize_plugin_id(&input.plugin_id)?;
    let mut plugins = read_plugins(&project_path);
    let position = plugins
        .iter()
        .position(|plugin| plugin.id == plugin_id)
        .ok_or(PluginError::PluginNotFound)?;
    let plugin = plugins.remove(position);
    let destination = installed_plugins_dir(&project_path).join(&plugin_id);
    if destination.exists() {
        fs::remove_dir_all(&destination).map_err(|error| map_io_error(error, &destination))?;
    }
    write_plugins(&project_path, &plugins)?;
    append_timeline_event(&project_path, "plugin_deleted", &plugin.name)?;
    plugin_state(PluginProjectInput {
        project_path: input.project_path,
    })
}

pub fn record_plugin_event(input: PluginEventInput) -> Result<(), PluginError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_plugin_dirs(&project_path)?;
    append_timeline_event(&project_path, &input.event_type, &input.summary)
}

fn normalize_plugin_metadata(
    metadata: Option<PluginMetadata>,
    fallback_name: &str,
    source_type: &str,
) -> Result<PluginMetadata, PluginError> {
    let now = now_timestamp();
    let mut plugin = metadata.unwrap_or_else(|| PluginMetadata {
        id: slugify(fallback_name),
        name: fallback_name.to_string(),
        version: "0.1.0".to_string(),
        author: "Local".to_string(),
        description: format!("Imported {source_type} plugin."),
        category: "Local".to_string(),
        permissions: Vec::new(),
        tools_provided: Vec::new(),
        entry_point: None,
        homepage: None,
        repository: None,
        installed_at: now.clone(),
        enabled: false,
    });
    plugin.name = required_text(plugin.name, "Plugin name is required.")?;
    plugin.id = if plugin.id.trim().is_empty() {
        slugify(&plugin.name)
    } else {
        plugin.id
    };
    plugin.id = sanitize_plugin_id(&plugin.id)?;
    plugin.version = default_text(plugin.version, "0.1.0");
    plugin.author = default_text(plugin.author, "Local");
    plugin.description = default_text(plugin.description, "Local SKP plugin.");
    plugin.category = default_text(plugin.category, "Local");
    plugin.installed_at = now;
    plugin.enabled = false;
    Ok(plugin)
}

fn merge_extracted_metadata(
    mut current: PluginMetadata,
    extracted: PluginMetadata,
) -> Result<PluginMetadata, PluginError> {
    let extracted = normalize_plugin_metadata(Some(extracted), &current.name, "folder")?;
    current.name = extracted.name;
    current.version = extracted.version;
    current.author = extracted.author;
    current.description = extracted.description;
    current.category = extracted.category;
    current.permissions = extracted.permissions;
    current.tools_provided = extracted.tools_provided;
    current.entry_point = extracted.entry_point;
    current.homepage = extracted.homepage;
    current.repository = extracted.repository;
    Ok(current)
}

fn read_metadata_from_folder(path: &Path) -> Result<Option<PluginMetadata>, PluginError> {
    let candidates = [
        path.join("plugin.json"),
        path.join(".skp-plugin").join("plugin.json"),
        path.join(".codex-plugin").join("plugin.json"),
    ];
    for candidate in candidates {
        if candidate.is_file() {
            let content =
                fs::read_to_string(&candidate).map_err(|error| map_io_error(error, &candidate))?;
            let metadata = serde_json::from_str::<PluginMetadata>(&content).map_err(|error| {
                PluginError::InvalidPlugin(format!(
                    "Invalid plugin metadata in {}: {error}",
                    candidate.to_string_lossy()
                ))
            })?;
            return Ok(Some(metadata));
        }
    }
    Ok(None)
}

fn write_plugin_manifest(destination: &Path, plugin: &PluginMetadata) -> Result<(), PluginError> {
    let manifest_path = destination.join("plugin.json");
    let content =
        serde_json::to_string_pretty(plugin).map_err(|error| PluginError::Io(error.to_string()))?;
    fs::write(&manifest_path, format!("{content}\n"))
        .map_err(|error| map_io_error(error, &manifest_path))
}

fn copy_plugin_folder(source: &Path, destination: &Path) -> Result<(), PluginError> {
    for entry in fs::read_dir(source).map_err(|error| map_io_error(error, source))? {
        let entry = entry.map_err(|error| PluginError::Io(error.to_string()))?;
        let source_path = entry.path();
        let relative = source_path
            .strip_prefix(source)
            .map_err(|_| PluginError::InvalidProjectPath)?;
        if is_ignored_import_path(relative) {
            continue;
        }
        let target_path = destination.join(relative);
        if source_path.is_dir() {
            fs::create_dir_all(&target_path).map_err(|error| map_io_error(error, &target_path))?;
            copy_plugin_folder(&source_path, &target_path)?;
        } else if source_path.is_file() {
            if let Some(parent) = target_path.parent() {
                fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
            }
            fs::copy(&source_path, &target_path)
                .map_err(|error| map_io_error(error, &target_path))?;
        }
    }
    Ok(())
}

fn extract_plugin_zip(zip_path: &Path, destination: &Path) -> Result<(), PluginError> {
    if !zip_path.is_file() {
        return Err(PluginError::InvalidSource(format!(
            "ZIP file unavailable: {}",
            zip_path.to_string_lossy()
        )));
    }
    let script = r#"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$ZipPath = $env:SKP_PLUGIN_ZIP_PATH
$Destination = $env:SKP_PLUGIN_DESTINATION
$dest = [System.IO.Path]::GetFullPath($Destination)
$archive = [System.IO.Compression.ZipFile]::OpenRead($ZipPath)
try {
  foreach ($entry in $archive.Entries) {
    if ([string]::IsNullOrWhiteSpace($entry.FullName)) { continue }
    $target = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($dest, $entry.FullName))
    if (-not $target.StartsWith($dest, [System.StringComparison]::OrdinalIgnoreCase)) {
      throw "Unsafe ZIP entry: $($entry.FullName)"
    }
    if ($entry.FullName.EndsWith("/") -or $entry.FullName.EndsWith("\")) {
      [System.IO.Directory]::CreateDirectory($target) | Out-Null
      continue
    }
    [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($target)) | Out-Null
    [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $target, $true)
  }
}
finally {
  $archive.Dispose()
}
"#;
    let output = Command::new("powershell")
        .args([
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-Command",
            script,
        ])
        .env("SKP_PLUGIN_ZIP_PATH", zip_path)
        .env("SKP_PLUGIN_DESTINATION", destination)
        .output()
        .map_err(|error| PluginError::Io(format!("Unable to extract ZIP plugin: {error}")))?;
    if output.status.success() {
        Ok(())
    } else {
        Err(PluginError::InvalidSource(
            String::from_utf8_lossy(&output.stderr).trim().to_string(),
        ))
    }
}

fn read_plugins(project_path: &Path) -> Vec<PluginMetadata> {
    fs::read_to_string(plugins_json_path(project_path))
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<PluginMetadata>>(&content).ok())
        .unwrap_or_default()
}

fn write_plugins(project_path: &Path, plugins: &[PluginMetadata]) -> Result<(), PluginError> {
    let plugins_path = plugins_json_path(project_path);
    if let Some(parent) = plugins_path.parent() {
        fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
    }
    let content = serde_json::to_string_pretty(plugins)
        .map_err(|error| PluginError::Io(error.to_string()))?;
    fs::write(&plugins_path, format!("{content}\n"))
        .map_err(|error| map_io_error(error, &plugins_path))
}

fn ensure_plugin_dirs(project_path: &Path) -> Result<(), PluginError> {
    fs::create_dir_all(installed_plugins_dir(project_path))
        .map_err(|error| map_io_error(error, &installed_plugins_dir(project_path)))?;
    let plugins_path = plugins_json_path(project_path);
    if !plugins_path.exists() {
        write_plugins(project_path, &[])?;
    }
    Ok(())
}

fn plugins_json_path(project_path: &Path) -> PathBuf {
    project_path
        .join(".skp")
        .join("plugins")
        .join("plugins.json")
}

fn installed_plugins_dir(project_path: &Path) -> PathBuf {
    project_path.join(".skp").join("plugins").join("installed")
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, PluginError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(PluginError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.is_dir() {
        return Err(PluginError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn validate_source_path(source_path: &str) -> Result<PathBuf, PluginError> {
    let trimmed = source_path.trim();
    if trimmed.is_empty() {
        return Err(PluginError::InvalidSource(
            "Plugin source path is required.".to_string(),
        ));
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() {
        return Err(PluginError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn sanitize_plugin_id(value: &str) -> Result<String, PluginError> {
    let id = slugify(value);
    if id.is_empty() {
        return Err(PluginError::InvalidPlugin(
            "Plugin ID must contain letters or numbers.".to_string(),
        ));
    }
    Ok(id)
}

fn slugify(value: &str) -> String {
    let mut output = String::new();
    let mut previous_dash = false;
    for character in value.trim().chars() {
        if character.is_ascii_alphanumeric() {
            output.push(character.to_ascii_lowercase());
            previous_dash = false;
        } else if !previous_dash {
            output.push('-');
            previous_dash = true;
        }
    }
    output.trim_matches('-').to_string()
}

fn required_text(value: String, message: &str) -> Result<String, PluginError> {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return Err(PluginError::InvalidPlugin(message.to_string()));
    }
    Ok(trimmed.to_string())
}

fn default_text(value: String, fallback: &str) -> String {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.to_string()
    }
}

fn is_ignored_import_path(relative: &Path) -> bool {
    relative.components().any(|component| match component {
        Component::Normal(value) => matches!(
            value.to_string_lossy().as_ref(),
            ".git" | "node_modules" | "vendor" | "dist" | "build" | ".skp"
        ),
        Component::ParentDir | Component::RootDir | Component::Prefix(_) => true,
        _ => false,
    })
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), PluginError> {
    let timeline_path = project_path.join(".skp").join("timeline.json");
    let mut events = fs::read_to_string(&timeline_path)
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<Value>>(&content).ok())
        .unwrap_or_default();
    events.push(json!({
        "type": event_type,
        "timestamp": now_timestamp(),
        "summary": summary,
    }));
    if let Some(parent) = timeline_path.parent() {
        fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
    }
    fs::write(&timeline_path, format!("{}\n", Value::Array(events)))
        .map_err(|error| map_io_error(error, &timeline_path))
}

fn map_io_error(error: io::Error, path: &Path) -> PluginError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => PluginError::PermissionDenied(path_text),
        ErrorKind::NotFound => PluginError::FolderUnavailable(path_text),
        _ => PluginError::Io(format!("{path_text}: {error}")),
    }
}

fn now_timestamp() -> String {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn installs_folder_plugin_and_toggles_state() {
        let root = temp_path("plugin-folder");
        let _ = fs::remove_dir_all(&root);
        let project = root.join("project");
        let source = root.join("source");
        fs::create_dir_all(&project).expect("project");
        fs::create_dir_all(&source).expect("source");
        fs::write(source.join("plugin.json"), sample_manifest("Local Helper")).expect("manifest");
        fs::write(source.join("README.md"), "plugin readme").expect("readme");

        let state = install_plugin(PluginInstallInput {
            project_path: project.to_string_lossy().to_string(),
            source_type: "folder".to_string(),
            source_path: source.to_string_lossy().to_string(),
            metadata: None,
        })
        .expect("install");
        assert_eq!(state.installed_plugins.len(), 1);
        assert!(!state.installed_plugins[0].enabled);
        assert!(project
            .join(".skp/plugins/installed/local-helper/README.md")
            .is_file());

        let state = set_plugin_enabled(PluginEnabledInput {
            project_path: project.to_string_lossy().to_string(),
            plugin_id: "local-helper".to_string(),
            enabled: true,
        })
        .expect("enable");
        assert!(state.installed_plugins[0].enabled);

        let state = delete_plugin(PluginIdInput {
            project_path: project.to_string_lossy().to_string(),
            plugin_id: "local-helper".to_string(),
        })
        .expect("delete");
        assert!(state.installed_plugins.is_empty());
        assert!(!project.join(".skp/plugins/installed/local-helper").exists());
        let timeline = fs::read_to_string(project.join(".skp/timeline.json")).expect("timeline");
        assert!(timeline.contains("plugin_installed"));
        assert!(timeline.contains("plugin_enabled"));
        assert!(timeline.contains("plugin_deleted"));
        let _ = fs::remove_dir_all(root);
    }

    #[test]
    fn installs_zip_plugin() {
        let root = temp_path("plugin-zip");
        let _ = fs::remove_dir_all(&root);
        let project = root.join("project");
        let source = root.join("source");
        let zip_path = root.join("plugin.zip");
        fs::create_dir_all(&project).expect("project");
        fs::create_dir_all(&source).expect("source");
        fs::write(source.join("plugin.json"), sample_manifest("Zip Helper")).expect("manifest");
        fs::write(source.join("index.js"), "module.exports = {};").expect("file");
        create_zip(&source, &zip_path);

        let state = install_plugin(PluginInstallInput {
            project_path: project.to_string_lossy().to_string(),
            source_type: "zip".to_string(),
            source_path: zip_path.to_string_lossy().to_string(),
            metadata: None,
        })
        .expect("install zip");
        assert_eq!(state.installed_plugins[0].id, "zip-helper");
        assert!(project
            .join(".skp/plugins/installed/zip-helper/index.js")
            .is_file());
        let _ = fs::remove_dir_all(root);
    }

    fn sample_manifest(name: &str) -> String {
        format!(
            r#"{{
  "id": "{}",
  "name": "{name}",
  "version": "1.0.0",
  "author": "SKP",
  "description": "Test plugin",
  "category": "Testing",
  "permissions": ["read_file"],
  "toolsProvided": ["helper"],
  "entryPoint": "index.js",
  "homepage": null,
  "repository": null,
  "installedAt": "0",
  "enabled": true
}}"#,
            slugify(name)
        )
    }

    fn create_zip(source: &Path, zip_path: &Path) {
        let script = "Compress-Archive -Path (Join-Path $env:SKP_ZIP_SOURCE '*') -DestinationPath $env:SKP_ZIP_DESTINATION -Force";
        let output = Command::new("powershell")
            .args([
                "-NoProfile",
                "-ExecutionPolicy",
                "Bypass",
                "-Command",
                script,
            ])
            .env("SKP_ZIP_SOURCE", source)
            .env("SKP_ZIP_DESTINATION", zip_path)
            .output()
            .expect("run compress archive");
        assert!(
            output.status.success(),
            "{}",
            String::from_utf8_lossy(&output.stderr)
        );
    }

    fn temp_path(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-{label}-{}", now_timestamp()))
    }
}
