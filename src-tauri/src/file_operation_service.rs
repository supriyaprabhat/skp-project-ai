use crate::security_guard::{is_protected_relative_path, resolve_workspace_child_path};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::hash_map::DefaultHasher,
    error::Error,
    fmt, fs,
    hash::{Hash, Hasher},
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::SystemTime,
};

const SNAPSHOT_INDEX: &str = "snapshots.json";
const BACKUP_INDEX: &str = "backups.json";
const IGNORED_DIRECTORIES: &[&str] = &["node_modules", "vendor", ".git", "dist", "build", ".skp"];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SnapshotMetadata {
    pub id: String,
    pub timestamp: String,
    pub action: String,
    pub file_path: String,
    pub original_content_hash: String,
    pub new_content_hash: String,
    pub related_task_id: Option<String>,
    pub related_chat_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupMetadata {
    pub id: String,
    pub timestamp: String,
    pub action: String,
    pub file_path: String,
    pub backup_path: String,
    pub content_hash: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileOperationSummary {
    pub total_snapshots: usize,
    pub pending_backups: usize,
    pub last_modification: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileTextResult {
    pub path: String,
    pub relative_path: String,
    pub content: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileListResult {
    pub files: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileSearchMatch {
    pub path: String,
    pub line_number: usize,
    pub preview: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FilePathInput {
    pub project_path: String,
    pub target_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileWriteInput {
    pub project_path: String,
    pub target_path: String,
    pub content: String,
    pub related_task_id: Option<String>,
    pub related_chat_id: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileEditInput {
    pub project_path: String,
    pub target_path: String,
    pub find_text: String,
    pub replace_text: String,
    pub related_task_id: Option<String>,
    pub related_chat_id: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderCreateInput {
    pub project_path: String,
    pub target_path: String,
    pub related_task_id: Option<String>,
    pub related_chat_id: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileSearchInput {
    pub project_path: String,
    pub query: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SnapshotIdInput {
    pub project_path: String,
    pub snapshot_id: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupIdInput {
    pub project_path: String,
    pub backup_id: String,
}

#[derive(Debug)]
pub enum FileOperationError {
    InvalidProjectPath,
    InvalidTargetPath,
    TargetOutsideProject,
    ProtectedPath,
    FolderUnavailable(String),
    PermissionDenied(String),
    SnapshotNotFound,
    BackupNotFound,
    Io(String),
}

impl fmt::Display for FileOperationError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::InvalidTargetPath => write!(formatter, "Invalid target path."),
            Self::TargetOutsideProject => write!(formatter, "Action blocked outside the project."),
            Self::ProtectedPath => write!(
                formatter,
                "Protected files cannot be accessed through generic file operations."
            ),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::SnapshotNotFound => write!(formatter, "Snapshot not found."),
            Self::BackupNotFound => write!(formatter, "Backup not found."),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for FileOperationError {}

pub fn file_operation_summary(
    project_path: String,
) -> Result<FileOperationSummary, FileOperationError> {
    let project_path = canonical_project_path(&project_path)?;
    let snapshots = read_snapshots(&project_path);
    let backups = read_backups(&project_path);
    let last_modification = snapshots
        .iter()
        .map(|snapshot| snapshot.timestamp.clone())
        .max();
    Ok(FileOperationSummary {
        total_snapshots: snapshots.len(),
        pending_backups: backups.len(),
        last_modification,
    })
}

pub fn read_file(input: FilePathInput) -> Result<FileTextResult, FileOperationError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let target_path = validate_existing_file_path(&project_path, &input.target_path)?;
    let content =
        fs::read_to_string(&target_path).map_err(|error| map_io_error(error, &target_path))?;
    append_timeline_event(
        &project_path,
        "file_read",
        &relative_path(&project_path, &target_path),
    )?;
    Ok(FileTextResult {
        path: target_path.to_string_lossy().to_string(),
        relative_path: relative_path(&project_path, &target_path),
        content,
    })
}

pub fn write_file(input: FileWriteInput) -> Result<SnapshotMetadata, FileOperationError> {
    write_file_with_action(input, "write_file", "file_written")
}

pub fn create_file(input: FileWriteInput) -> Result<SnapshotMetadata, FileOperationError> {
    write_file_with_action(input, "create_file", "file_written")
}

pub fn edit_file(input: FileEditInput) -> Result<SnapshotMetadata, FileOperationError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let target_path = validate_existing_file_path(&project_path, &input.target_path)?;
    if input.find_text.is_empty() {
        return Err(FileOperationError::Io("Find text is required.".to_string()));
    }
    let original_content =
        fs::read_to_string(&target_path).map_err(|error| map_io_error(error, &target_path))?;
    let new_content = original_content.replace(&input.find_text, &input.replace_text);
    create_backup(&project_path, &target_path, "edit_file", &original_content)?;
    fs::write(&target_path, &new_content).map_err(|error| map_io_error(error, &target_path))?;
    let snapshot = create_snapshot(
        &project_path,
        &target_path,
        "edit_file",
        &original_content,
        &new_content,
        input.related_task_id,
        input.related_chat_id,
    )?;
    append_timeline_event(&project_path, "file_edited", &snapshot.file_path)?;
    Ok(snapshot)
}

pub fn create_folder(input: FolderCreateInput) -> Result<SnapshotMetadata, FileOperationError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let target_path = validate_new_target_path(&project_path, &input.target_path)?;
    fs::create_dir_all(&target_path).map_err(|error| map_io_error(error, &target_path))?;
    let snapshot = create_snapshot(
        &project_path,
        &target_path,
        "create_folder",
        "",
        "",
        input.related_task_id,
        input.related_chat_id,
    )?;
    append_timeline_event(&project_path, "folder_created", &snapshot.file_path)?;
    Ok(snapshot)
}

pub fn delete_file(input: FilePathInput) -> Result<SnapshotMetadata, FileOperationError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let target_path = validate_existing_file_path(&project_path, &input.target_path)?;
    let original_content =
        fs::read_to_string(&target_path).map_err(|error| map_io_error(error, &target_path))?;
    create_backup(
        &project_path,
        &target_path,
        "delete_file",
        &original_content,
    )?;
    fs::remove_file(&target_path).map_err(|error| map_io_error(error, &target_path))?;
    let snapshot = create_snapshot(
        &project_path,
        &target_path,
        "delete_file",
        &original_content,
        "",
        None,
        None,
    )?;
    append_timeline_event(&project_path, "file_deleted", &snapshot.file_path)?;
    Ok(snapshot)
}

pub fn list_files(project_path: String) -> Result<FileListResult, FileOperationError> {
    let project_path = canonical_project_path(&project_path)?;
    let mut files = Vec::new();
    collect_files(&project_path, &project_path, &mut files)?;
    Ok(FileListResult { files })
}

pub fn search_files(input: FileSearchInput) -> Result<Vec<FileSearchMatch>, FileOperationError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let query = input.query.trim().to_lowercase();
    if query.is_empty() {
        return Ok(Vec::new());
    }
    let mut files = Vec::new();
    collect_files(&project_path, &project_path, &mut files)?;
    let mut matches = Vec::new();
    for file in files {
        if is_protected_relative_path(&file) {
            continue;
        }
        let path = project_path.join(&file);
        let content = fs::read_to_string(&path).unwrap_or_default();
        for (index, line) in content.lines().enumerate() {
            if line.to_lowercase().contains(&query) {
                matches.push(FileSearchMatch {
                    path: file.clone(),
                    line_number: index + 1,
                    preview: line.trim().to_string(),
                });
            }
        }
    }
    Ok(matches)
}

pub fn snapshot_list(project_path: String) -> Result<Vec<SnapshotMetadata>, FileOperationError> {
    Ok(read_snapshots(&canonical_project_path(&project_path)?))
}

pub fn backup_list(project_path: String) -> Result<Vec<BackupMetadata>, FileOperationError> {
    Ok(read_backups(&canonical_project_path(&project_path)?))
}

pub fn snapshot_file(input: SnapshotIdInput) -> Result<FileTextResult, FileOperationError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let snapshot = find_snapshot(&project_path, &input.snapshot_id)?;
    if is_protected_relative_path(&snapshot.file_path) {
        return Err(FileOperationError::ProtectedPath);
    }
    let content_path = snapshot_content_path(&project_path, &snapshot.id);
    let content =
        fs::read_to_string(&content_path).map_err(|error| map_io_error(error, &content_path))?;
    Ok(FileTextResult {
        path: content_path.to_string_lossy().to_string(),
        relative_path: snapshot.file_path,
        content,
    })
}

pub fn restore_snapshot(input: SnapshotIdInput) -> Result<SnapshotMetadata, FileOperationError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let snapshot = find_snapshot(&project_path, &input.snapshot_id)?;
    let target_path = validate_new_target_path(&project_path, &snapshot.file_path)?;
    let existing_content = fs::read_to_string(&target_path).unwrap_or_default();
    create_backup(
        &project_path,
        &target_path,
        "snapshot_restore",
        &existing_content,
    )?;
    let content_path = snapshot_content_path(&project_path, &snapshot.id);
    let snapshot_content =
        fs::read_to_string(&content_path).map_err(|error| map_io_error(error, &content_path))?;
    if let Some(parent) = target_path.parent() {
        fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
    }
    fs::write(&target_path, &snapshot_content)
        .map_err(|error| map_io_error(error, &target_path))?;
    append_timeline_event(&project_path, "snapshot_restored", &snapshot.file_path)?;
    Ok(snapshot)
}

pub fn restore_backup(input: BackupIdInput) -> Result<BackupMetadata, FileOperationError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let backup = find_backup(&project_path, &input.backup_id)?;
    let target_path = validate_new_target_path(&project_path, &backup.file_path)?;
    let backup_content = fs::read_to_string(&backup.backup_path)
        .map_err(|error| map_io_error(error, Path::new(&backup.backup_path)))?;
    if let Some(parent) = target_path.parent() {
        fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
    }
    fs::write(&target_path, backup_content).map_err(|error| map_io_error(error, &target_path))?;
    append_timeline_event(&project_path, "backup_restored", &backup.file_path)?;
    Ok(backup)
}

pub fn delete_backup(input: BackupIdInput) -> Result<Vec<BackupMetadata>, FileOperationError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let mut backups = read_backups(&project_path);
    let backup = backups
        .iter()
        .find(|backup| backup.id == input.backup_id)
        .cloned()
        .ok_or(FileOperationError::BackupNotFound)?;
    let backup_path = PathBuf::from(&backup.backup_path);
    if backup_path.exists() {
        fs::remove_file(&backup_path).map_err(|error| map_io_error(error, &backup_path))?;
    }
    backups.retain(|item| item.id != input.backup_id);
    write_backups(&project_path, &backups)?;
    Ok(backups)
}

fn write_file_with_action(
    input: FileWriteInput,
    action: &str,
    timeline: &str,
) -> Result<SnapshotMetadata, FileOperationError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let target_path = validate_new_target_path(&project_path, &input.target_path)?;
    let original_content = fs::read_to_string(&target_path).unwrap_or_default();
    create_backup(&project_path, &target_path, action, &original_content)?;
    if let Some(parent) = target_path.parent() {
        fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
    }
    fs::write(&target_path, &input.content).map_err(|error| map_io_error(error, &target_path))?;
    let snapshot = create_snapshot(
        &project_path,
        &target_path,
        action,
        &original_content,
        &input.content,
        input.related_task_id,
        input.related_chat_id,
    )?;
    append_timeline_event(&project_path, timeline, &snapshot.file_path)?;
    Ok(snapshot)
}

fn create_backup(
    project_path: &Path,
    target_path: &Path,
    action: &str,
    content: &str,
) -> Result<BackupMetadata, FileOperationError> {
    ensure_engine_dirs(project_path)?;
    let id = format!("backup-{}", timestamp());
    let backup_file = project_path
        .join(".skp")
        .join("backups")
        .join(format!("{id}.bak"));
    fs::write(&backup_file, content).map_err(|error| map_io_error(error, &backup_file))?;
    let backup = BackupMetadata {
        id,
        timestamp: timestamp(),
        action: action.to_string(),
        file_path: relative_path(project_path, target_path),
        backup_path: backup_file.to_string_lossy().to_string(),
        content_hash: hash_content(content),
    };
    let mut backups = read_backups(project_path);
    backups.push(backup.clone());
    write_backups(project_path, &backups)?;
    append_timeline_event(project_path, "backup_created", &backup.file_path)?;
    Ok(backup)
}

fn create_snapshot(
    project_path: &Path,
    target_path: &Path,
    action: &str,
    original_content: &str,
    new_content: &str,
    related_task_id: Option<String>,
    related_chat_id: Option<String>,
) -> Result<SnapshotMetadata, FileOperationError> {
    ensure_engine_dirs(project_path)?;
    let id = format!("snapshot-{}", timestamp());
    let content_path = snapshot_content_path(project_path, &id);
    fs::write(&content_path, original_content)
        .map_err(|error| map_io_error(error, &content_path))?;
    let snapshot = SnapshotMetadata {
        id,
        timestamp: timestamp(),
        action: action.to_string(),
        file_path: relative_path(project_path, target_path),
        original_content_hash: hash_content(original_content),
        new_content_hash: hash_content(new_content),
        related_task_id,
        related_chat_id,
    };
    let mut snapshots = read_snapshots(project_path);
    snapshots.push(snapshot.clone());
    write_snapshots(project_path, &snapshots)?;
    append_timeline_event(project_path, "snapshot_created", &snapshot.file_path)?;
    Ok(snapshot)
}

fn collect_files(
    root: &Path,
    current: &Path,
    files: &mut Vec<String>,
) -> Result<(), FileOperationError> {
    for entry in fs::read_dir(current).map_err(|error| map_io_error(error, current))? {
        let entry = entry.map_err(|error| map_io_error(error, current))?;
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if path.is_dir() {
            if IGNORED_DIRECTORIES
                .iter()
                .any(|ignored| name.eq_ignore_ascii_case(ignored))
            {
                continue;
            }
            collect_files(root, &path, files)?;
        } else {
            let relative = relative_path(root, &path);
            if !is_protected_relative_path(&relative) {
                files.push(relative);
            }
        }
    }
    files.sort();
    Ok(())
}

fn ensure_engine_dirs(project_path: &Path) -> Result<(), FileOperationError> {
    fs::create_dir_all(project_path.join(".skp").join("backups"))
        .map_err(|error| map_io_error(error, &project_path.join(".skp/backups")))?;
    fs::create_dir_all(project_path.join(".skp").join("snapshots"))
        .map_err(|error| map_io_error(error, &project_path.join(".skp/snapshots")))
}

fn read_snapshots(project_path: &Path) -> Vec<SnapshotMetadata> {
    fs::read_to_string(
        project_path
            .join(".skp")
            .join("snapshots")
            .join(SNAPSHOT_INDEX),
    )
    .ok()
    .and_then(|content| serde_json::from_str::<Vec<SnapshotMetadata>>(&content).ok())
    .unwrap_or_default()
}

fn write_snapshots(
    project_path: &Path,
    snapshots: &[SnapshotMetadata],
) -> Result<(), FileOperationError> {
    ensure_engine_dirs(project_path)?;
    let path = project_path
        .join(".skp")
        .join("snapshots")
        .join(SNAPSHOT_INDEX);
    let content = serde_json::to_string_pretty(snapshots)
        .map_err(|error| FileOperationError::Io(error.to_string()))?;
    fs::write(&path, format!("{content}\n")).map_err(|error| map_io_error(error, &path))
}

fn read_backups(project_path: &Path) -> Vec<BackupMetadata> {
    fs::read_to_string(project_path.join(".skp").join("backups").join(BACKUP_INDEX))
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<BackupMetadata>>(&content).ok())
        .unwrap_or_default()
}

fn write_backups(
    project_path: &Path,
    backups: &[BackupMetadata],
) -> Result<(), FileOperationError> {
    ensure_engine_dirs(project_path)?;
    let path = project_path.join(".skp").join("backups").join(BACKUP_INDEX);
    let content = serde_json::to_string_pretty(backups)
        .map_err(|error| FileOperationError::Io(error.to_string()))?;
    fs::write(&path, format!("{content}\n")).map_err(|error| map_io_error(error, &path))
}

fn find_snapshot(
    project_path: &Path,
    snapshot_id: &str,
) -> Result<SnapshotMetadata, FileOperationError> {
    read_snapshots(project_path)
        .into_iter()
        .find(|snapshot| snapshot.id == snapshot_id)
        .ok_or(FileOperationError::SnapshotNotFound)
}

fn find_backup(project_path: &Path, backup_id: &str) -> Result<BackupMetadata, FileOperationError> {
    read_backups(project_path)
        .into_iter()
        .find(|backup| backup.id == backup_id)
        .ok_or(FileOperationError::BackupNotFound)
}

fn snapshot_content_path(project_path: &Path, snapshot_id: &str) -> PathBuf {
    project_path
        .join(".skp")
        .join("snapshots")
        .join(format!("{snapshot_id}.content"))
}

fn canonical_project_path(project_path: &str) -> Result<PathBuf, FileOperationError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(FileOperationError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(FileOperationError::FolderUnavailable(trimmed.to_string()));
    }
    fs::canonicalize(&path).map_err(|error| map_io_error(error, &path))
}

