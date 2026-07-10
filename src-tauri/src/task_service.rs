use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::SystemTime,
};

const TASK_STATUSES: &[&str] = &["Todo", "In Progress", "Done", "Blocked", "Failed"];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectTask {
    pub id: String,
    pub title: String,
    pub description: String,
    pub status: String,
    pub assigned_agent: Option<String>,
    pub related_chat_id: Option<String>,
    pub related_files: Vec<String>,
    pub created_at: String,
    pub updated_at: String,
    pub completed_at: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskState {
    pub tasks: Vec<ProjectTask>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskInput {
    pub project_path: String,
    pub id: Option<String>,
    pub title: String,
    pub description: String,
    pub status: String,
    pub assigned_agent: Option<String>,
    pub related_chat_id: Option<String>,
    pub related_files: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskMoveInput {
    pub project_path: String,
    pub task_id: String,
    pub status: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskDeleteInput {
    pub project_path: String,
    pub task_id: String,
}

#[derive(Debug)]
pub enum TaskError {
    InvalidProjectPath,
    InvalidTask(String),
    TaskNotFound,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for TaskError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::InvalidTask(message) => write!(formatter, "{message}"),
            Self::TaskNotFound => write!(formatter, "Task not found."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for TaskError {}

pub fn task_state(project_path: String) -> Result<TaskState, TaskError> {
    let project_path = validate_project_path(&project_path)?;
    read_task_state(&project_path)
}

pub fn save_task(input: TaskInput) -> Result<TaskState, TaskError> {
    let project_path = validate_project_path(&input.project_path)?;
    validate_task_input(&input)?;

    let mut state = read_task_state(&project_path)?;
    let now = timestamp();
    let title = input.title.trim().to_string();
    let assigned_agent = normalize_optional(input.assigned_agent);
    let related_chat_id = normalize_optional(input.related_chat_id);
    let related_files = input
        .related_files
        .into_iter()
        .map(|file| file.trim().to_string())
        .filter(|file| !file.is_empty())
        .collect::<Vec<_>>();

    if let Some(id) = input.id.filter(|id| !id.trim().is_empty()) {
        let task = state
            .tasks
            .iter_mut()
            .find(|task| task.id == id)
            .ok_or(TaskError::TaskNotFound)?;

        let old_status = task.status.clone();
        task.title = title;
        task.description = input.description.trim().to_string();
        task.status = input.status;
        task.assigned_agent = assigned_agent;
        task.related_chat_id = related_chat_id;
        task.related_files = related_files;
        task.updated_at = now.clone();
        task.completed_at = completed_at_for_status(&task.status, task.completed_at.clone(), &now);

        let title = task.title.clone();
        let new_status = task.status.clone();
        let moved = old_status != new_status;

        write_task_state(&project_path, &state)?;
        if moved {
            append_timeline_event(
                &project_path,
                "task_moved",
                &format!("{title} moved from {old_status} to {new_status}"),
            )?;
        } else {
            append_timeline_event(&project_path, "task_updated", &title)?;
        }
        return Ok(state);
    }

    let status = input.status;
    let completed_at = completed_at_for_status(&status, None, &now);
    let task = ProjectTask {
        id: format!("task-{}-{}", now, state.tasks.len() + 1),
        title,
        description: input.description.trim().to_string(),
        status,
        assigned_agent,
        related_chat_id,
        related_files,
        created_at: now.clone(),
        updated_at: now.clone(),
        completed_at,
    };

    state.tasks.push(task.clone());
    write_task_state(&project_path, &state)?;
    append_timeline_event(&project_path, "task_created", &task.title)?;
    Ok(state)
}

pub fn move_task(input: TaskMoveInput) -> Result<TaskState, TaskError> {
    if !TASK_STATUSES.contains(&input.status.as_str()) {
        return Err(TaskError::InvalidTask("Invalid task status.".to_string()));
    }

    let project_path = validate_project_path(&input.project_path)?;
    let mut state = read_task_state(&project_path)?;
    let now = timestamp();
    let task = state
        .tasks
        .iter_mut()
        .find(|task| task.id == input.task_id)
        .ok_or(TaskError::TaskNotFound)?;
    let old_status = task.status.clone();

    task.status = input.status;
    task.updated_at = now.clone();
    task.completed_at = completed_at_for_status(&task.status, task.completed_at.clone(), &now);

    let title = task.title.clone();
    let new_status = task.status.clone();

    write_task_state(&project_path, &state)?;
    append_timeline_event(
        &project_path,
        "task_moved",
        &format!("{title} moved from {old_status} to {new_status}"),
    )?;
    Ok(state)
}

pub fn delete_task(input: TaskDeleteInput) -> Result<TaskState, TaskError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut state = read_task_state(&project_path)?;
    let original_len = state.tasks.len();
    let deleted_title = state
        .tasks
        .iter()
        .find(|task| task.id == input.task_id)
        .map(|task| task.title.clone())
        .ok_or(TaskError::TaskNotFound)?;

    state.tasks.retain(|task| task.id != input.task_id);
    if state.tasks.len() == original_len {
        return Err(TaskError::TaskNotFound);
    }

    write_task_state(&project_path, &state)?;
    append_timeline_event(&project_path, "task_deleted", &deleted_title)?;
    Ok(state)
}

fn read_task_state(project_path: &Path) -> Result<TaskState, TaskError> {
    let tasks_path = ensure_tasks_file(project_path)?;
    let content =
        fs::read_to_string(&tasks_path).map_err(|error| map_io_error(error, &tasks_path))?;
    let tasks = serde_json::from_str::<Vec<ProjectTask>>(&content).unwrap_or_default();
    Ok(TaskState { tasks })
}

fn write_task_state(project_path: &Path, state: &TaskState) -> Result<(), TaskError> {
    let tasks_path = ensure_tasks_file(project_path)?;
    let content = serde_json::to_string_pretty(&state.tasks)
        .map_err(|error| TaskError::Io(error.to_string()))?;
    fs::write(&tasks_path, format!("{content}\n")).map_err(|error| map_io_error(error, &tasks_path))
}

fn ensure_tasks_file(project_path: &Path) -> Result<PathBuf, TaskError> {
    let skp_path = project_path.join(".skp");
    fs::create_dir_all(&skp_path).map_err(|error| map_io_error(error, &skp_path))?;
    let tasks_path = skp_path.join("tasks.json");

    if !tasks_path.exists() {
        fs::write(&tasks_path, "[]\n").map_err(|error| map_io_error(error, &tasks_path))?;
    }

    Ok(tasks_path)
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, TaskError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(TaskError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(TaskError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn validate_task_input(input: &TaskInput) -> Result<(), TaskError> {
    if input.title.trim().is_empty() {
        return Err(TaskError::InvalidTask(
            "Task title is required.".to_string(),
        ));
    }

    if !TASK_STATUSES.contains(&input.status.as_str()) {
        return Err(TaskError::InvalidTask("Invalid task status.".to_string()));
    }

    Ok(())
}

fn completed_at_for_status(status: &str, existing: Option<String>, now: &str) -> Option<String> {
    if status == "Done" {
        existing.or_else(|| Some(now.to_string()))
    } else {
        None
    }
}

fn normalize_optional(value: Option<String>) -> Option<String> {
    value
        .map(|text| text.trim().to_string())
        .filter(|text| !text.is_empty())
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), TaskError> {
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

fn map_io_error(error: io::Error, path: &Path) -> TaskError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => TaskError::PermissionDenied(path_text),
        ErrorKind::NotFound => TaskError::FolderUnavailable(path_text),
        _ => TaskError::Io(format!("{path_text}: {error}")),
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
    fn creates_updates_moves_and_deletes_task() {
        let project_path = temp_project("lifecycle");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let created = save_task(TaskInput {
            project_path: project_path.to_string_lossy().to_string(),
            id: None,
            title: "Plan Phase 8".to_string(),
            description: "Create task board".to_string(),
            status: "Todo".to_string(),
            assigned_agent: Some("Planner".to_string()),
            related_chat_id: None,
            related_files: vec!["README.md".to_string()],
        })
        .expect("create task");
        assert_eq!(created.tasks.len(), 1);

        let task_id = created.tasks[0].id.clone();
        let moved = move_task(TaskMoveInput {
            project_path: project_path.to_string_lossy().to_string(),
            task_id: task_id.clone(),
            status: "Done".to_string(),
        })
        .expect("move task");
        assert_eq!(moved.tasks[0].status, "Done");
        assert!(moved.tasks[0].completed_at.is_some());

        let deleted = delete_task(TaskDeleteInput {
            project_path: project_path.to_string_lossy().to_string(),
            task_id,
        })
        .expect("delete task");
        assert!(deleted.tasks.is_empty());

        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn rejects_empty_title() {
        let project_path = temp_project("validation");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let result = save_task(TaskInput {
            project_path: project_path.to_string_lossy().to_string(),
            id: None,
            title: " ".to_string(),
            description: String::new(),
            status: "Todo".to_string(),
            assigned_agent: None,
            related_chat_id: None,
            related_files: Vec::new(),
        });

        assert!(result.is_err());
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    fn temp_project(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-task-{label}-{}", timestamp()))
    }
}
