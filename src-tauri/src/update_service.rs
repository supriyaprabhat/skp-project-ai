use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    process::Command,
    time::SystemTime,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSettings {
    pub check_on_startup: bool,
    pub channel: String,
    pub show_release_notes: bool,
    pub metadata_url: String,
    pub github_releases_url: String,
    pub manual_metadata_json: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateSettingsInput {
    pub project_path: String,
    pub settings: UpdateSettings,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateUrlInput {
    pub project_path: String,
    pub url: String,
}

#[derive(Debug)]
pub enum UpdateError {
    InvalidProjectPath,
    InvalidUrl,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for UpdateError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::InvalidUrl => write!(formatter, "Update URL must be an http or https URL."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for UpdateError {}

pub fn get_update_settings(input: UpdateProjectInput) -> Result<UpdateSettings, UpdateError> {
    let project_path = validate_project_path(&input.project_path)?;
    Ok(read_update_settings(&project_path))
}

pub fn save_update_settings(input: UpdateSettingsInput) -> Result<UpdateSettings, UpdateError> {
    let project_path = validate_project_path(&input.project_path)?;
    let settings = sanitize_settings(input.settings);
    write_update_settings(&project_path, &settings)?;
    Ok(settings)
}

pub fn open_update_release(input: UpdateUrlInput) -> Result<(), UpdateError> {
    let project_path = validate_project_path(&input.project_path)?;
    let url = validate_url(&input.url)?;
    Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", &url])
        .spawn()
        .map_err(|error| UpdateError::Io(format!("Release page could not be opened: {error}")))?;
    append_timeline_event(&project_path, "update_release_opened", &url)
}

fn read_update_settings(project_path: &Path) -> UpdateSettings {
    read_project_settings(project_path)
        .get("updates")
        .cloned()
        .and_then(|value| serde_json::from_value::<UpdateSettings>(value).ok())
        .map(sanitize_settings)
        .unwrap_or_else(default_update_settings)
}

fn write_update_settings(
    project_path: &Path,
    settings: &UpdateSettings,
) -> Result<(), UpdateError> {
    let path = project_path.join(".skp").join("settings.json");
    let mut content = read_project_settings(project_path)
        .as_object()
        .cloned()
        .unwrap_or_default();
    content.insert(
        "updates".to_string(),
        serde_json::to_value(settings).map_err(|error| UpdateError::Io(error.to_string()))?,
    );
    write_file(&path, &format!("{}\n", Value::Object(content)))
}

fn read_project_settings(project_path: &Path) -> Value {
    fs::read_to_string(project_path.join(".skp").join("settings.json"))
        .ok()
        .and_then(|content| serde_json::from_str::<Value>(&content).ok())
        .unwrap_or_else(|| json!({}))
}

fn default_update_settings() -> UpdateSettings {
    UpdateSettings {
        check_on_startup: false,
        channel: "stable".to_string(),
        show_release_notes: true,
        metadata_url: String::new(),
        github_releases_url: "https://github.com/example/skp/releases".to_string(),
        manual_metadata_json: sample_metadata(),
    }
}

fn sanitize_settings(mut settings: UpdateSettings) -> UpdateSettings {
    if settings.channel != "stable" && settings.channel != "beta" {
        settings.channel = "stable".to_string();
    }
    settings
}

fn sample_metadata() -> String {
    serde_json::to_string_pretty(&json!({
        "latestVersion": "0.1.1",
        "channel": "stable",
        "releaseDate": "2026-07-09",
        "downloadUrl": "https://github.com/example/skp/releases",
        "changelog": [
            "Fixed model detection",
            "Improved task board",
            "Added documentation manager"
        ]
    }))
    .unwrap_or_else(|_| "{}".to_string())
}

fn validate_url(url: &str) -> Result<String, UpdateError> {
    let trimmed = url.trim();
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        Ok(trimmed.to_string())
    } else {
        Err(UpdateError::InvalidUrl)
    }
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, UpdateError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(UpdateError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(UpdateError::FolderUnavailable(trimmed.to_string()));
    }
    fs::canonicalize(&path).map_err(|error| map_io_error(error, &path))
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), UpdateError> {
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
    write_file(&timeline_path, &format!("{}\n", Value::Array(events)))
}

fn write_file(path: &Path, content: &str) -> Result<(), UpdateError> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
    }
    fs::write(path, content).map_err(|error| map_io_error(error, path))
}

fn map_io_error(error: io::Error, path: &Path) -> UpdateError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => UpdateError::PermissionDenied(path_text),
        ErrorKind::NotFound => UpdateError::FolderUnavailable(path_text),
        _ => UpdateError::Io(format!("{path_text}: {error}")),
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
    use crate::workspace_service::initialize_project_folder;

    #[test]
    fn saves_update_settings_and_rejects_bad_url() {
        let project_path = temp_project("updates");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let mut settings = get_update_settings(UpdateProjectInput {
            project_path: project_path.to_string_lossy().to_string(),
        })
        .expect("settings");
        settings.check_on_startup = true;
        settings.channel = "beta".to_string();
        let saved = save_update_settings(UpdateSettingsInput {
            project_path: project_path.to_string_lossy().to_string(),
            settings,
        })
        .expect("save settings");
        assert!(saved.check_on_startup);
        assert_eq!(saved.channel, "beta");
        assert!(open_update_release(UpdateUrlInput {
            project_path: project_path.to_string_lossy().to_string(),
            url: "file:///tmp/skp.json".to_string(),
        })
        .is_err());
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    fn temp_project(label: &str) -> PathBuf {
        let millis = SystemTime::now()
            .duration_since(SystemTime::UNIX_EPOCH)
            .map(|duration| duration.as_millis().to_string())
            .unwrap_or_else(|_| "0".to_string());
        std::env::temp_dir().join(format!("skp-{label}-{millis}"))
    }
}