fn validate_existing_file_path(
    project_path: &Path,
    target_path: &str,
) -> Result<PathBuf, FileOperationError> {
    if is_protected_relative_path(target_path) {
        return Err(FileOperationError::ProtectedPath);
    }
    let target = resolve_target_path(project_path, target_path, true)?;
    if !target.is_file() {
        return Err(FileOperationError::InvalidTargetPath);
    }
    Ok(target)
}

fn validate_new_target_path(
    project_path: &Path,
    target_path: &str,
) -> Result<PathBuf, FileOperationError> {
    if is_protected_relative_path(target_path) {
        return Err(FileOperationError::ProtectedPath);
    }
    resolve_target_path(project_path, target_path, false)
}

fn resolve_target_path(
    project_path: &Path,
    target_path: &str,
    must_exist: bool,
) -> Result<PathBuf, FileOperationError> {
    let trimmed = target_path.trim();
    if trimmed.is_empty() {
        return Err(FileOperationError::InvalidTargetPath);
    }
    resolve_workspace_child_path(&project_path.to_string_lossy(), trimmed, must_exist)
        .map_err(map_security_path_error)
}

fn relative_path(project_path: &Path, path: &Path) -> String {
    path.strip_prefix(project_path)
        .ok()
        .and_then(|value| value.to_str())
        .unwrap_or_else(|| path.to_str().unwrap_or(""))
        .replace('\\', "/")
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), FileOperationError> {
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

fn hash_content(content: &str) -> String {
    let mut hasher = DefaultHasher::new();
    content.hash(&mut hasher);
    format!("{:016x}", hasher.finish())
}

fn map_io_error(error: io::Error, path: &Path) -> FileOperationError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => FileOperationError::PermissionDenied(path_text),
        ErrorKind::NotFound => FileOperationError::FolderUnavailable(path_text),
        _ => FileOperationError::Io(format!("{path_text}: {error}")),
    }
}

