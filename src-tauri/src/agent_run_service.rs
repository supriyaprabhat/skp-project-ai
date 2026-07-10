use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::SystemTime,
};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentRunLogInput {
    pub project_path: String,
    pub run_id: String,
    pub content: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentRunProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentRunSummary {
    pub completed_runs: usize,
    pub latest_run_path: Option<String>,
}

#[derive(Debug)]
pub enum AgentRunError {
    InvalidProjectPath,
    InvalidRun,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for AgentRunError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::InvalidRun => write!(formatter, "Invalid agent run log."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for AgentRunError {}

pub fn save_agent_run_log(input: AgentRunLogInput) -> Result<String, AgentRunError> {
    let project_path = validate_project_path(&input.project_path)?;
    let run_id = sanitize_segment(&input.run_id)?;
    if input.content.trim().is_empty() {
        return Err(AgentRunError::InvalidRun);
    }
    let log_dir = agent_run_dir(&project_path);
    fs::create_dir_all(&log_dir).map_err(|error| map_io_error(error, &log_dir))?;
    let path = log_dir.join(format!("{run_id}.json"));
    fs::write(&path, format!("{}\n", input.content)).map_err(|error| map_io_error(error, &path))?;
    append_timeline_event(
        &project_path,
        "agent_run_log_saved",
        &path.to_string_lossy(),
    )?;
    Ok(path.to_string_lossy().to_string())
}

pub fn agent_run_summary(input: AgentRunProjectInput) -> Result<AgentRunSummary, AgentRunError> {
    let project_path = validate_project_path(&input.project_path)?;
    let log_dir = agent_run_dir(&project_path);
    if !log_dir.exists() {
        return Ok(AgentRunSummary {
            completed_runs: 0,
            latest_run_path: None,
        });
    }
    let mut files = fs::read_dir(&log_dir)
        .map_err(|error| map_io_error(error, &log_dir))?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| path.is_file())
        .collect::<Vec<_>>();
    files.sort();
    Ok(AgentRunSummary {
        completed_runs: files.len(),
        latest_run_path: files.last().map(|path| path.to_string_lossy().to_string()),
    })
}

fn agent_run_dir(project_path: &Path) -> PathBuf {
    project_path.join(".skp").join("logs").join("agent-runs")
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, AgentRunError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(AgentRunError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(AgentRunError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn sanitize_segment(value: &str) -> Result<String, AgentRunError> {
    let segment = value
        .trim()
        .chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() || character == '-' || character == '_' {
                character
            } else {
                '-'
            }
        })
        .collect::<String>()
        .trim_matches('-')
        .to_string();
    if segment.is_empty() {
        return Err(AgentRunError::InvalidRun);
    }
    Ok(segment)
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), AgentRunError> {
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

fn map_io_error(error: io::Error, path: &Path) -> AgentRunError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => AgentRunError::PermissionDenied(path_text),
        ErrorKind::NotFound => AgentRunError::FolderUnavailable(path_text),
        _ => AgentRunError::Io(format!("{path_text}: {error}")),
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
    fn saves_and_summarizes_agent_run_logs() {
        let project_path = std::env::temp_dir().join(format!("skp-agent-run-{}", timestamp()));
        let _ = fs::remove_dir_all(&project_path);
        fs::create_dir_all(&project_path).expect("project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize");

        let log_path = save_agent_run_log(AgentRunLogInput {
            project_path: project_path.to_string_lossy().to_string(),
            run_id: "run-1".to_string(),
            content: "{\"ok\":true}".to_string(),
        })
        .expect("save log");
        assert!(PathBuf::from(log_path).is_file());

        let summary = agent_run_summary(AgentRunProjectInput {
            project_path: project_path.to_string_lossy().to_string(),
        })
        .expect("summary");
        assert_eq!(summary.completed_runs, 1);
        fs::remove_dir_all(project_path).expect("cleanup");
    }
}
