use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::SystemTime,
};

const PLAN_INDEX: &str = "plans.json";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanTask {
    pub title: String,
    pub description: String,
    pub priority: String,
    pub status: String,
    pub assigned_agent: String,
    #[serde(default)]
    pub related_files: Vec<String>,
    #[serde(default)]
    pub phase: String,
    #[serde(default)]
    pub dependencies: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StructuredPlan {
    #[serde(default)]
    pub project_summary: String,
    pub summary: String,
    #[serde(default)]
    pub assumptions: Vec<String>,
    pub tech_stack: Vec<String>,
    pub modules: Vec<String>,
    #[serde(default)]
    pub phases: Vec<String>,
    pub tasks: Vec<PlanTask>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanRecord {
    pub id: String,
    pub timestamp: String,
    pub status: String,
    pub summary: String,
    pub markdown_path: String,
    pub json_path: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanSummary {
    pub latest_plan: Option<PlanRecord>,
    pub approved_count: usize,
    pub pending_count: usize,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavePlanInput {
    pub project_path: String,
    pub plan: StructuredPlan,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanStatusInput {
    pub project_path: String,
    pub plan_id: String,
    pub status: String,
}

#[derive(Debug)]
pub enum PlanError {
    InvalidProjectPath,
    PlanNotFound,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for PlanError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::PlanNotFound => write!(formatter, "Plan not found."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for PlanError {}

pub fn save_plan(input: SavePlanInput) -> Result<PlanRecord, PlanError> {
    let project_path = validate_project_path(&input.project_path)?;
    ensure_plan_dir(&project_path)?;
    let id = format!("plan-{}", timestamp_millis());
    let created_at = timestamp();
    let markdown_path = project_path
        .join(".skp")
        .join("plans")
        .join(format!("{id}.md"));
    let json_path = project_path
        .join(".skp")
        .join("plans")
        .join(format!("{id}.json"));
    let record = PlanRecord {
        id,
        timestamp: created_at,
        status: "pending".to_string(),
        summary: input.plan.summary.clone(),
        markdown_path: markdown_path.to_string_lossy().to_string(),
        json_path: json_path.to_string_lossy().to_string(),
    };

    fs::write(&markdown_path, plan_markdown(&input.plan))
        .map_err(|error| map_io_error(error, &markdown_path))?;
    fs::write(
        &json_path,
        format!(
            "{}\n",
            serde_json::to_string_pretty(&json!({
                "id": record.id,
                "timestamp": record.timestamp,
                "status": record.status,
                "summary": record.summary,
                "plan": input.plan,
            }))
            .map_err(|error| PlanError::Io(error.to_string()))?
        ),
    )
    .map_err(|error| map_io_error(error, &json_path))?;

    let mut records = read_plan_records(&project_path);
    records.push(record.clone());
    write_plan_records(&project_path, &records)?;
    append_timeline_event(&project_path, "plan_created", &record.summary)?;
    append_timeline_event(&project_path, "plan_reviewed", &record.id)?;
    Ok(record)
}

pub fn update_plan_status(input: PlanStatusInput) -> Result<PlanRecord, PlanError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut records = read_plan_records(&project_path);
    let record = records
        .iter_mut()
        .find(|record| record.id == input.plan_id)
        .ok_or(PlanError::PlanNotFound)?;
    record.status = input.status.clone();
    let updated = record.clone();
    write_plan_records(&project_path, &records)?;
    let event = match input.status.as_str() {
        "approved" => "plan_approved",
        "rejected" => "plan_rejected",
        "converted" => "plan_converted_to_tasks",
        _ => "plan_reviewed",
    };
    append_timeline_event(&project_path, event, &updated.id)?;
    Ok(updated)
}

pub fn list_plans(project_path: String) -> Result<Vec<PlanRecord>, PlanError> {
    Ok(read_plan_records(&validate_project_path(&project_path)?))
}

pub fn plan_summary(project_path: String) -> Result<PlanSummary, PlanError> {
    let mut records = read_plan_records(&validate_project_path(&project_path)?);
    records.sort_by(|left, right| left.timestamp.cmp(&right.timestamp));
    let latest_plan = records.last().cloned();
    Ok(PlanSummary {
        latest_plan,
        approved_count: records
            .iter()
            .filter(|record| record.status == "approved" || record.status == "converted")
            .count(),
        pending_count: records
            .iter()
            .filter(|record| record.status == "pending")
            .count(),
    })
}

fn plan_markdown(plan: &StructuredPlan) -> String {
    let mut lines = vec![
        "# SKP Project Plan".to_string(),
        String::new(),
        "## Summary".to_string(),
        if plan.project_summary.trim().is_empty() {
            plan.summary.clone()
        } else {
            plan.project_summary.clone()
        },
        String::new(),
        "## Assumptions".to_string(),
    ];
    lines.extend(plan.assumptions.iter().map(|item| format!("- {item}")));
    lines.push(String::new());
    lines.push("## Phases".to_string());
    lines.extend(plan.phases.iter().map(|item| format!("- {item}")));
    lines.extend(vec![String::new(), "## Tech Stack".to_string()]);
    lines.extend(plan.tech_stack.iter().map(|item| format!("- {item}")));
    lines.push(String::new());
    lines.push("## Modules".to_string());
    lines.extend(plan.modules.iter().map(|item| format!("- {item}")));
    lines.push(String::new());
    lines.push("## Tasks".to_string());
    for task in &plan.tasks {
        lines.push(format!(
            "- [{}] {} ({}, {})",
            task.priority, task.title, task.assigned_agent, task.phase
        ));
        lines.push(format!("  - {}", task.description));
        if !task.related_files.is_empty() {
            lines.push(format!(
                "  - Related files: {}",
                task.related_files.join(", ")
            ));
        }
        if !task.dependencies.is_empty() {
            lines.push(format!(
                "  - Dependencies: {}",
                task.dependencies.join(", ")
            ));
        }
    }
    lines.push(String::new());
    lines.join("\n")
}

fn ensure_plan_dir(project_path: &Path) -> Result<(), PlanError> {
    fs::create_dir_all(project_path.join(".skp").join("plans"))
        .map_err(|error| map_io_error(error, &project_path.join(".skp/plans")))
}

fn read_plan_records(project_path: &Path) -> Vec<PlanRecord> {
    fs::read_to_string(project_path.join(".skp").join("plans").join(PLAN_INDEX))
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<PlanRecord>>(&content).ok())
        .unwrap_or_default()
}

fn write_plan_records(project_path: &Path, records: &[PlanRecord]) -> Result<(), PlanError> {
    ensure_plan_dir(project_path)?;
    let path = project_path.join(".skp").join("plans").join(PLAN_INDEX);
    fs::write(
        &path,
        format!(
            "{}\n",
            serde_json::to_string_pretty(records)
                .map_err(|error| PlanError::Io(error.to_string()))?
        ),
    )
    .map_err(|error| map_io_error(error, &path))
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, PlanError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(PlanError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(PlanError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), PlanError> {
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

fn map_io_error(error: io::Error, path: &Path) -> PlanError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => PlanError::PermissionDenied(path_text),
        ErrorKind::NotFound => PlanError::FolderUnavailable(path_text),
        _ => PlanError::Io(format!("{path_text}: {error}")),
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
    fn saves_plan_and_updates_status() {
        let project_path = temp_project("plan");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");
        let record = save_plan(SavePlanInput {
            project_path: project_path.to_string_lossy().to_string(),
            plan: sample_plan(),
        })
        .expect("save plan");
        assert!(PathBuf::from(&record.markdown_path).is_file());
        assert!(PathBuf::from(&record.json_path).is_file());
        let updated = update_plan_status(PlanStatusInput {
            project_path: project_path.to_string_lossy().to_string(),
            plan_id: record.id,
            status: "approved".to_string(),
        })
        .expect("approve plan");
        assert_eq!(updated.status, "approved");
        let summary = plan_summary(project_path.to_string_lossy().to_string()).expect("summary");
        assert_eq!(summary.approved_count, 1);
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    fn sample_plan() -> StructuredPlan {
        StructuredPlan {
            project_summary: "Build app".to_string(),
            summary: "Build app".to_string(),
            assumptions: vec!["Use existing SKP patterns".to_string()],
            tech_stack: vec!["React".to_string()],
            modules: vec!["Dashboard".to_string()],
            phases: vec!["Phase 1".to_string()],
            tasks: vec![PlanTask {
                title: "Create dashboard".to_string(),
                description: "Build dashboard page".to_string(),
                priority: "High".to_string(),
                status: "Todo".to_string(),
                assigned_agent: "Coder Agent".to_string(),
                related_files: Vec::new(),
                phase: "Phase 1".to_string(),
                dependencies: Vec::new(),
            }],
        }
    }

    fn temp_project(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-plan-{label}-{}", timestamp_millis()))
    }
}
