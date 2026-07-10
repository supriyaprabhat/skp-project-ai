use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::SystemTime,
};

const DEBUG_INDEX: &str = "debug-reports.json";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DebugProposedFileChange {
    pub path: String,
    pub action_type: String,
    #[serde(default)]
    pub before_content: String,
    #[serde(default)]
    pub after_content: String,
    pub explanation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DebugAnalysis {
    pub error_text: String,
    pub summary: String,
    pub likely_cause: String,
    #[serde(default)]
    pub related_files: Vec<String>,
    pub proposed_fix: String,
    #[serde(default)]
    pub proposed_fix_steps: Vec<String>,
    #[serde(default)]
    pub proposed_file_changes: Vec<DebugProposedFileChange>,
    pub risk_level: String,
    #[serde(default)]
    pub confidence: f64,
    #[serde(default)]
    pub needs_more_info: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DebugReport {
    pub id: String,
    pub timestamp: String,
    pub error_text: String,
    pub summary: String,
    pub likely_cause: String,
    #[serde(default)]
    pub related_files: Vec<String>,
    pub proposed_fix: String,
    pub status: String,
    pub task_id: Option<String>,
    pub chat_id: Option<String>,
    pub agent_id: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DebugReportState {
    pub reports: Vec<DebugReport>,
    pub recent_reports: Vec<DebugReport>,
    pub unresolved_count: usize,
    pub last_status: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DebugProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveDebugReportInput {
    pub project_path: String,
    pub analysis: DebugAnalysis,
    pub chat_id: Option<String>,
    pub agent_id: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DebugReportStatusInput {
    pub project_path: String,
    pub report_id: String,
    pub status: String,
    pub task_id: Option<String>,
}

#[derive(Debug)]
pub enum DebugReportError {
    InvalidProjectPath,
    ReportNotFound,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for DebugReportError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::ReportNotFound => write!(formatter, "Debug report not found."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for DebugReportError {}

pub fn debug_report_state(input: DebugProjectInput) -> Result<DebugReportState, DebugReportError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_debug_dir(&project_path)?;
    Ok(state_from_reports(read_reports(&project_path)))
}

pub fn save_debug_report(input: SaveDebugReportInput) -> Result<DebugReport, DebugReportError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_debug_dir(&project_path)?;
    let id = format!("debug-{}", timestamp_millis());
    let report = DebugReport {
        id,
        timestamp: timestamp(),
        error_text: input.analysis.error_text.clone(),
        summary: input.analysis.summary.clone(),
        likely_cause: input.analysis.likely_cause.clone(),
        related_files: input.analysis.related_files.clone(),
        proposed_fix: input.analysis.proposed_fix.clone(),
        status: "analyzed".to_string(),
        task_id: None,
        chat_id: input.chat_id,
        agent_id: input.agent_id,
    };
    let report_path = project_path
        .join(".skp")
        .join("reports")
        .join("debug")
        .join(format!("{}.json", report.id));
    fs::write(
        &report_path,
        format!(
            "{}\n",
            serde_json::to_string_pretty(&json!({
                "report": report,
                "analysis": input.analysis,
            }))
            .map_err(|error| DebugReportError::Io(error.to_string()))?
        ),
    )
    .map_err(|error| map_io_error(error, &report_path))?;

    let mut reports = read_reports(&project_path);
    reports.push(report.clone());
    write_reports(&project_path, &reports)?;
    append_timeline_event(&project_path, "error_analyzed", &report.summary)?;
    if !report.related_files.is_empty() {
        append_timeline_event(
            &project_path,
            "related_files_detected",
            &report.related_files.join(", "),
        )?;
    }
    append_timeline_event(&project_path, "debug_fix_plan_created", &report.id)?;
    Ok(report)
}

pub fn update_debug_report_status(
    input: DebugReportStatusInput,
) -> Result<DebugReport, DebugReportError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut reports = read_reports(&project_path);
    let report = reports
        .iter_mut()
        .find(|report| report.id == input.report_id)
        .ok_or(DebugReportError::ReportNotFound)?;
    report.status = input.status.clone();
    if input.task_id.is_some() {
        report.task_id = input.task_id;
    }
    let updated = report.clone();
    write_reports(&project_path, &reports)?;
    Ok(updated)
}

fn state_from_reports(mut reports: Vec<DebugReport>) -> DebugReportState {
    reports.sort_by(|left, right| right.timestamp.cmp(&left.timestamp));
    let recent_reports = reports.iter().take(3).cloned().collect::<Vec<_>>();
    let unresolved_count = reports
        .iter()
        .filter(|report| !matches!(report.status.as_str(), "applied" | "rejected"))
        .count();
    let last_status = reports.first().map(|report| report.status.clone());
    DebugReportState {
        reports,
        recent_reports,
        unresolved_count,
        last_status,
    }
}

fn ensure_debug_dir(project_path: &Path) -> Result<(), DebugReportError> {
    let path = project_path.join(".skp").join("reports").join("debug");
    fs::create_dir_all(&path).map_err(|error| map_io_error(error, &path))
}

fn read_reports(project_path: &Path) -> Vec<DebugReport> {
    fs::read_to_string(
        project_path
            .join(".skp")
            .join("reports")
            .join("debug")
            .join(DEBUG_INDEX),
    )
    .ok()
    .and_then(|content| serde_json::from_str::<Vec<DebugReport>>(&content).ok())
    .unwrap_or_default()
}

fn write_reports(project_path: &Path, reports: &[DebugReport]) -> Result<(), DebugReportError> {
    ensure_debug_dir(project_path)?;
    let path = project_path
        .join(".skp")
        .join("reports")
        .join("debug")
        .join(DEBUG_INDEX);
    fs::write(
        &path,
        format!(
            "{}\n",
            serde_json::to_string_pretty(reports)
                .map_err(|error| DebugReportError::Io(error.to_string()))?
        ),
    )
    .map_err(|error| map_io_error(error, &path))
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, DebugReportError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(DebugReportError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(DebugReportError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), DebugReportError> {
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

fn map_io_error(error: io::Error, path: &Path) -> DebugReportError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => DebugReportError::PermissionDenied(path_text),
        ErrorKind::NotFound => DebugReportError::FolderUnavailable(path_text),
        _ => DebugReportError::Io(format!("{path_text}: {error}")),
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
    fn saves_and_updates_debug_report() {
        let project_path = temp_project("debug-report");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let report = save_debug_report(SaveDebugReportInput {
            project_path: project_path.to_string_lossy().to_string(),
            analysis: sample_analysis(),
            chat_id: Some("chat-1".to_string()),
            agent_id: "debugger-agent".to_string(),
        })
        .expect("save debug report");
        assert_eq!(report.status, "analyzed");
        assert!(project_path
            .join(".skp")
            .join("reports")
            .join("debug")
            .join(format!("{}.json", report.id))
            .is_file());

        let updated = update_debug_report_status(DebugReportStatusInput {
            project_path: project_path.to_string_lossy().to_string(),
            report_id: report.id,
            status: "task_created".to_string(),
            task_id: Some("task-1".to_string()),
        })
        .expect("update report");
        assert_eq!(updated.status, "task_created");
        assert_eq!(updated.task_id.as_deref(), Some("task-1"));

        let state = debug_report_state(DebugProjectInput {
            project_path: project_path.to_string_lossy().to_string(),
        })
        .expect("state");
        assert_eq!(state.reports.len(), 1);
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    fn sample_analysis() -> DebugAnalysis {
        DebugAnalysis {
            error_text: "TypeError: value.map is not a function".to_string(),
            summary: "Map called on a non-array value.".to_string(),
            likely_cause: "The component assumes an API result is an array.".to_string(),
            related_files: vec!["src/App.tsx".to_string()],
            proposed_fix: "Guard the value before mapping.".to_string(),
            proposed_fix_steps: vec!["Check data shape".to_string()],
            proposed_file_changes: Vec::new(),
            risk_level: "Low".to_string(),
            confidence: 0.8,
            needs_more_info: false,
        }
    }

    fn temp_project(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-{label}-{}", timestamp_millis()))
    }
}
