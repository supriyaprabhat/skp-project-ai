use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::hash_map::DefaultHasher,
    error::Error,
    fmt, fs,
    hash::{Hash, Hasher},
    io::{self, ErrorKind},
    path::{Component, Path, PathBuf},
    time::SystemTime,
};

const REVIEW_INDEX: &str = "reviews.json";
const BACKUP_INDEX: &str = "backups.json";
const SNAPSHOT_INDEX: &str = "snapshots.json";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodeReviewRecord {
    pub id: String,
    pub timestamp: String,
    pub status: String,
    pub action_type: String,
    pub file_path: String,
    pub before_hash: String,
    pub after_hash: String,
    pub before_preview: String,
    pub after_preview: String,
    pub snapshot_id: Option<String>,
    pub backup_id: Option<String>,
    pub task_id: Option<String>,
    pub chat_id: Option<String>,
    pub agent_id: Option<String>,
    #[serde(default)]
    pub before_content: String,
    #[serde(default)]
    pub after_content: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CodeReviewState {
    pub reviews: Vec<CodeReviewRecord>,
    pub pending_count: usize,
    pub accepted_count: usize,
    pub rejected_count: usize,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodeReviewProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodeReviewInput {
    pub project_path: String,
    pub action_type: String,
    pub file_path: String,
    pub before_content: String,
    pub after_content: String,
    pub snapshot_id: Option<String>,
    pub backup_id: Option<String>,
    pub task_id: Option<String>,
    pub chat_id: Option<String>,
    pub agent_id: Option<String>,
    pub status: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CodeReviewActionInput {
    pub project_path: String,
    pub review_id: String,
}

#[derive(Debug)]
pub enum CodeReviewError {
    InvalidProjectPath,
    ReviewNotFound,
    TargetOutsideProject,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for CodeReviewError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::ReviewNotFound => write!(formatter, "Code review record not found."),
            Self::TargetOutsideProject => {
                write!(formatter, "Review action blocked outside workspace.")
            }
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for CodeReviewError {}

pub fn code_review_state(
    input: CodeReviewProjectInput,
) -> Result<CodeReviewState, CodeReviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_review_dir(&project_path)?;
    Ok(state_from_records(read_reviews(&project_path)))
}

pub fn create_code_review(input: CodeReviewInput) -> Result<CodeReviewState, CodeReviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_review_dir(&project_path)?;
    let safe_file_path = validate_relative_path(&input.file_path)?;
    let status = input.status.unwrap_or_else(|| "pending".to_string());
    let record = CodeReviewRecord {
        id: format!("review-{}", timestamp_millis()),
        timestamp: timestamp(),
        status,
        action_type: input.action_type,
        file_path: safe_file_path,
        before_hash: hash_content(&input.before_content),
        after_hash: hash_content(&input.after_content),
        before_preview: preview(&input.before_content),
        after_preview: preview(&input.after_content),
        snapshot_id: input.snapshot_id,
        backup_id: input.backup_id,
        task_id: input.task_id,
        chat_id: input.chat_id,
        agent_id: input.agent_id,
        before_content: input.before_content,
        after_content: input.after_content,
    };
    let mut reviews = read_reviews(&project_path);
    reviews.push(record.clone());
    write_reviews(&project_path, &reviews)?;
    append_timeline_event(&project_path, "code_review_created", &record.file_path)?;
    Ok(state_from_records(reviews))
}

pub fn open_code_review(input: CodeReviewActionInput) -> Result<CodeReviewState, CodeReviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    let record = find_review(&project_path, &input.review_id)?;
    append_timeline_event(&project_path, "code_review_opened", &record.file_path)?;
    Ok(state_from_records(read_reviews(&project_path)))
}

pub fn accept_code_review(
    input: CodeReviewActionInput,
) -> Result<CodeReviewState, CodeReviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut reviews = read_reviews(&project_path);
    let record = reviews
        .iter_mut()
        .find(|review| review.id == input.review_id)
        .ok_or(CodeReviewError::ReviewNotFound)?;
    if record.status == "pending" {
        apply_after_content(&project_path, record)?;
    }
    remove_linked_backup(&project_path, record)?;
    record.status = "accepted".to_string();
    let file_path = record.file_path.clone();
    write_reviews(&project_path, &reviews)?;
    append_timeline_event(&project_path, "code_review_accepted", &file_path)?;
    Ok(state_from_records(reviews))
}

