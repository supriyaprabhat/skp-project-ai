use crate::workspace_service::initialize_project_folder;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Component, Path, PathBuf},
    process::Command,
    time::SystemTime,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateMetadata {
    pub id: String,
    pub name: String,
    pub description: String,
    pub category: String,
    pub framework: String,
    pub language: String,
    pub version: String,
    pub author: String,
    pub tags: Vec<String>,
    pub source_type: String,
    pub source_path: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateProjectResult {
    pub project_path: String,
    pub project_name: String,
    pub recent_template_used: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateProjectInput {
    pub template: TemplateMetadata,
    pub project_name: String,
    pub destination_folder: String,
}

#[derive(Debug)]
pub enum TemplateError {
    InvalidProjectName,
    InvalidPath,
    InvalidTemplate(String),
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for TemplateError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectName => write!(formatter, "Project name is required."),
            Self::InvalidPath => write!(formatter, "Invalid template or destination path."),
            Self::InvalidTemplate(message) => write!(formatter, "{message}"),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for TemplateError {}

pub fn create_project_from_template(
    input: TemplateProjectInput,
) -> Result<TemplateProjectResult, TemplateError> {
    let project_name = sanitize_project_name(&input.project_name)?;
    let destination_folder = validate_folder(&input.destination_folder)?;
    let project_path = destination_folder.join(&project_name);
    if project_path.exists() {
        return Err(TemplateError::InvalidTemplate(format!(
            "Destination project already exists: {}",
            project_path.to_string_lossy()
        )));
    }
    fs::create_dir_all(&project_path).map_err(|error| map_io_error(error, &project_path))?;

    match input.template.source_type.as_str() {
        "builtIn" => write_builtin_template(&project_path, &input.template, &project_name)?,
        "folder" => copy_folder_template(
            &validate_folder(&input.template.source_path)?,
            &project_path,
        )?,
        "zip" => extract_zip_template(
            &validate_file(&input.template.source_path, "zip")?,
            &project_path,
        )?,
        "json" => apply_json_template(
            &validate_file(&input.template.source_path, "json")?,
            &project_path,
        )?,
        _ => {
            return Err(TemplateError::InvalidTemplate(
                "Unsupported template source type.".to_string(),
            ))
        }
    }

    write_generated_docs(&project_path, &input.template, &project_name)?;
    initialize_project_folder(
        project_path.to_string_lossy().to_string(),
        "create".to_string(),
    )
    .map_err(|error| TemplateError::Io(error.to_string()))?;
    append_timeline_event(
        &project_path,
        "project_created_from_template",
        &format!("{} from {}", project_name, input.template.name),
    )?;

    Ok(TemplateProjectResult {
        project_path: project_path.to_string_lossy().to_string(),
        project_name,
        recent_template_used: input.template.name,
    })
}

fn write_builtin_template(
    project_path: &Path,
    template: &TemplateMetadata,
    project_name: &str,
) -> Result<(), TemplateError> {
    let package_json = json!({
        "name": project_name.to_lowercase().replace(' ', "-"),
        "version": "0.1.0",
        "private": true,
        "description": template.description,
        "scripts": {
            "dev": "echo \"Open this generated project in VS Code and install the selected stack.\"",
            "build": "echo \"Configure build command for this template.\"",
            "test": "echo \"Configure tests for this template.\""
        }
    });
    fs::write(
        project_path.join("package.json"),
        format!(
            "{}\n",
            serde_json::to_string_pretty(&package_json)
                .map_err(|error| TemplateError::Io(error.to_string()))?
        ),
    )
    .map_err(|error| map_io_error(error, &project_path.join("package.json")))?;
    fs::create_dir_all(project_path.join("src"))
        .map_err(|error| map_io_error(error, &project_path.join("src")))?;
    fs::write(
        project_path.join("src").join("README.md"),
        format!(
            "# {project_name} Source\n\nTemplate category: {}\n",
            template.category
        ),
    )
    .map_err(|error| map_io_error(error, &project_path.join("src/README.md")))?;
    Ok(())
}

fn copy_folder_template(source: &Path, destination: &Path) -> Result<(), TemplateError> {
    for entry in fs::read_dir(source).map_err(|error| map_io_error(error, source))? {
        let entry = entry.map_err(|error| TemplateError::Io(error.to_string()))?;
        let source_path = entry.path();
        let relative = source_path
            .strip_prefix(source)
            .map_err(|_| TemplateError::InvalidPath)?;
        if is_internal_or_heavy(relative) {
            continue;
        }
        let target_path = destination.join(relative);
        if source_path.is_dir() {
            fs::create_dir_all(&target_path).map_err(|error| map_io_error(error, &target_path))?;
            copy_folder_template(&source_path, &target_path)?;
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

fn extract_zip_template(zip_path: &Path, destination: &Path) -> Result<(), TemplateError> {
    let script = r#"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$ZipPath = $env:SKP_TEMPLATE_ZIP_PATH
$Destination = $env:SKP_TEMPLATE_DESTINATION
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
        .env("SKP_TEMPLATE_ZIP_PATH", zip_path)
        .env("SKP_TEMPLATE_DESTINATION", destination)
        .output()
        .map_err(|error| TemplateError::Io(format!("Unable to extract ZIP: {error}")))?;
    if output.status.success() {
        Ok(())
    } else {
        Err(TemplateError::Io(
            String::from_utf8_lossy(&output.stderr).trim().to_string(),
        ))
    }
}

fn apply_json_template(path: &Path, destination: &Path) -> Result<(), TemplateError> {
    let content = fs::read_to_string(path).map_err(|error| map_io_error(error, path))?;
    let value: Value = serde_json::from_str(&content).map_err(|error| {
        TemplateError::InvalidTemplate(format!("Invalid JSON template: {error}"))
    })?;
    let files = value
        .get("files")
        .and_then(Value::as_array)
        .ok_or_else(|| {
            TemplateError::InvalidTemplate("JSON template requires a files array.".to_string())
        })?;
    for file in files {
        let relative = file.get("path").and_then(Value::as_str).ok_or_else(|| {
            TemplateError::InvalidTemplate("Template file path is missing.".to_string())
        })?;
        let safe_path = validate_relative_path(relative)?;
        let file_content = file.get("content").and_then(Value::as_str).unwrap_or("");
        let target = destination.join(safe_path);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
        }
        fs::write(&target, file_content).map_err(|error| map_io_error(error, &target))?;
    }
    Ok(())
}

fn write_generated_docs(
    project_path: &Path,
    template: &TemplateMetadata,
    project_name: &str,
) -> Result<(), TemplateError> {
    fs::write(
        project_path.join("README.md"),
        format!(
            "# {project_name}\n\nGenerated by SKP from the **{}** template.\n\n## Stack\n- Category: {}\n- Framework: {}\n- Language: {}\n\nOpen this project in VS Code to continue setup.\n",
            template.name, template.category, template.framework, template.language
        ),
    )
    .map_err(|error| map_io_error(error, &project_path.join("README.md")))?;
    fs::write(
        project_path.join("SETUP.md"),
        format!(
            "# Setup\n\n1. Open the project in VS Code.\n2. Review `.env.example`.\n3. Install dependencies for {}.\n4. Run the framework-specific dev command.\n",
            template.framework
        ),
    )
    .map_err(|error| map_io_error(error, &project_path.join("SETUP.md")))?;
    let env_path = project_path.join(".env.example");
    if !env_path.exists() {
        fs::write(&env_path, "APP_NAME=\nAPP_ENV=local\n")
            .map_err(|error| map_io_error(error, &env_path))?;
    }
    Ok(())
}

fn sanitize_project_name(value: &str) -> Result<String, TemplateError> {
    let trimmed = value.trim();
    if trimmed.is_empty()
        || trimmed.contains("..")
        || trimmed.contains('/')
        || trimmed.contains('\\')
        || trimmed.contains(':')
    {
        return Err(TemplateError::InvalidProjectName);
    }
    Ok(trimmed.to_string())
}

fn validate_folder(path: &str) -> Result<PathBuf, TemplateError> {
    let path = PathBuf::from(path.trim());
    if path.exists() && path.is_dir() {
        Ok(path)
    } else {
        Err(TemplateError::FolderUnavailable(
            path.to_string_lossy().to_string(),
        ))
    }
}

fn validate_file(path: &str, extension: &str) -> Result<PathBuf, TemplateError> {
    let path = PathBuf::from(path.trim());
    if !path.exists() || !path.is_file() {
        return Err(TemplateError::FolderUnavailable(
            path.to_string_lossy().to_string(),
        ));
    }
    if path.extension().and_then(|value| value.to_str()) != Some(extension) {
        return Err(TemplateError::InvalidTemplate(format!(
            "Expected a .{extension} template file."
        )));
    }
    Ok(path)
}

fn validate_relative_path(path: &str) -> Result<PathBuf, TemplateError> {
    let candidate = PathBuf::from(path.trim());
    if candidate.is_absolute()
        || candidate.components().any(|component| {
            matches!(
                component,
                Component::ParentDir | Component::Prefix(_) | Component::RootDir
            )
        })
    {
        return Err(TemplateError::InvalidPath);
    }
    Ok(candidate)
}

fn is_internal_or_heavy(path: &Path) -> bool {
    path.components().any(|component| {
        matches!(
            component.as_os_str().to_str(),
            Some(".git" | ".skp" | "node_modules" | "vendor" | "dist" | "build")
        )
    })
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), TemplateError> {
    let timeline_path = project_path.join(".skp").join("timeline.json");
    let mut events = fs::read_to_string(&timeline_path)
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<Value>>(&content).ok())
        .unwrap_or_default();
    events.push(json!({
        "type": event_type,
        "timestamp": timestamp(),
        "summary": summary,
    }));
    fs::write(&timeline_path, format!("{}\n", Value::Array(events)))
        .map_err(|error| map_io_error(error, &timeline_path))
}

fn map_io_error(error: io::Error, path: &Path) -> TemplateError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => TemplateError::PermissionDenied(path_text),
        ErrorKind::NotFound => TemplateError::FolderUnavailable(path_text),
        _ => TemplateError::Io(format!("{path_text}: {error}")),
    }
}

fn timestamp() -> String {
    SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn creates_project_from_json_template() {
        let root = std::env::temp_dir().join(format!("skp-template-{}", timestamp()));
        let template_path = root.join("template.json");
        let destination = root.join("projects");
        fs::create_dir_all(&destination).expect("destination");
        fs::write(
            &template_path,
            r#"{"files":[{"path":"src/app.txt","content":"hello"}]}"#,
        )
        .expect("template");
        let template = TemplateMetadata {
            id: "json-test".to_string(),
            name: "JSON Test".to_string(),
            description: "Test".to_string(),
            category: "React Dashboard".to_string(),
            framework: "React".to_string(),
            language: "TypeScript".to_string(),
            version: "1.0.0".to_string(),
            author: "SKP".to_string(),
            tags: vec!["test".to_string()],
            source_type: "json".to_string(),
            source_path: template_path.to_string_lossy().to_string(),
            created_at: timestamp(),
            updated_at: timestamp(),
        };
        let result = create_project_from_template(TemplateProjectInput {
            template,
            project_name: "Generated".to_string(),
            destination_folder: destination.to_string_lossy().to_string(),
        })
        .expect("create project");
        let project_path = PathBuf::from(result.project_path);
        assert!(project_path.join(".skp").is_dir());
        assert!(project_path.join("src/app.txt").is_file());
        assert!(project_path.join("README.md").is_file());
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn creates_project_from_folder_template() {
        let root = std::env::temp_dir().join(format!("skp-template-folder-{}", timestamp()));
        let source = root.join("source");
        let destination = root.join("projects");
        fs::create_dir_all(source.join("src")).expect("source");
        fs::create_dir_all(&destination).expect("destination");
        fs::write(source.join("src/app.txt"), "folder").expect("source file");
        let template = sample_template("folder", source.to_string_lossy().to_string());
        let result = create_project_from_template(TemplateProjectInput {
            template,
            project_name: "FolderGenerated".to_string(),
            destination_folder: destination.to_string_lossy().to_string(),
        })
        .expect("create project");
        let project_path = PathBuf::from(result.project_path);
        assert!(project_path.join(".skp").is_dir());
        assert!(project_path.join("src/app.txt").is_file());
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn creates_project_from_zip_template() {
        let root = std::env::temp_dir().join(format!("skp-template-zip-{}", timestamp()));
        let source = root.join("source");
        let destination = root.join("projects");
        let zip_path = root.join("template.zip");
        fs::create_dir_all(source.join("src")).expect("source");
        fs::create_dir_all(&destination).expect("destination");
        fs::write(source.join("src/app.txt"), "zip").expect("source file");
        let script = "& { param($Source, $Zip) Compress-Archive -Path (Join-Path $Source '*') -DestinationPath $Zip -Force }";
        let output = Command::new("powershell")
            .args([
                "-NoProfile",
                "-ExecutionPolicy",
                "Bypass",
                "-Command",
                script,
                source.to_string_lossy().as_ref(),
                zip_path.to_string_lossy().as_ref(),
            ])
            .output()
            .expect("zip command");
        assert!(output.status.success());
        let template = sample_template("zip", zip_path.to_string_lossy().to_string());
        let result = create_project_from_template(TemplateProjectInput {
            template,
            project_name: "ZipGenerated".to_string(),
            destination_folder: destination.to_string_lossy().to_string(),
        })
        .expect("create project");
        let project_path = PathBuf::from(result.project_path);
        assert!(project_path.join(".skp").is_dir());
        assert!(project_path.join("src/app.txt").is_file());
        fs::remove_dir_all(root).expect("cleanup");
    }

    #[test]
    fn rejects_path_traversal_in_json_template() {
        assert!(validate_relative_path("../escape.txt").is_err());
        assert!(sanitize_project_name("bad/name").is_err());
    }

    fn sample_template(source_type: &str, source_path: String) -> TemplateMetadata {
        TemplateMetadata {
            id: format!("{source_type}-test"),
            name: format!("{source_type} Test"),
            description: "Test".to_string(),
            category: "React Dashboard".to_string(),
            framework: "React".to_string(),
            language: "TypeScript".to_string(),
            version: "1.0.0".to_string(),
            author: "SKP".to_string(),
            tags: vec!["test".to_string()],
            source_type: source_type.to_string(),
            source_path,
            created_at: timestamp(),
            updated_at: timestamp(),
        }
    }
}
