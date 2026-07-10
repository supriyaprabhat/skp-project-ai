use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

const IGNORED_DIRECTORIES: &[&str] = &["node_modules", "vendor", ".git", "dist", "build", ".skp"];

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PerformanceProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupInput {
    pub project_path: String,
    pub retention_days: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PerformanceMetrics {
    pub project_file_count: usize,
    pub snapshot_storage_bytes: u64,
    pub backup_storage_bytes: u64,
    pub timeline_event_count: usize,
    pub memory_usage_bytes: Option<u64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CleanupResult {
    pub removed_backups: usize,
    pub freed_bytes: u64,
}

#[derive(Debug)]
pub enum PerformanceError {
    InvalidProjectPath,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for PerformanceError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for PerformanceError {}

pub fn performance_metrics(
    input: PerformanceProjectInput,
) -> Result<PerformanceMetrics, PerformanceError> {
    let project_path = validate_project_path(&input.project_path)?;
    Ok(PerformanceMetrics {
        project_file_count: count_project_files(&project_path)?,
        snapshot_storage_bytes: folder_size(&project_path.join(".skp").join("snapshots"))?,
        backup_storage_bytes: folder_size(&project_path.join(".skp").join("backups"))?,
        timeline_event_count: timeline_count(&project_path),
        memory_usage_bytes: None,
    })
}

pub fn cleanup_old_backups(input: CleanupInput) -> Result<CleanupResult, PerformanceError> {
    let project_path = validate_project_path(&input.project_path)?;
    append_timeline_event(&project_path, "cleanup_started", "Backup cleanup started.")?;
    let cutoff = timestamp().saturating_sub(input.retention_days.saturating_mul(86_400));
    let index_path = project_path
        .join(".skp")
        .join("backups")
        .join("backups.json");
    let mut backups = read_json_array(&index_path);
    let mut removed_backups = 0;
    let mut freed_bytes = 0;

    backups.retain(|backup| {
        let backup_timestamp = backup
            .get("timestamp")
            .and_then(Value::as_str)
            .and_then(|value| value.parse::<u64>().ok())
            .unwrap_or(timestamp());
        if backup_timestamp >= cutoff {
            return true;
        }

        if let Some(path) = backup.get("backupPath").and_then(Value::as_str) {
            let backup_path = PathBuf::from(path);
            if backup_path.starts_with(project_path.join(".skp").join("backups")) {
                if let Ok(metadata) = fs::metadata(&backup_path) {
                    freed_bytes += metadata.len();
                }
                let _ = fs::remove_file(backup_path);
            }
        }
        removed_backups += 1;
        false
    });

    fs::write(
        &index_path,
        format!(
            "{}\n",
            serde_json::to_string_pretty(&backups)
                .map_err(|error| PerformanceError::Io(error.to_string()))?
        ),
    )
    .map_err(|error| map_io_error(error, &index_path))?;
    append_timeline_event(
        &project_path,
        "cleanup_completed",
        &format!("Removed {removed_backups} old backups."),
    )?;

    Ok(CleanupResult {
        removed_backups,
        freed_bytes,
    })
}

fn count_project_files(project_path: &Path) -> Result<usize, PerformanceError> {
    let mut count = 0;
    count_files_recursive(project_path, &mut count)?;
    Ok(count)
}

fn count_files_recursive(path: &Path, count: &mut usize) -> Result<(), PerformanceError> {
    for entry in fs::read_dir(path).map_err(|error| map_io_error(error, path))? {
        let entry = entry.map_err(|error| map_io_error(error, path))?;
        let child_path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if child_path.is_dir() {
            if IGNORED_DIRECTORIES
                .iter()
                .any(|ignored| name.eq_ignore_ascii_case(ignored))
            {
                continue;
            }
            count_files_recursive(&child_path, count)?;
        } else {
            *count += 1;
        }
    }
    Ok(())
}

fn folder_size(path: &Path) -> Result<u64, PerformanceError> {
    if !path.exists() {
        return Ok(0);
    }
    let mut total = 0;
    for entry in fs::read_dir(path).map_err(|error| map_io_error(error, path))? {
        let entry = entry.map_err(|error| map_io_error(error, path))?;
        let child_path = entry.path();
        let metadata =
            fs::metadata(&child_path).map_err(|error| map_io_error(error, &child_path))?;
        if metadata.is_dir() {
            total += folder_size(&child_path)?;
        } else {
            total += metadata.len();
        }
    }
    Ok(total)
}

fn timeline_count(project_path: &Path) -> usize {
    read_json_array(&project_path.join(".skp").join("timeline.json")).len()
}

fn read_json_array(path: &Path) -> Vec<Value> {
    fs::read_to_string(path)
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<Value>>(&content).ok())
        .unwrap_or_default()
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), PerformanceError> {
    let timeline_path = project_path.join(".skp").join("timeline.json");
    let mut events = read_json_array(&timeline_path);
    events.push(json!({
        "type": event_type,
        "timestamp": timestamp().to_string(),
        "summary": summary,
    }));
    fs::write(&timeline_path, format!("{}\n", Value::Array(events)))
        .map_err(|error| map_io_error(error, &timeline_path))
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, PerformanceError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(PerformanceError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(PerformanceError::FolderUnavailable(trimmed.to_string()));
    }
    fs::canonicalize(&path).map_err(|error| map_io_error(error, &path))
}

fn map_io_error(error: io::Error, path: &Path) -> PerformanceError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => PerformanceError::PermissionDenied(path_text),
        ErrorKind::NotFound => PerformanceError::FolderUnavailable(path_text),
        _ => PerformanceError::Io(format!("{path_text}: {error}")),
    }
}

fn timestamp() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0)
}