fn map_security_path_error(reason: String) -> FileOperationError {
    match reason.as_str() {
        "parent_traversal_blocked" | "path_outside_workspace" => {
            FileOperationError::TargetOutsideProject
        }
        "empty_target_path" | "invalid_target_path" => FileOperationError::InvalidTargetPath,
        "target_unavailable_or_permission_denied" | "parent_unavailable_or_permission_denied" => {
            FileOperationError::PermissionDenied(reason)
        }
        _ => FileOperationError::Io(reason),
    }
}

fn timestamp() -> String {
    SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .map(|duration| duration.as_nanos().to_string())
        .unwrap_or_else(|_| "0".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::workspace_service::initialize_project_folder;

    #[test]
    fn creates_edits_deletes_and_restores_snapshot() {
        let project_path = initialized_project("lifecycle");
        create_file(FileWriteInput {
            project_path: project_path.to_string_lossy().to_string(),
            target_path: "src/app.txt".to_string(),
            content: "hello world".to_string(),
            related_task_id: None,
            related_chat_id: None,
        })
        .expect("create file");
        let edit_snapshot = edit_file(FileEditInput {
            project_path: project_path.to_string_lossy().to_string(),
            target_path: "src/app.txt".to_string(),
            find_text: "world".to_string(),
            replace_text: "SKP".to_string(),
            related_task_id: None,
            related_chat_id: None,
        })
        .expect("edit file");
        assert_eq!(
            fs::read_to_string(project_path.join("src/app.txt")).unwrap(),
            "hello SKP"
        );
        delete_file(FilePathInput {
            project_path: project_path.to_string_lossy().to_string(),
            target_path: "src/app.txt".to_string(),
        })
        .expect("delete file");
        assert!(!project_path.join("src/app.txt").exists());
        restore_snapshot(SnapshotIdInput {
            project_path: project_path.to_string_lossy().to_string(),
            snapshot_id: edit_snapshot.id,
        })
        .expect("restore snapshot");
        assert_eq!(
            fs::read_to_string(project_path.join("src/app.txt")).unwrap(),
            "hello world"
        );
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn creates_and_restores_backup() {
        let project_path = initialized_project("backup");
        fs::write(project_path.join("data.txt"), "original").expect("seed file");
        write_file(FileWriteInput {
            project_path: project_path.to_string_lossy().to_string(),
            target_path: "data.txt".to_string(),
            content: "changed".to_string(),
            related_task_id: None,
            related_chat_id: None,
        })
        .expect("write file");
        let backups = backup_list(project_path.to_string_lossy().to_string()).expect("backups");
        assert_eq!(backups.len(), 1);
        restore_backup(BackupIdInput {
            project_path: project_path.to_string_lossy().to_string(),
            backup_id: backups[0].id.clone(),
        })
        .expect("restore backup");
        assert_eq!(
            fs::read_to_string(project_path.join("data.txt")).unwrap(),
            "original"
        );
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn rejects_traversal_and_outside_absolute_paths() {
        let project_path = initialized_project("validate");
        let outside_path = std::env::temp_dir().join(format!("outside-{}.txt", timestamp()));
        fs::write(&outside_path, "outside").expect("write outside");
        assert!(matches!(
            read_file(FilePathInput {
                project_path: project_path.to_string_lossy().to_string(),
                target_path: "../outside.txt".to_string(),
            }),
            Err(FileOperationError::TargetOutsideProject)
        ));
        assert!(matches!(
            read_file(FilePathInput {
                project_path: project_path.to_string_lossy().to_string(),
                target_path: outside_path.to_string_lossy().to_string(),
            }),
            Err(FileOperationError::TargetOutsideProject)
        ));
        fs::remove_dir_all(project_path).expect("cleanup");
        fs::remove_file(outside_path).expect("cleanup outside");
    }

    #[test]
    fn blocks_protected_secret_file_read() {
        let project_path = initialized_project("protected-read");
        fs::write(project_path.join(".env"), "API_KEY=real-secret").expect("env");

        let result = read_file(FilePathInput {
            project_path: project_path.to_string_lossy().to_string(),
            target_path: ".env".to_string(),
        });

        assert!(matches!(result, Err(FileOperationError::ProtectedPath)));
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn filters_protected_files_from_list_and_search() {
        let project_path = initialized_project("protected-list");
        fs::create_dir_all(project_path.join("src")).expect("src");
        fs::write(project_path.join("src/app.txt"), "visible-token").expect("visible");
        fs::write(project_path.join(".env"), "API_KEY=hidden-token").expect("env");

        let list = list_files(project_path.to_string_lossy().to_string()).expect("list");
        assert!(list.files.contains(&"src/app.txt".to_string()));
        assert!(!list.files.contains(&".env".to_string()));

        let matches = search_files(FileSearchInput {
            project_path: project_path.to_string_lossy().to_string(),
            query: "token".to_string(),
        })
        .expect("search");
        assert!(matches.iter().all(|item| item.path != ".env"));
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    fn initialized_project(label: &str) -> PathBuf {
        let project_path =
            std::env::temp_dir().join(format!("skp-fileops-{label}-{}", timestamp()));
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");
        project_path
    }
}
