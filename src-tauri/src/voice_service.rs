use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::SystemTime,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoiceSettings {
    pub enable_voice_input: bool,
    pub enable_text_to_speech: bool,
    pub selected_language: String,
    pub selected_voice: String,
    pub speech_rate: f32,
    pub speech_pitch: f32,
    pub auto_speak_assistant_replies: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoiceProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoiceSettingsInput {
    pub project_path: String,
    pub settings: VoiceSettings,
}

#[derive(Debug)]
pub enum VoiceError {
    InvalidProjectPath,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for VoiceError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for VoiceError {}

pub fn get_voice_settings(input: VoiceProjectInput) -> Result<VoiceSettings, VoiceError> {
    let project_path = validate_project_path(&input.project_path)?;
    Ok(read_voice_settings(&project_path))
}

pub fn save_voice_settings(input: VoiceSettingsInput) -> Result<VoiceSettings, VoiceError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut settings = input.settings;
    settings.updated_at = timestamp();
    let path = project_path.join(".skp").join("settings.json");
    let mut content = read_project_settings(&project_path)
        .as_object()
        .cloned()
        .unwrap_or_default();
    content.insert(
        "voice".to_string(),
        serde_json::to_value(&settings).map_err(|error| VoiceError::Io(error.to_string()))?,
    );
    write_file(&path, &format!("{}\n", Value::Object(content)))?;
    append_timeline_event(
        &project_path,
        "voice_settings_updated",
        "Voice settings updated",
    )?;
    Ok(settings)
}

fn read_voice_settings(project_path: &Path) -> VoiceSettings {
    read_project_settings(project_path)
        .get("voice")
        .cloned()
        .and_then(|value| serde_json::from_value::<VoiceSettings>(value).ok())
        .unwrap_or_else(default_voice_settings)
}

fn default_voice_settings() -> VoiceSettings {
    VoiceSettings {
        enable_voice_input: false,
        enable_text_to_speech: false,
        selected_language: "en-US".to_string(),
        selected_voice: "".to_string(),
        speech_rate: 1.0,
        speech_pitch: 1.0,
        auto_speak_assistant_replies: false,
        updated_at: "0".to_string(),
    }
}

fn read_project_settings(project_path: &Path) -> Value {
    fs::read_to_string(project_path.join(".skp").join("settings.json"))
        .ok()
        .and_then(|content| serde_json::from_str::<Value>(&content).ok())
        .unwrap_or_else(|| json!({}))
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, VoiceError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(VoiceError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(VoiceError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), VoiceError> {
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

fn write_file(path: &Path, content: &str) -> Result<(), VoiceError> {
    fs::write(path, content).map_err(|error| map_io_error(error, path))
}

fn map_io_error(error: io::Error, path: &Path) -> VoiceError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => VoiceError::PermissionDenied(path_text),
        ErrorKind::NotFound => VoiceError::FolderUnavailable(path_text),
        _ => VoiceError::Io(format!("{path_text}: {error}")),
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
    fn saves_voice_settings() {
        let project_path = std::env::temp_dir().join(format!("skp-voice-{}", timestamp()));
        fs::create_dir_all(&project_path).expect("project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize");
        let mut settings = default_voice_settings();
        settings.enable_voice_input = true;
        settings.selected_voice = "Test Voice".to_string();
        let saved = save_voice_settings(VoiceSettingsInput {
            project_path: project_path.to_string_lossy().to_string(),
            settings,
        })
        .expect("save");
        assert!(saved.enable_voice_input);
        assert_eq!(
            get_voice_settings(VoiceProjectInput {
                project_path: project_path.to_string_lossy().to_string(),
            })
            .expect("read")
            .selected_voice,
            "Test Voice"
        );
        fs::remove_dir_all(project_path).expect("cleanup");
    }
}
