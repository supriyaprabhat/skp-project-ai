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
pub struct TimelineEventInput {
    pub project_path: String,
    pub event_type: String,
    pub summary: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TimelinePageInput {
    pub project_path: String,
    pub page: usize,
    pub page_size: usize,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TimelineArchiveInput {
    pub project_path: String,
    pub keep_latest: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TimelinePage {
    pub events: Vec<Value>,
    pub total: usize,
    pub page: usize,
    pub page_size: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TimelineArchiveResult {
    pub archived_count: usize,
    pub archive_path: Option<String>,
}

#[derive(Debug)]
pub enum TimelineError {
    InvalidProjectPath,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for TimelineError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for TimelineError {}

pub fn record_timeline_event(input: TimelineEventInput) -> Result<(), TimelineError> {
    let project_path = validate_project_path(&input.project_path)?;
    append_timeline_event(&project_path, &input.event_type, &input.summary)
}

pub fn list_timeline_events(input: TimelinePageInput) -> Result<TimelinePage, TimelineError> {
    let project_path = validate_project_path(&input.project_path)?;
    let page_size = input.page_size.max(1);
    let page = input.page.max(1);
    let mut events = read_timeline(&project_path.join(".skp").join("timeline.json"));
    events.reverse();
    let start = (page - 1).saturating_mul(page_size);
    let page_events = events
        .iter()
        .skip(start)
        .take(page_size)
        .cloned()
        .collect::<Vec<_>>();

    Ok(TimelinePage {
        events: page_events,
        total: events.len(),
        page,
        page_size,
    })
}

pub fn archive_old_timeline_events(
    input: TimelineArchiveInput,
) -> Result<TimelineArchiveResult, TimelineError> {
    let project_path = validate_project_path(&input.project_path)?;
    let timeline_path = project_path.join(".skp").join("timeline.json");
    let mut events = read_timeline(&timeline_path);
    if events.len() <= input.keep_latest {
        return Ok(TimelineArchiveResult {
            archived_count: 0,
            archive_path: None,
        });
    }

    let archive_count = events.len() - input.keep_latest;
    let archived = events.drain(0..archive_count).collect::<Vec<_>>();
    let archive_dir = project_path
        .join(".skp")
        .join("logs")
        .join("timeline-archives");
    fs::create_dir_all(&archive_dir).map_err(|error| map_io_error(error, &archive_dir))?;
    let archive_path = archive_dir.join(format!("timeline-archive-{}.json", timestamp()));
    fs::write(&archive_path, format!("{}\n", Value::Array(archived)))
        .map_err(|error| map_io_error(error, &archive_path))?;
    fs::write(&timeline_path, format!("{}\n", Value::Array(events)))
        .map_err(|error| map_io_error(error, &timeline_path))?;
    append_timeline_event(
        &project_path,
        "cleanup_completed",
        &format!("Archived {archive_count} timeline events."),
    )?;

    Ok(TimelineArchiveResult {
        archived_count: archive_count,
        archive_path: Some(archive_path.to_string_lossy().to_string()),
    })
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, TimelineError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(TimelineError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(TimelineError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), TimelineError> {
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

fn read_timeline(path: &Path) -> Vec<Value> {
    fs::read_to_string(path)
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<Value>>(&content).ok())
        .unwrap_or_default()
}

fn map_io_error(error: io::Error, path: &Path) -> TimelineError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => TimelineError::PermissionDenied(path_text),
        ErrorKind::NotFound => TimelineError::FolderUnavailable(path_text),
        _ => TimelineError::Io(format!("{path_text}: {error}")),
    }
}

fn timestamp() -> String {
    SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
}
