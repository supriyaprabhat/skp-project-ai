use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::SystemTime,
};

const MEMORY_FILES: &[(&str, &str)] = &[
    ("goals.md", "# Goals\n\n"),
    ("architecture.md", "# Architecture\n\n"),
    ("commands.md", "# Commands\n\n"),
    ("decisions.md", "# Decisions\n\n"),
    ("known-issues.md", "# Known Issues\n\n"),
    ("user-preferences.md", "# User Preferences\n\n"),
];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryFileSummary {
    pub name: String,
    pub path: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryFile {
    pub name: String,
    pub path: String,
    pub content: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryState {
    pub files: Vec<MemoryFileSummary>,
    pub last_updated_at: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemorySearchMatch {
    pub file_name: String,
    pub line_number: usize,
    pub preview: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryFileInput {
    pub project_path: String,
    pub file_name: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveMemoryInput {
    pub project_path: String,
    pub file_name: String,
    pub content: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchMemoryInput {
    pub project_path: String,
    pub query: String,
}

#[derive(Debug)]
pub enum MemoryError {
    InvalidProjectPath,
    InvalidMemoryFile,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for MemoryError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::InvalidMemoryFile => write!(formatter, "Invalid memory file."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for MemoryError {}

pub fn initialize_memory(project_path: &Path) -> Result<MemoryState, MemoryError> {
    let memory_dir = project_path.join(".skp").join("memory");
    fs::create_dir_all(&memory_dir).map_err(|error| map_io_error(error, &memory_dir))?;

    for (file_name, default_content) in MEMORY_FILES {
        let file_path = memory_dir.join(file_name);
        if !file_path.exists() {
            fs::write(&file_path, default_content)
                .map_err(|error| map_io_error(error, &file_path))?;
            append_timeline_event(project_path, "memory_file_created", file_name)?;
        }
    }

    memory_state_for_project(project_path.to_path_buf())
}

pub fn memory_state(project_path: String) -> Result<MemoryState, MemoryError> {
    initialize_memory(&validate_project_path(&project_path)?)
}

pub fn read_memory_file(input: MemoryFileInput) -> Result<MemoryFile, MemoryError> {
    let project_path = validate_project_path(&input.project_path)?;
    initialize_memory(&project_path)?;
    let file_path = validate_memory_file(&project_path, &input.file_name)?;
    let content =
        fs::read_to_string(&file_path).map_err(|error| map_io_error(error, &file_path))?;

    Ok(MemoryFile {
        name: input.file_name,
        path: file_path.to_string_lossy().to_string(),
        content,
        updated_at: modified_timestamp(&file_path),
    })
}

pub fn save_memory_file(input: SaveMemoryInput) -> Result<MemoryFile, MemoryError> {
    let project_path = validate_project_path(&input.project_path)?;
    initialize_memory(&project_path)?;
    let file_path = validate_memory_file(&project_path, &input.file_name)?;
    fs::write(&file_path, input.content).map_err(|error| map_io_error(error, &file_path))?;
    append_timeline_event(&project_path, "memory_file_edited", &input.file_name)?;
    read_memory_file(MemoryFileInput {
        project_path: project_path.to_string_lossy().to_string(),
        file_name: input.file_name,
    })
}

pub fn search_memory(input: SearchMemoryInput) -> Result<Vec<MemorySearchMatch>, MemoryError> {
    let project_path = validate_project_path(&input.project_path)?;
    initialize_memory(&project_path)?;
    let query = input.query.trim().to_lowercase();

    if query.is_empty() {
        return Ok(Vec::new());
    }

    let mut matches = Vec::new();

    for file in memory_state_for_project(project_path.clone())?.files {
        let content = fs::read_to_string(&file.path).unwrap_or_default();
        for (index, line) in content.lines().enumerate() {
            if line.to_lowercase().contains(&query) {
                matches.push(MemorySearchMatch {
                    file_name: file.name.clone(),
                    line_number: index + 1,
                    preview: line.trim().to_string(),
                });
            }
        }
    }

    append_timeline_event(
        &project_path,
        "memory_search_used",
        &format!("query: {}", input.query),
    )?;
    Ok(matches)
}

pub fn memory_context(project_path: String) -> Result<String, MemoryError> {
    let project_path = validate_project_path(&project_path)?;
    initialize_memory(&project_path)?;
    let mut sections = Vec::new();

    for file in memory_state_for_project(project_path)?.files {
        let content = fs::read_to_string(&file.path).unwrap_or_default();
        if !content.trim().is_empty() {
            sections.push(format!("## {}\n{}", file.name, content.trim()));
        }
    }

    Ok(sections.join("\n\n"))
}

fn memory_state_for_project(project_path: PathBuf) -> Result<MemoryState, MemoryError> {
    let mut files = Vec::new();

    for (file_name, _) in MEMORY_FILES {
        let file_path = project_path.join(".skp").join("memory").join(file_name);
        if file_path.is_file() {
            files.push(MemoryFileSummary {
                name: (*file_name).to_string(),
                path: file_path.to_string_lossy().to_string(),
                updated_at: modified_timestamp(&file_path),
            });
        }
    }

    let last_updated_at = files.iter().map(|file| file.updated_at.clone()).max();

    Ok(MemoryState {
        files,
        last_updated_at,
    })
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, MemoryError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(MemoryError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(MemoryError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn validate_memory_file(project_path: &Path, file_name: &str) -> Result<PathBuf, MemoryError> {
    if !MEMORY_FILES.iter().any(|(name, _)| *name == file_name) {
        return Err(MemoryError::InvalidMemoryFile);
    }

    let memory_dir = project_path.join(".skp").join("memory");
    let file_path = memory_dir.join(file_name);
    let canonical_memory_dir =
        fs::canonicalize(&memory_dir).map_err(|error| map_io_error(error, &memory_dir))?;
    let canonical_file = fs::canonicalize(&file_path).unwrap_or(file_path);

    if !canonical_file.starts_with(canonical_memory_dir) {
        return Err(MemoryError::InvalidMemoryFile);
    }

    Ok(canonical_file)
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), MemoryError> {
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

fn modified_timestamp(path: &Path) -> String {
    fs::metadata(path)
        .and_then(|metadata| metadata.modified())
        .ok()
        .and_then(|time| time.duration_since(SystemTime::UNIX_EPOCH).ok())
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(timestamp)
}

fn map_io_error(error: io::Error, path: &Path) -> MemoryError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => MemoryError::PermissionDenied(path_text),
        ErrorKind::NotFound => MemoryError::FolderUnavailable(path_text),
        _ => MemoryError::Io(format!("{path_text}: {error}")),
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
    fn creates_default_memory_files() {
        let project_path = temp_project("create");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let state = memory_state(project_path.to_string_lossy().to_string()).expect("memory state");

        assert_eq!(state.files.len(), MEMORY_FILES.len());
        assert!(project_path.join(".skp/memory/goals.md").is_file());
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn saves_and_searches_memory() {
        let project_path = temp_project("search");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");
        save_memory_file(SaveMemoryInput {
            project_path: project_path.to_string_lossy().to_string(),
            file_name: "goals.md".to_string(),
            content: "Ship Project Memory Manager".to_string(),
        })
        .expect("save memory");

        let matches = search_memory(SearchMemoryInput {
            project_path: project_path.to_string_lossy().to_string(),
            query: "memory manager".to_string(),
        })
        .expect("search memory");

        assert_eq!(matches.len(), 1);
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    fn temp_project(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-memory-{label}-{}", timestamp()))
    }
}