pub fn reject_code_review(
    input: CodeReviewActionInput,
) -> Result<CodeReviewState, CodeReviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut reviews = read_reviews(&project_path);
    let record = reviews
        .iter_mut()
        .find(|review| review.id == input.review_id)
        .ok_or(CodeReviewError::ReviewNotFound)?;
    restore_before_content(&project_path, record)?;
    record.status = "rejected".to_string();
    let file_path = record.file_path.clone();
    write_reviews(&project_path, &reviews)?;
    append_timeline_event(&project_path, "code_review_rejected", &file_path)?;
    Ok(state_from_records(reviews))
}

pub fn restore_code_review(
    input: CodeReviewActionInput,
) -> Result<CodeReviewState, CodeReviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut reviews = read_reviews(&project_path);
    let record = reviews
        .iter_mut()
        .find(|review| review.id == input.review_id)
        .ok_or(CodeReviewError::ReviewNotFound)?;
    restore_before_content(&project_path, record)?;
    record.status = "restored".to_string();
    let file_path = record.file_path.clone();
    write_reviews(&project_path, &reviews)?;
    append_timeline_event(&project_path, "code_review_restored", &file_path)?;
    Ok(state_from_records(reviews))
}

fn apply_after_content(
    project_path: &Path,
    record: &CodeReviewRecord,
) -> Result<(), CodeReviewError> {
    let target = resolve_target(project_path, &record.file_path)?;
    let current_content = fs::read_to_string(&target).unwrap_or_default();
    create_safety_artifacts(
        project_path,
        record,
        "code_review_accept",
        &current_content,
        &record.after_content,
    )?;
    if record.action_type == "deleted" || record.action_type == "delete_file" {
        if target.exists() {
            fs::remove_file(&target).map_err(|error| map_io_error(error, &target))?;
        }
        return Ok(());
    }
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
    }
    fs::write(&target, &record.after_content).map_err(|error| map_io_error(error, &target))
}

fn restore_before_content(
    project_path: &Path,
    record: &CodeReviewRecord,
) -> Result<(), CodeReviewError> {
    let target = resolve_target(project_path, &record.file_path)?;
    let current_content = fs::read_to_string(&target).unwrap_or_default();
    create_safety_artifacts(
        project_path,
        record,
        "code_review_restore",
        &current_content,
        &record.before_content,
    )?;
    if (record.action_type == "created" || record.action_type == "create_file")
        && record.before_content.is_empty()
    {
        if target.exists() {
            fs::remove_file(&target).map_err(|error| map_io_error(error, &target))?;
        }
        return Ok(());
    }
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
    }
    fs::write(&target, &record.before_content).map_err(|error| map_io_error(error, &target))
}

