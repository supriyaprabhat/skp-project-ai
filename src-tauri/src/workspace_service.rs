use crate::{
    agent_service::initialize_agents,
    environment_analyzer::analyze_project_environment,
    memory_service::initialize_memory,
    project_types::{ProjectInitializationResult, ProjectMetadata},
};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

const PROJECT_DIRECTORIES: &[&str] = &[
    "chats",
    "plans",
    "logs",
    "memory",
    "snapshots",
    "backups",
    "agents",
    "reports",
];

#[derive(Debug)]
pub enum WorkspaceError {
    InvalidPath,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for WorkspaceError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidPath => write!(formatter, "Invalid project path."),
            Self::FolderUnavailable(path) => {
                write!(formatter, "Project folder is unavailable: {path}")
            }
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for WorkspaceError {}

pub fn initialize_project_folder(
    path: String,
    mode: String,
) -> Result<ProjectInitializationResult, WorkspaceError> {
    let project_path = validate_project_path(path)?;
    let project_name = project_path
        .file_name()
        .and_then(|name| name.to_str())
        .filter(|name| !name.trim().is_empty())
        .unwrap_or("Untitled Project")
        .to_string();
    let skp_path = project_path.join(".skp");
    let already_initialized = skp_path.exists();
    let now = timestamp();

    create_dir(&skp_path)?;

    for directory in PROJECT_DIRECTORIES {
        create_dir(&skp_path.join(directory))?;
    }

    create_file_if_missing(&skp_path.join("tasks.json"), "[]\n")?;
    create_file_if_missing(&skp_path.join("timeline.json"), "[]\n")?;
    create_file_if_missing(
        &skp_path.join("project-summary.md"),
        &format!("# {project_name}\n\nSKP project summary.\n"),
    )?;

    let metadata = write_project_settings(
        &skp_path.join("settings.json"),
        &project_name,
        &project_path,
        &now,
    )?;
    ensure_gitignore_entry(&project_path)?;
    let _ = initialize_agents(&project_path);
    let _ = initialize_memory(&project_path);
    let _ = analyze_project_environment(project_path.to_string_lossy().to_string());

    let action = if mode == "create" {
        "created"
    } else {
        "opened"
    };
    let message = if already_initialized {
        "Project already initialized. Metadata refreshed.".to_string()
    } else {
        format!("Project {action} and initialized successfully.")
    };

    Ok(ProjectInitializationResult {
        project: metadata,
        already_initialized,
        message,
    })
}

fn validate_project_path(path: String) -> Result<PathBuf, WorkspaceError> {
    let trimmed = path.trim();

    if trimmed.is_empty() {
        return Err(WorkspaceError::InvalidPath);
    }

    let project_path = PathBuf::from(trimmed);

    if !project_path.exists() {
        return Err(WorkspaceError::FolderUnavailable(trimmed.to_string()));
    }

    if !project_path.is_dir() {
        return Err(WorkspaceError::InvalidPath);
    }

    Ok(project_path)
}

fn write_project_settings(
    settings_path: &Path,
    project_name: &str,
    project_path: &Path,
    now: &str,
) -> Result<ProjectMetadata, WorkspaceError> {
    let existing = read_existing_settings(settings_path);
    let created_at = existing
        .as_ref()
        .and_then(|value| value.get("createdAt"))
        .and_then(Value::as_str)
        .unwrap_or(now)
        .to_string();
    let opened_at = existing
        .as_ref()
        .and_then(|value| value.get("openedAt"))
        .and_then(Value::as_str)
        .unwrap_or(now)
        .to_string();

    let metadata = ProjectMetadata {
        name: project_name.to_string(),
        path: project_path.to_string_lossy().to_string(),
        created_at,
        opened_at,
        last_opened_at: now.to_string(),
    };

    let mut content = existing
        .and_then(|value| value.as_object().cloned())
        .unwrap_or_default();
    content.insert("projectName".to_string(), json!(metadata.name));
    content.insert("projectPath".to_string(), json!(metadata.path));
    content.insert("createdAt".to_string(), json!(metadata.created_at));
    content.insert("openedAt".to_string(), json!(metadata.opened_at));
    content.insert("lastOpenedAt".to_string(), json!(metadata.last_opened_at));

    write_file(settings_path, &format!("{}\n", Value::Object(content)))?;
    Ok(metadata)
}

fn read_existing_settings(settings_path: &Path) -> Option<Value> {
    fs::read_to_string(settings_path)
        .ok()
        .and_then(|content| serde_json::from_str::<Value>(&content).ok())
}

fn ensure_gitignore_entry(project_path: &Path) -> Result<(), WorkspaceError> {
    let gitignore_path = project_path.join(".gitignore");
    let existing = fs::read_to_string(&gitignore_path).unwrap_or_default();
    let has_entry = existing
        .lines()
        .map(str::trim)
        .any(|line| line == ".skp/" || line == ".skp");

    if has_entry {
        return Ok(());
    }

    let prefix = if existing.is_empty() || existing.ends_with('\n') {
        ""
    } else {
        "\n"
    };
    write_file(&gitignore_path, &format!("{existing}{prefix}.skp/\n"))
}

fn create_dir(path: &Path) -> Result<(), WorkspaceError> {
    fs::create_dir_all(path).map_err(|error| map_io_error(error, path))
}

fn create_file_if_missing(path: &Path, content: &str) -> Result<(), WorkspaceError> {
    if path.exists() {
        return Ok(());
    }

    write_file(path, content)
}

fn write_file(path: &Path, content: &str) -> Result<(), WorkspaceError> {
    fs::write(path, content).map_err(|error| map_io_error(error, path))
}

fn map_io_error(error: io::Error, path: &Path) -> WorkspaceError {
    let path_text = path.to_string_lossy().to_string();

    match error.kind() {
        ErrorKind::PermissionDenied => WorkspaceError::PermissionDenied(path_text),
        ErrorKind::NotFound => WorkspaceError::FolderUnavailable(path_text),
        _ => WorkspaceError::Io(format!("{path_text}: {error}")),
    }
}

fn timestamp() -> String {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn initializes_project_structure_and_gitignore() {
        let project_path = unique_temp_project("structure");
        fs::create_dir_all(&project_path).expect("create temp project");

        let result = initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        assert!(!result.already_initialized);
        assert!(project_path.join(".skp").join("chats").is_dir());
        assert!(project_path.join(".skp").join("tasks.json").is_file());
        assert!(project_path.join(".skp").join("settings.json").is_file());
        assert!(project_path.join(".gitignore").is_file());
        assert!(fs::read_to_string(project_path.join(".gitignore"))
            .expect("read gitignore")
            .lines()
            .any(|line| line.trim() == ".skp/"));

        fs::remove_dir_all(project_path).expect("cleanup temp project");
    }

    #[test]
    fn reports_already_initialized_on_second_open() {
        let project_path = unique_temp_project("already");
        fs::create_dir_all(&project_path).expect("create temp project");

        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("first initialize");
        let result = initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "open".to_string(),
        )
        .expect("second initialize");

        assert!(result.already_initialized);
        fs::remove_dir_all(project_path).expect("cleanup temp project");
    }

    fn unique_temp_project(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-{label}-{}", timestamp()))
    }
}
