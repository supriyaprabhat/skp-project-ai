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

const DOCKER_PROFILES_FILE: &str = "docker-profiles.json";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DockerStatus {
    pub docker_installed: bool,
    pub docker_running: bool,
    pub compose_available: bool,
    pub docker_version: Option<String>,
    pub compose_version: Option<String>,
    pub setup_instructions: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockerProfile {
    pub id: String,
    pub name: String,
    pub project_type: String,
    pub image: String,
    pub container_name: String,
    pub working_directory: String,
    pub ports: Vec<String>,
    pub volumes: Vec<String>,
    pub environment_variables: Vec<String>,
    pub start_command: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DockerState {
    pub status: DockerStatus,
    pub profiles: Vec<DockerProfile>,
    pub active_profile_id: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockerProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockerProfileInput {
    pub project_path: String,
    pub profile: DockerProfile,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockerProfileIdInput {
    pub project_path: String,
    pub profile_id: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DockerSettingsInput {
    pub project_path: String,
    pub active_profile_id: Option<String>,
}

#[derive(Debug)]
pub enum DockerError {
    InvalidProjectPath,
    ProfileNotFound,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for DockerError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::ProfileNotFound => write!(formatter, "Docker profile not found."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for DockerError {}

pub fn docker_state(input: DockerProjectInput) -> Result<DockerState, DockerError> {
    let project_path = validate_project_path(&input.project_path)?;
    Ok(DockerState {
        status: detect_docker_status(&project_path)?,
        profiles: read_profiles(&project_path),
        active_profile_id: read_active_profile_id(&project_path),
    })
}

pub fn save_docker_profile(input: DockerProfileInput) -> Result<DockerState, DockerError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut profiles = read_profiles(&project_path);
    let mut profile = input.profile;
    let event = if profiles.iter().any(|item| item.id == profile.id) {
        "docker_profile_updated"
    } else {
        "docker_profile_created"
    };
    let now = timestamp();
    if profile.created_at.trim().is_empty() || profile.created_at == "0" {
        profile.created_at = now.clone();
    }
    profile.updated_at = now;
    profiles.retain(|item| item.id != profile.id);
    profiles.insert(0, profile.clone());
    write_profiles(&project_path, &profiles)?;
    append_timeline_event(&project_path, event, &profile.name)?;
    docker_state(DockerProjectInput {
        project_path: input.project_path,
    })
}

pub fn delete_docker_profile(input: DockerProfileIdInput) -> Result<DockerState, DockerError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut profiles = read_profiles(&project_path);
    let original_len = profiles.len();
    profiles.retain(|profile| profile.id != input.profile_id);
    if profiles.len() == original_len {
        return Err(DockerError::ProfileNotFound);
    }
    write_profiles(&project_path, &profiles)?;
    if read_active_profile_id(&project_path).as_deref() == Some(input.profile_id.as_str()) {
        write_active_profile_id(&project_path, None)?;
    }
    append_timeline_event(&project_path, "docker_profile_deleted", &input.profile_id)?;
    docker_state(DockerProjectInput {
        project_path: input.project_path,
    })
}

pub fn set_active_docker_profile(input: DockerSettingsInput) -> Result<DockerState, DockerError> {
    let project_path = validate_project_path(&input.project_path)?;
    if let Some(profile_id) = input.active_profile_id.as_ref() {
        if !read_profiles(&project_path)
            .iter()
            .any(|profile| &profile.id == profile_id)
        {
            return Err(DockerError::ProfileNotFound);
        }
    }
    write_active_profile_id(&project_path, input.active_profile_id)?;
    docker_state(DockerProjectInput {
        project_path: input.project_path,
    })
}

pub fn record_docker_event(
    input: DockerProfileIdInput,
    event_type: String,
) -> Result<(), DockerError> {
    let project_path = validate_project_path(&input.project_path)?;
    append_timeline_event(&project_path, &event_type, &input.profile_id)
}

fn detect_docker_status(project_path: &Path) -> Result<DockerStatus, DockerError> {
    let docker_version = run_command("docker", &["--version"]);
    let compose_version = run_command("docker", &["compose", "version"]);
    let docker_running = run_command("docker", &["info"]).is_some();
    let status = DockerStatus {
        docker_installed: docker_version.is_some(),
        docker_running,
        compose_available: compose_version.is_some(),
        docker_version,
        compose_version,
        setup_instructions: vec![
            "Install Docker Desktop for Windows.".to_string(),
            "Start Docker Desktop before using sandbox commands.".to_string(),
            "Enable WSL 2 integration if your project needs Linux containers.".to_string(),
            "Run generated Docker commands from the VS Code terminal.".to_string(),
        ],
    };
    append_timeline_event(
        project_path,
        if status.docker_installed {
            "docker_detected"
        } else {
            "docker_missing"
        },
        if status.docker_installed {
            "Docker CLI detected"
        } else {
            "Docker CLI missing"
        },
    )?;
    Ok(status)
}

fn run_command(program: &str, args: &[&str]) -> Option<String> {
    Command::new(program)
        .args(args)
        .output()
        .ok()
        .filter(|output| output.status.success())
        .map(|output| String::from_utf8_lossy(&output.stdout).trim().to_string())
        .filter(|value| !value.is_empty())
}

fn profiles_path(project_path: &Path) -> PathBuf {
    project_path.join(".skp").join(DOCKER_PROFILES_FILE)
}

fn read_profiles(project_path: &Path) -> Vec<DockerProfile> {
    fs::read_to_string(profiles_path(project_path))
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<DockerProfile>>(&content).ok())
        .unwrap_or_default()
}

fn write_profiles(project_path: &Path, profiles: &[DockerProfile]) -> Result<(), DockerError> {
    let path = profiles_path(project_path);
    write_file(
        &path,
        &format!(
            "{}\n",
            serde_json::to_string_pretty(profiles)
                .map_err(|error| DockerError::Io(error.to_string()))?
        ),
    )
}

fn read_active_profile_id(project_path: &Path) -> Option<String> {
    read_project_settings(project_path)
        .get("docker")
        .and_then(|value| value.get("activeProfileId"))
        .and_then(Value::as_str)
        .map(ToString::to_string)
}

fn write_active_profile_id(
    project_path: &Path,
    active_profile_id: Option<String>,
) -> Result<(), DockerError> {
    let path = project_path.join(".skp").join("settings.json");
    let mut content = read_project_settings(project_path)
        .as_object()
        .cloned()
        .unwrap_or_default();
    content.insert(
        "docker".to_string(),
        json!({ "activeProfileId": active_profile_id }),
    );
    write_file(&path, &format!("{}\n", Value::Object(content)))
}

fn read_project_settings(project_path: &Path) -> Value {
    fs::read_to_string(project_path.join(".skp").join("settings.json"))
        .ok()
        .and_then(|content| serde_json::from_str::<Value>(&content).ok())
        .unwrap_or_else(|| json!({}))
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, DockerError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(DockerError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(DockerError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), DockerError> {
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

fn write_file(path: &Path, content: &str) -> Result<(), DockerError> {
    fs::write(path, content).map_err(|error| map_io_error(error, path))
}

fn map_io_error(error: io::Error, path: &Path) -> DockerError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => DockerError::PermissionDenied(path_text),
        ErrorKind::NotFound => DockerError::FolderUnavailable(path_text),
        _ => DockerError::Io(format!("{path_text}: {error}")),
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
    fn creates_updates_and_deletes_profiles() {
        let project_path = temp_project("docker");
        fs::create_dir_all(&project_path).expect("project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize");
        let profile = sample_profile("node");
        let state = save_docker_profile(DockerProfileInput {
            project_path: project_path.to_string_lossy().to_string(),
            profile: profile.clone(),
        })
        .expect("save");
        assert_eq!(state.profiles.len(), 1);
        let state = set_active_docker_profile(DockerSettingsInput {
            project_path: project_path.to_string_lossy().to_string(),
            active_profile_id: Some(profile.id.clone()),
        })
        .expect("active");
        assert_eq!(
            state.active_profile_id.as_deref(),
            Some(profile.id.as_str())
        );
        let state = delete_docker_profile(DockerProfileIdInput {
            project_path: project_path.to_string_lossy().to_string(),
            profile_id: profile.id,
        })
        .expect("delete");
        assert!(state.profiles.is_empty());
        assert!(state.active_profile_id.is_none());
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    fn sample_profile(id: &str) -> DockerProfile {
        DockerProfile {
            id: id.to_string(),
            name: "Node.js".to_string(),
            project_type: "Node.js".to_string(),
            image: "node:20-alpine".to_string(),
            container_name: "skp-node".to_string(),
            working_directory: "/workspace".to_string(),
            ports: vec!["3000:3000".to_string()],
            volumes: vec![".:/workspace".to_string()],
            environment_variables: vec!["NODE_ENV=development".to_string()],
            start_command: "npm run dev".to_string(),
            created_at: "0".to_string(),
            updated_at: "0".to_string(),
        }
    }

    fn temp_project(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-{label}-{}", timestamp()))
    }
}
