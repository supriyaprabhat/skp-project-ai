use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Component, Path, PathBuf},
    process::Command,
    time::SystemTime,
};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitFileChange {
    pub path: String,
    pub index_status: String,
    pub worktree_status: String,
    pub staged: bool,
    pub unstaged: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatus {
    pub is_repo: bool,
    pub current_branch: Option<String>,
    pub changed_files: Vec<GitFileChange>,
    pub last_commit: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GitDiffResult {
    pub path: String,
    pub diff: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitBranchInput {
    pub project_path: String,
    pub branch_name: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitCommitInput {
    pub project_path: String,
    pub message: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitFileInput {
    pub project_path: String,
    pub path: String,
}

#[derive(Debug)]
pub enum GitError {
    InvalidProjectPath,
    InvalidRelativePath,
    InvalidBranchName,
    InvalidCommitMessage,
    FolderUnavailable(String),
    PermissionDenied(String),
    GitFailed(String),
    Io(String),
}

impl fmt::Display for GitError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::InvalidRelativePath => write!(formatter, "Invalid project-relative path."),
            Self::InvalidBranchName => write!(formatter, "Branch name is invalid."),
            Self::InvalidCommitMessage => write!(formatter, "Commit message is required."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::GitFailed(message) => write!(formatter, "{message}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for GitError {}

pub fn git_status(input: GitProjectInput) -> Result<GitStatus, GitError> {
    let project_path = validate_project_path(&input.project_path)?;
    let is_repo = is_git_repo(&project_path)?;

    if !is_repo {
        append_timeline_event(&project_path, "git_status_checked", "Git repo missing")?;
        return Ok(GitStatus {
            is_repo: false,
            current_branch: None,
            changed_files: Vec::new(),
            last_commit: None,
        });
    }

    append_timeline_event(
        &project_path,
        "git_repo_detected",
        "Git repository detected",
    )?;
    let current_branch = run_git_optional(&project_path, &["rev-parse", "--abbrev-ref", "HEAD"]);
    let status_output = run_git(&project_path, &["status", "--porcelain=v1", "-uall"])?;
    let last_commit = run_git_optional(&project_path, &["log", "-1", "--pretty=format:%h %s"]);
    let status = GitStatus {
        is_repo,
        current_branch: current_branch.filter(|branch| !branch.is_empty()),
        changed_files: parse_status(&status_output),
        last_commit: last_commit.filter(|commit| !commit.is_empty()),
    };
    append_timeline_event(
        &project_path,
        "git_status_checked",
        &format!("{} changed file(s)", status.changed_files.len()),
    )?;
    Ok(status)
}

pub fn git_diff(input: GitFileInput) -> Result<GitDiffResult, GitError> {
    let project_path = validate_project_path(&input.project_path)?;
    let relative_path = validate_relative_path(&input.path)?;
    ensure_repo(&project_path)?;
    let path_text = relative_path.to_string_lossy().to_string();
    let unstaged = run_git(&project_path, &["diff", "--", &path_text])?;
    let staged = run_git(&project_path, &["diff", "--cached", "--", &path_text])?;
    append_timeline_event(&project_path, "git_diff_viewed", &path_text)?;
    Ok(GitDiffResult {
        path: path_text,
        diff: join_diff_sections(staged, unstaged),
    })
}

pub fn git_init(input: GitProjectInput) -> Result<GitStatus, GitError> {
    let project_path = validate_project_path(&input.project_path)?;
    run_git(&project_path, &["init"])?;
    append_timeline_event(
        &project_path,
        "git_initialized",
        "Git repository initialized",
    )?;
    git_status(GitProjectInput {
        project_path: input.project_path,
    })
}

pub fn git_create_branch(input: GitBranchInput) -> Result<GitStatus, GitError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_repo(&project_path)?;
    let branch = validate_branch_name(&input.branch_name)?;
    run_git(&project_path, &["branch", &branch])?;
    append_timeline_event(&project_path, "git_branch_created", &branch)?;
    git_status(GitProjectInput {
        project_path: input.project_path,
    })
}

pub fn git_checkout_branch(input: GitBranchInput) -> Result<GitStatus, GitError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_repo(&project_path)?;
    let branch = validate_branch_name(&input.branch_name)?;
    run_git(&project_path, &["checkout", &branch])?;
    append_timeline_event(&project_path, "git_branch_checked_out", &branch)?;
    git_status(GitProjectInput {
        project_path: input.project_path,
    })
}

pub fn git_commit(input: GitCommitInput) -> Result<GitStatus, GitError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_repo(&project_path)?;
    let message = input.message.trim();
    if message.is_empty() {
        return Err(GitError::InvalidCommitMessage);
    }
    run_git(&project_path, &["add", "-A"])?;
    run_git(&project_path, &["commit", "-m", message])?;
    append_timeline_event(&project_path, "git_commit_created", message)?;
    git_status(GitProjectInput {
        project_path: input.project_path,
    })
}

pub fn git_restore_file(input: GitFileInput) -> Result<GitStatus, GitError> {
    let project_path = validate_project_path(&input.project_path)?;
    let relative_path = validate_relative_path(&input.path)?;
    ensure_repo(&project_path)?;
    let path_text = relative_path.to_string_lossy().to_string();
    run_git(
        &project_path,
        &["restore", "--staged", "--worktree", "--", &path_text],
    )?;
    append_timeline_event(&project_path, "git_file_restored", &path_text)?;
    git_status(GitProjectInput {
        project_path: input.project_path,
    })
}

fn ensure_repo(project_path: &Path) -> Result<(), GitError> {
    if is_git_repo(project_path)? {
        Ok(())
    } else {
        Err(GitError::GitFailed(
            "Current project is not a Git repository.".to_string(),
        ))
    }
}

fn is_git_repo(project_path: &Path) -> Result<bool, GitError> {
    match run_git(project_path, &["rev-parse", "--is-inside-work-tree"]) {
        Ok(output) => Ok(output.trim() == "true"),
        Err(GitError::GitFailed(_)) => Ok(false),
        Err(error) => Err(error),
    }
}

fn parse_status(output: &str) -> Vec<GitFileChange> {
    output
        .lines()
        .filter_map(|line| {
            if line.len() < 4 {
                return None;
            }
            let index = line.chars().next().unwrap_or(' ');
            let worktree = line.chars().nth(1).unwrap_or(' ');
            let path = line.get(3..)?.trim().to_string();
            Some(GitFileChange {
                path,
                index_status: status_label(index),
                worktree_status: status_label(worktree),
                staged: index != ' ' && index != '?',
                unstaged: worktree != ' ' || index == '?',
            })
        })
        .collect()
}

fn status_label(status: char) -> String {
    match status {
        'M' => "modified",
        'A' => "added",
        'D' => "deleted",
        'R' => "renamed",
        'C' => "copied",
        'U' => "unmerged",
        '?' => "untracked",
        '!' => "ignored",
        _ => "clean",
    }
    .to_string()
}

fn join_diff_sections(staged: String, unstaged: String) -> String {
    match (staged.trim().is_empty(), unstaged.trim().is_empty()) {
        (true, true) => "No diff available for this file.".to_string(),
        (false, true) => format!("--- Staged diff ---\n{staged}"),
        (true, false) => format!("--- Unstaged diff ---\n{unstaged}"),
        (false, false) => {
            format!("--- Staged diff ---\n{staged}\n\n--- Unstaged diff ---\n{unstaged}")
        }
    }
}

fn run_git(project_path: &Path, args: &[&str]) -> Result<String, GitError> {
    let output = Command::new("git")
        .arg("-C")
        .arg(project_path)
        .args(args)
        .output()
        .map_err(|error| GitError::GitFailed(format!("Unable to run Git: {error}")))?;

    if output.status.success() {
        return Ok(String::from_utf8_lossy(&output.stdout).trim().to_string());
    }

    let message = String::from_utf8_lossy(&output.stderr).trim().to_string();
    let safe_message = if message.is_empty() {
        "Git command failed.".to_string()
    } else {
        message
    };
    let _ = append_timeline_event(
        project_path,
        "git_action_failed",
        &safe_message.chars().take(300).collect::<String>(),
    );
    Err(GitError::GitFailed(safe_message))
}

fn run_git_optional(project_path: &Path, args: &[&str]) -> Option<String> {
    run_git(project_path, args).ok()
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, GitError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(GitError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(GitError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn validate_relative_path(path: &str) -> Result<PathBuf, GitError> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err(GitError::InvalidRelativePath);
    }
    let candidate = PathBuf::from(trimmed);
    if candidate.is_absolute() {
        return Err(GitError::InvalidRelativePath);
    }
    if candidate.components().any(|component| {
        matches!(
            component,
            Component::ParentDir | Component::Prefix(_) | Component::RootDir
        )
    }) {
        return Err(GitError::InvalidRelativePath);
    }
    Ok(candidate)
}

fn validate_branch_name(branch: &str) -> Result<String, GitError> {
    let trimmed = branch.trim();
    if trimmed.is_empty()
        || trimmed.starts_with('-')
        || trimmed.contains("..")
        || trimmed.contains(' ')
        || trimmed.contains('\\')
        || trimmed.contains('~')
        || trimmed.contains('^')
        || trimmed.contains(':')
        || trimmed.contains('?')
        || trimmed.contains('*')
        || trimmed.contains('[')
    {
        return Err(GitError::InvalidBranchName);
    }
    Ok(trimmed.to_string())
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), GitError> {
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

fn map_io_error(error: io::Error, path: &Path) -> GitError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => GitError::PermissionDenied(path_text),
        ErrorKind::NotFound => GitError::FolderUnavailable(path_text),
        _ => GitError::Io(format!("{path_text}: {error}")),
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

    #[test]
    fn parses_porcelain_status() {
        let changes = parse_status(" M README.md\nA  src/main.ts\n?? notes.txt\n");
        assert_eq!(changes.len(), 3);
        assert!(changes[0].unstaged);
        assert!(changes[1].staged);
        assert_eq!(changes[2].index_status, "untracked");
    }

    #[test]
    fn rejects_unsafe_paths_and_branches() {
        assert!(validate_relative_path("../README.md").is_err());
        assert!(validate_relative_path("C:\\tmp\\file.txt").is_err());
        assert!(validate_branch_name("feature/test").is_ok());
        assert!(validate_branch_name("bad branch").is_err());
    }
}