fn create_safety_artifacts(
    project_path: &Path,
    record: &CodeReviewRecord,
    action: &str,
    before_content: &str,
    after_content: &str,
) -> Result<(), CodeReviewError> {
    fs::create_dir_all(project_path.join(".skp").join("backups"))
        .map_err(|error| map_io_error(error, &project_path.join(".skp/backups")))?;
    fs::create_dir_all(project_path.join(".skp").join("snapshots"))
        .map_err(|error| map_io_error(error, &project_path.join(".skp/snapshots")))?;

    let backup_id = format!("backup-{}", timestamp_millis());
    let backup_path = project_path
        .join(".skp")
        .join("backups")
        .join(format!("{backup_id}.bak"));
    fs::write(&backup_path, before_content).map_err(|error| map_io_error(error, &backup_path))?;
    let mut backups =
        fs::read_to_string(project_path.join(".skp").join("backups").join(BACKUP_INDEX))
            .ok()
            .and_then(|content| serde_json::from_str::<Vec<Value>>(&content).ok())
            .unwrap_or_default();
    backups.push(json!({
        "id": backup_id,
        "timestamp": timestamp(),
        "action": action,
        "filePath": record.file_path,
        "backupPath": backup_path.to_string_lossy().to_string(),
        "contentHash": hash_content(before_content),
    }));
    fs::write(
        project_path.join(".skp").join("backups").join(BACKUP_INDEX),
        format!("{}\n", Value::Array(backups)),
    )
    .map_err(|error| map_io_error(error, &project_path.join(".skp/backups").join(BACKUP_INDEX)))?;

    let snapshot_id = format!("snapshot-{}", timestamp_millis());
    let snapshot_content_path = project_path
        .join(".skp")
        .join("snapshots")
        .join(format!("{snapshot_id}.content"));
    fs::write(&snapshot_content_path, before_content)
        .map_err(|error| map_io_error(error, &snapshot_content_path))?;
    let mut snapshots = fs::read_to_string(
        project_path
            .join(".skp")
            .join("snapshots")
            .join(SNAPSHOT_INDEX),
    )
    .ok()
    .and_then(|content| serde_json::from_str::<Vec<Value>>(&content).ok())
    .unwrap_or_default();
    snapshots.push(json!({
        "id": snapshot_id,
        "timestamp": timestamp(),
        "action": action,
        "filePath": record.file_path,
        "originalContentHash": hash_content(before_content),
        "newContentHash": hash_content(after_content),
        "relatedTaskId": record.task_id,
        "relatedChatId": record.chat_id,
    }));
    fs::write(
        project_path
            .join(".skp")
            .join("snapshots")
            .join(SNAPSHOT_INDEX),
        format!("{}\n", Value::Array(snapshots)),
    )
    .map_err(|error| {
        map_io_error(
            error,
            &project_path.join(".skp/snapshots").join(SNAPSHOT_INDEX),
        )
    })?;
    append_timeline_event(project_path, "backup_created", &record.file_path)?;
    append_timeline_event(project_path, "snapshot_created", &record.file_path)
}

fn remove_linked_backup(
    project_path: &Path,
    record: &CodeReviewRecord,
) -> Result<(), CodeReviewError> {
    let Some(backup_id) = &record.backup_id else {
        return Ok(());
    };
    let backup_index = project_path.join(".skp").join("backups").join(BACKUP_INDEX);
    let mut backups = fs::read_to_string(&backup_index)
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<Value>>(&content).ok())
        .unwrap_or_default();
    let backup_path = backups
        .iter()
        .find(|backup| backup.get("id").and_then(Value::as_str) == Some(backup_id))
        .and_then(|backup| backup.get("backupPath").and_then(Value::as_str))
        .map(PathBuf::from);
    if let Some(path) = backup_path {
        if path.exists() {
            fs::remove_file(&path).map_err(|error| map_io_error(error, &path))?;
        }
    }
    backups.retain(|backup| backup.get("id").and_then(Value::as_str) != Some(backup_id));
    fs::write(&backup_index, format!("{}\n", Value::Array(backups)))
        .map_err(|error| map_io_error(error, &backup_index))
}

fn state_from_records(mut reviews: Vec<CodeReviewRecord>) -> CodeReviewState {
    reviews.sort_by(|left, right| right.timestamp.cmp(&left.timestamp));
    CodeReviewState {
        pending_count: reviews
            .iter()
            .filter(|review| review.status == "pending")
            .count(),
        accepted_count: reviews
            .iter()
            .filter(|review| review.status == "accepted")
            .count(),
        rejected_count: reviews
            .iter()
            .filter(|review| review.status == "rejected")
            .count(),
        reviews,
    }
}

fn find_review(project_path: &Path, review_id: &str) -> Result<CodeReviewRecord, CodeReviewError> {
    read_reviews(project_path)
        .into_iter()
        .find(|review| review.id == review_id)
        .ok_or(CodeReviewError::ReviewNotFound)
}

fn ensure_review_dir(project_path: &Path) -> Result<(), CodeReviewError> {
    fs::create_dir_all(project_path.join(".skp").join("reviews"))
        .map_err(|error| map_io_error(error, &project_path.join(".skp/reviews")))?;
    let path = reviews_path(project_path);
    if !path.exists() {
        write_reviews(project_path, &[])?;
    }
    Ok(())
}

fn read_reviews(project_path: &Path) -> Vec<CodeReviewRecord> {
    fs::read_to_string(reviews_path(project_path))
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<CodeReviewRecord>>(&content).ok())
        .unwrap_or_default()
}

