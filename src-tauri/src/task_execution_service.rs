use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::SystemTime,
};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskExecutionContextFiles {
    pub project_summary: String,
    pub environment_report: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskExecutionProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskExecutionLogInput {
    pub project_path: String,
    pub task_id: String,
    pub execution_id: String,
    pub content: String,
}

#[derive(Debug)]
pub enum TaskExecutionError {
    InvalidProjectPath,
    InvalidLog,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for TaskExecutionError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::InvalidLog => write!(formatter, "Invalid task execution log."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for TaskExecutionError {}

pub fn task_execution_context(
    input: TaskExecutionProjectInput,
) -> Result<TaskExecutionContextFiles, TaskExecutionError> {
    let project_path = validate_project_path(&input.project_path)?;
    Ok(TaskExecutionContextFiles {
        project_summary: read_optional(project_path.join(".skp").join("project-summary.md"))?,
        environment_report: read_optional(
            project_path
                .join(".skp")
                .join("reports")
                .join("environment-report.md"),
        )?,
    })
}

pub fn save_task_execution_log(input: TaskExecutionLogInput) -> Result<String, TaskExecutionError> {
    let project_path = validate_project_path(&input.project_path)?;
    let task_id = sanitize_segment(&input.task_id)?;
    let execution_id = sanitize_segment(&input.execution_id)?;
    if input.content.trim().is_empty() {
        return Err(TaskExecutionError::InvalidLog);
    }
    let log_dir = project_path
        .join(".skp")
        .join("logs")
        .join("task-executions");
    fs::create_dir_all(&log_dir).map_err(|error| map_io_error(error, &log_dir))?;
    let path = log_dir.join(format!("{task_id}-{execution_id}.json"));
    fs::write(&path, format!("{}\n", input.content)).map_err(|error| map_io_error(error, &path))?;
    append_timeline_event(
        &project_path,
        "task_execution_log_saved",
        &path.to_string_lossy(),
    )?;
    Ok(path.to_string_lossy().to_string())
}

fn read_optional(path: PathBuf) -> Result<String, TaskExecutionError> {
    if !path.exists() {
        return Ok(String::new());
    }
    fs::read_to_string(&path).map_err(|error| map_io_error(error, &path))
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, TaskExecutionError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(TaskExecutionError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(TaskExecutionError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn sanitize_segment(value: &str) -> Result<String, TaskExecutionError> {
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
        return Err(TaskExecutionError::InvalidLog);
    }
    Ok(segment)
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), TaskExecutionError> {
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

fn map_io_error(error: io::Error, path: &Path) -> TaskExecutionError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => TaskExecutionError::PermissionDenied(path_text),
        ErrorKind::NotFound => TaskExecutionError::FolderUnavailable(path_text),
        _ => TaskExecutionError::Io(format!("{path_text}: {error}")),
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
    fn reads_context_and_saves_execution_log() {
        let project_path = std::env::temp_dir().join(format!("skp-task-exec-{}", timestamp()));
        let _ = fs::remove_dir_all(&project_path);
        fs::create_dir_all(&project_path).expect("project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize");
        fs::write(
            project_path.join(".skp").join("project-summary.md"),
            "# Summary",
        )
        .expect("summary");

        let context = task_execution_context(TaskExecutionProjectInput {
            project_path: project_path.to_string_lossy().to_string(),
        })
        .expect("context");
        assert!(context.project_summary.contains("Summary"));

        let log_path = save_task_execution_log(TaskExecutionLogInput {
            project_path: project_path.to_string_lossy().to_string(),
            task_id: "task-1".to_string(),
            execution_id: "exec-1".to_string(),
            content: "{\"ok\":true}".to_string(),
        })
        .expect("save log");
        assert!(PathBuf::from(log_path).is_file());
        let timeline =
            fs::read_to_string(project_path.join(".skp/timeline.json")).expect("timeline");
        assert!(timeline.contains("task_execution_log_saved"));
        fs::remove_dir_all(project_path).expect("cleanup");
    }
}
