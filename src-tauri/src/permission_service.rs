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
pub struct PermissionCheckResult {
    pub action_type: String,
    pub decision: String,
    pub risk_level: String,
    pub message: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PermissionCheckInput {
    pub project_path: String,
    pub access_mode: String,
    pub action_type: String,
    pub description: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ApprovalDecisionInput {
    pub project_path: String,
    pub action_type: String,
    pub description: String,
    pub approved: bool,
}

#[derive(Debug)]
pub enum PermissionError {
    InvalidProjectPath,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for PermissionError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for PermissionError {}

pub fn check_permission(
    input: PermissionCheckInput,
) -> Result<PermissionCheckResult, PermissionError> {
    let project_path = validate_project_path(&input.project_path)?;
    let decision = permission_decision(&input.access_mode, &input.action_type);
    let risk_level = risk_level(&input.action_type);
    let result = PermissionCheckResult {
        action_type: input.action_type.clone(),
        decision: decision.to_string(),
        risk_level: risk_level.to_string(),
        message: permission_message(&input.access_mode, &input.action_type, decision),
    };

    append_timeline_event(
        &project_path,
        "permission_checked",
        &format!(
            "{}: {} ({})",
            input.action_type, result.decision, input.description
        ),
    )?;

    if result.decision == "requiresApproval" {
        append_timeline_event(
            &project_path,
            "approval_requested",
            &format!("{}: {}", input.action_type, input.description),
        )?;
    }

    Ok(result)
}

pub fn record_approval_decision(input: ApprovalDecisionInput) -> Result<(), PermissionError> {
    let project_path = validate_project_path(&input.project_path)?;
    append_timeline_event(
        &project_path,
        if input.approved {
            "action_approved"
        } else {
            "action_rejected"
        },
        &format!("{}: {}", input.action_type, input.description),
    )
}

fn permission_decision(access_mode: &str, action_type: &str) -> &'static str {
    if !known_action(action_type) {
        return "denied";
    }

    match access_mode {
        "Full Control" => "allowed",
        "Auto Review" => {
            if action_type == "read_file" {
                "allowed"
            } else {
                "requiresApproval"
            }
        }
        _ => match action_type {
            "read_file" | "create_file" | "edit_file" | "create_folder" | "update_memory"
            | "create_task" => "allowed",
            "delete_file" | "run_command" | "install_package" | "git_action" | "docker_action"
            | "modify_settings" => "requiresApproval",
            _ => "denied",
        },
    }
}

fn risk_level(action_type: &str) -> &'static str {
    match action_type {
        "read_file" | "update_memory" | "create_task" => "low",
        "create_file" | "edit_file" | "create_folder" | "modify_settings" => "medium",
        "delete_file" | "run_command" | "install_package" | "git_action" | "docker_action" => {
            "high"
        }
        _ => "high",
    }
}

fn permission_message(access_mode: &str, action_type: &str, decision: &str) -> String {
    match decision {
        "allowed" => format!("{action_type} is allowed in {access_mode}."),
        "requiresApproval" => {
            format!("{action_type} requires approval in {access_mode}.")
        }
        _ => format!("{action_type} is denied because it is not a known permission action."),
    }
}

fn known_action(action_type: &str) -> bool {
    matches!(
        action_type,
        "read_file"
            | "create_file"
            | "edit_file"
            | "delete_file"
            | "create_folder"
            | "run_command"
            | "install_package"
            | "git_action"
            | "docker_action"
            | "update_memory"
            | "create_task"
            | "modify_settings"
    )
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, PermissionError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(PermissionError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(PermissionError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), PermissionError> {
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

fn map_io_error(error: io::Error, path: &Path) -> PermissionError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => PermissionError::PermissionDenied(path_text),
        ErrorKind::NotFound => PermissionError::FolderUnavailable(path_text),
        _ => PermissionError::Io(format!("{path_text}: {error}")),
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
    fn applies_full_control_rules() {
        assert_eq!(
            permission_decision("Full Control", "delete_file"),
            "allowed"
        );
        assert_eq!(
            permission_decision("Full Control", "docker_action"),
            "allowed"
        );
    }

    #[test]
    fn applies_default_access_rules() {
        assert_eq!(
            permission_decision("Default Access", "read_file"),
            "allowed"
        );
        assert_eq!(
            permission_decision("Default Access", "edit_file"),
            "allowed"
        );
        assert_eq!(
            permission_decision("Default Access", "run_command"),
            "requiresApproval"
        );
        assert_eq!(
            permission_decision("Default Access", "modify_settings"),
            "requiresApproval"
        );
    }

    #[test]
    fn applies_auto_review_rules() {
        assert_eq!(permission_decision("Auto Review", "read_file"), "allowed");
        assert_eq!(
            permission_decision("Auto Review", "create_file"),
            "requiresApproval"
        );
        assert_eq!(
            permission_decision("Auto Review", "create_task"),
            "requiresApproval"
        );
    }

    #[test]
    fn logs_check_and_decision_events() {
        let project_path = temp_project("permission");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let result = check_permission(PermissionCheckInput {
            project_path: project_path.to_string_lossy().to_string(),
            access_mode: "Default Access".to_string(),
            action_type: "run_command".to_string(),
            description: "Preview command permission".to_string(),
        })
        .expect("check permission");
        assert_eq!(result.decision, "requiresApproval");

        record_approval_decision(ApprovalDecisionInput {
            project_path: project_path.to_string_lossy().to_string(),
            action_type: "run_command".to_string(),
            description: "Preview command permission".to_string(),
            approved: true,
        })
        .expect("record approval");

        let timeline =
            fs::read_to_string(project_path.join(".skp/timeline.json")).expect("read timeline");
        assert!(timeline.contains("permission_checked"));
        assert!(timeline.contains("approval_requested"));
        assert!(timeline.contains("action_approved"));

        fs::remove_dir_all(project_path).expect("cleanup");
    }

    fn temp_project(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-permission-{label}-{}", timestamp()))
    }
}