fn write_reviews(project_path: &Path, reviews: &[CodeReviewRecord]) -> Result<(), CodeReviewError> {
    let path = reviews_path(project_path);
    let content = serde_json::to_string_pretty(reviews)
        .map_err(|error| CodeReviewError::Io(error.to_string()))?;
    fs::write(&path, format!("{content}\n")).map_err(|error| map_io_error(error, &path))
}

fn reviews_path(project_path: &Path) -> PathBuf {
    project_path.join(".skp").join("reviews").join(REVIEW_INDEX)
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, CodeReviewError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(CodeReviewError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(CodeReviewError::FolderUnavailable(trimmed.to_string()));
    }
    fs::canonicalize(&path).map_err(|error| map_io_error(error, &path))
}

fn validate_relative_path(path: &str) -> Result<String, CodeReviewError> {
    let normalized = path.trim().replace('\\', "/");
    let candidate = PathBuf::from(&normalized);
    if normalized.is_empty()
        || candidate.is_absolute()
        || candidate.components().any(|component| {
            matches!(
                component,
                Component::ParentDir | Component::Prefix(_) | Component::RootDir
            )
        })
        || normalized == ".skp"
        || normalized.starts_with(".skp/")
    {
        return Err(CodeReviewError::TargetOutsideProject);
    }
    Ok(normalized)
}

fn resolve_target(project_path: &Path, file_path: &str) -> Result<PathBuf, CodeReviewError> {
    let safe = validate_relative_path(file_path)?;
    let target = project_path.join(safe);
    let parent = target
        .parent()
        .ok_or(CodeReviewError::TargetOutsideProject)?;
    let canonical_parent = if parent.exists() {
        fs::canonicalize(parent).map_err(|error| map_io_error(error, parent))?
    } else {
        project_path.to_path_buf()
    };
    if !canonical_parent.starts_with(project_path) {
        return Err(CodeReviewError::TargetOutsideProject);
    }
    Ok(target)
}

fn preview(content: &str) -> String {
    let mut text = content.chars().take(2_000).collect::<String>();
    if content.chars().count() > 2_000 {
        text.push_str("\n...");
    }
    text
}

fn hash_content(content: &str) -> String {
    let mut hasher = DefaultHasher::new();
    content.hash(&mut hasher);
    format!("{:x}", hasher.finish())
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), CodeReviewError> {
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

fn map_io_error(error: io::Error, path: &Path) -> CodeReviewError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => CodeReviewError::PermissionDenied(path_text),
        ErrorKind::NotFound => CodeReviewError::FolderUnavailable(path_text),
        _ => CodeReviewError::Io(format!("{path_text}: {error}")),
    }
}

fn timestamp() -> String {
    SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
}

fn timestamp_millis() -> String {
    SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .map(|duration| duration.as_millis().to_string())
        .unwrap_or_else(|_| "0".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::workspace_service::initialize_project_folder;

    #[test]
    fn creates_accepts_and_rejects_reviews() {
        let project_path = std::env::temp_dir().join(format!("skp-review-{}", timestamp_millis()));
        let _ = fs::remove_dir_all(&project_path);
        fs::create_dir_all(&project_path).expect("project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize");
        let state = create_code_review(CodeReviewInput {
            project_path: project_path.to_string_lossy().to_string(),
            action_type: "created".to_string(),
            file_path: "notes.txt".to_string(),
            before_content: String::new(),
            after_content: "hello".to_string(),
            snapshot_id: None,
            backup_id: None,
            task_id: Some("task-1".to_string()),
            chat_id: None,
            agent_id: Some("coder-agent".to_string()),
            status: None,
        })
        .expect("create review");
        let review_id = state.reviews[0].id.clone();
        accept_code_review(CodeReviewActionInput {
            project_path: project_path.to_string_lossy().to_string(),
            review_id: review_id.clone(),
        })
        .expect("accept");
        assert_eq!(
            fs::read_to_string(project_path.join("notes.txt")).unwrap(),
            "hello"
        );
        reject_code_review(CodeReviewActionInput {
            project_path: project_path.to_string_lossy().to_string(),
            review_id,
        })
        .expect("reject");
        assert!(!project_path.join("notes.txt").exists());
        fs::remove_dir_all(project_path).expect("cleanup");
    }
}
