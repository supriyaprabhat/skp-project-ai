use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::SystemTime,
};

const REPORT_INDEX: &str = "documentation-report.json";
const DOCUMENTATION_FILES: &[(&str, &str)] = &[
    ("README.md", "README"),
    ("SETUP.md", "Setup guide"),
    (".env.example", "Environment example"),
    (".skp/project-summary.md", "Project summary"),
    (".skp/memory/architecture.md", "Architecture memory"),
    (".skp/memory/commands.md", "Commands memory"),
    (".skp/memory/decisions.md", "Decisions memory"),
    (".skp/memory/known-issues.md", "Known issues memory"),
];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentationFileStatus {
    pub path: String,
    pub label: String,
    pub exists: bool,
    pub status: String,
    pub updated_at: Option<String>,
    pub suggested_update: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentationHealth {
    pub documentation_health: String,
    pub missing_docs: Vec<String>,
    pub outdated_docs: Vec<String>,
    pub last_updated_at: Option<String>,
    pub suggested_updates: Vec<String>,
    pub files: Vec<DocumentationFileStatus>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentationDraft {
    pub target_path: String,
    pub title: String,
    pub content: String,
    pub exists: bool,
    pub suggested_update: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentationProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentationGenerateInput {
    pub project_path: String,
    pub target_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentationApplyInput {
    pub project_path: String,
    pub target_path: String,
    pub content: String,
}

#[derive(Debug)]
pub enum DocumentationError {
    InvalidProjectPath,
    InvalidDocumentationPath,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for DocumentationError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::InvalidDocumentationPath => write!(formatter, "Invalid documentation path."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for DocumentationError {}

pub fn documentation_health(
    input: DocumentationProjectInput,
) -> Result<DocumentationHealth, DocumentationError> {
    let project_path = validate_project_path(&input.project_path)?;
    append_timeline_event(
        &project_path,
        "documentation_scan_started",
        "Documentation health scan",
    )?;
    let health = scan_health(&project_path)?;
    write_report(&project_path, &health)?;
    if !health.missing_docs.is_empty() {
        append_timeline_event(
            &project_path,
            "documentation_missing_detected",
            &health.missing_docs.join(", "),
        )?;
    }
    Ok(health)
}

pub fn generate_documentation_update(
    input: DocumentationGenerateInput,
) -> Result<DocumentationDraft, DocumentationError> {
    let project_path = validate_project_path(&input.project_path)?;
    let (target_path, label) = validate_documentation_path(&input.target_path)?;
    let full_path = project_path.join(&target_path);
    let exists = full_path.is_file();
    let content = render_documentation(&project_path, &target_path)?;
    append_timeline_event(
        &project_path,
        "documentation_update_suggested",
        &target_path,
    )?;
    Ok(DocumentationDraft {
        target_path,
        title: label,
        content,
        exists,
        suggested_update: if exists {
            "Review generated replacement before overwriting existing documentation.".to_string()
        } else {
            "Create missing documentation file.".to_string()
        },
    })
}

pub fn apply_documentation_update(
    input: DocumentationApplyInput,
) -> Result<DocumentationHealth, DocumentationError> {
    let project_path = validate_project_path(&input.project_path)?;
    let (target_path, _) = validate_documentation_path(&input.target_path)?;
    let target = project_path.join(&target_path);
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
    }
    let existed = target.is_file();
    fs::write(&target, normalized_content(&input.content))
        .map_err(|error| map_io_error(error, &target))?;
    append_timeline_event(
        &project_path,
        if existed {
            "documentation_file_updated"
        } else {
            "documentation_file_created"
        },
        &target_path,
    )?;
    let health = scan_health(&project_path)?;
    write_report(&project_path, &health)?;
    Ok(health)
}

pub fn update_environment_documentation(project_path: &Path) -> Result<(), DocumentationError> {
    let summary = render_documentation(project_path, ".skp/project-summary.md")?;
    let commands = render_documentation(project_path, ".skp/memory/commands.md")?;
    let summary_path = project_path.join(".skp").join("project-summary.md");
    let commands_path = project_path.join(".skp").join("memory").join("commands.md");
    fs::write(&summary_path, normalized_content(&summary))
        .map_err(|error| map_io_error(error, &summary_path))?;
    fs::write(&commands_path, normalized_content(&commands))
        .map_err(|error| map_io_error(error, &commands_path))?;
    append_timeline_event(
        project_path,
        "documentation_file_updated",
        ".skp/project-summary.md, .skp/memory/commands.md",
    )?;
    Ok(())
}

fn scan_health(project_path: &Path) -> Result<DocumentationHealth, DocumentationError> {
    let env_report_path = project_path
        .join(".skp")
        .join("reports")
        .join("environment-report.md");
    let env_timestamp = file_timestamp(&env_report_path);
    let mut files = Vec::new();
    let mut missing_docs = Vec::new();
    let mut outdated_docs = Vec::new();
    let mut last_updated_at: Option<String> = None;

    for (path, label) in DOCUMENTATION_FILES {
        let full_path = project_path.join(path);
        let exists = full_path.is_file();
        let updated_at = file_timestamp(&full_path);
        if let Some(updated) = &updated_at {
            last_updated_at = Some(
                last_updated_at
                    .map_or_else(|| updated.clone(), |current| current.max(updated.clone())),
            );
        }
        let outdated = exists
            && env_timestamp
                .as_ref()
                .zip(updated_at.as_ref())
                .is_some_and(|(env, updated)| env > updated);
        let status = if !exists {
            missing_docs.push((*path).to_string());
            "missing"
        } else if outdated {
            outdated_docs.push((*path).to_string());
            "outdated"
        } else {
            "present"
        };
        files.push(DocumentationFileStatus {
            path: (*path).to_string(),
            label: (*label).to_string(),
            exists,
            status: status.to_string(),
            updated_at,
            suggested_update: suggestion_for(path, exists, outdated),
        });
    }

    let documentation_health = if missing_docs.is_empty() && outdated_docs.is_empty() {
        "Healthy".to_string()
    } else if missing_docs.len() + outdated_docs.len() <= 2 {
        "Needs attention".to_string()
    } else {
        "Incomplete".to_string()
    };
    let suggested_updates = files
        .iter()
        .filter(|file| file.status != "present")
        .map(|file| format!("{}: {}", file.path, file.suggested_update))
        .collect::<Vec<_>>();

    Ok(DocumentationHealth {
        documentation_health,
        missing_docs,
        outdated_docs,
        last_updated_at,
        suggested_updates,
        files,
    })
}

fn render_documentation(
    project_path: &Path,
    target_path: &str,
) -> Result<String, DocumentationError> {
    let project_name = project_path
        .file_name()
        .map(|name| name.to_string_lossy().to_string())
        .unwrap_or_else(|| "Project".to_string());
    let environment_report = read_optional(
        project_path
            .join(".skp")
            .join("reports")
            .join("environment-report.md"),
    );
    let project_summary = read_optional(project_path.join(".skp").join("project-summary.md"));
    let package_json = read_optional(project_path.join("package.json"));
    let env_hint = if package_json.contains("vite") {
        "VITE_APP_URL=http://localhost:5173"
    } else if package_json.contains("laravel") || project_path.join("artisan").is_file() {
        "APP_URL=http://localhost:8000\nDB_CONNECTION=mysql"
    } else {
        "APP_ENV=local"
    };

    let content = match target_path {
        "README.md" => format!(
            "# {project_name}\n\n## Overview\n\n{}\n\n## Development\n\nSee `SETUP.md` for local setup steps. Use VS Code as the primary editor and terminal.\n\n## Troubleshooting\n\nKnown issues and fixes are tracked in `.skp/memory/known-issues.md`.\n",
            compact_summary(&project_summary, &environment_report)
        ),
        "SETUP.md" => format!(
            "# Setup\n\n## Requirements\n\nReview `.skp/reports/environment-report.md` for detected runtime requirements.\n\n## Common Commands\n\n{}\n\n## Notes\n\nRun commands from the VS Code integrated terminal.\n",
            commands_from_report(&environment_report)
        ),
        ".env.example" => format!("# Environment Example\n\n{env_hint}\n"),
        ".skp/project-summary.md" => {
            if environment_report.trim().is_empty() {
                format!("# {project_name}\n\nNo environment report is available yet.\n")
            } else {
                compact_summary(&project_summary, &environment_report)
            }
        }
        ".skp/memory/architecture.md" => format!(
            "# Architecture\n\n## Current Understanding\n\n{}\n\n## Key Components\n\nUpdate this section as the project structure becomes clearer.\n",
            compact_summary(&project_summary, &environment_report)
        ),
        ".skp/memory/commands.md" => format!(
            "# Commands\n\n{}\n\nRun these from the VS Code integrated terminal.\n",
            commands_from_report(&environment_report)
        ),
        ".skp/memory/decisions.md" => {
            "# Decisions\n\n- Use VS Code as the primary editor and terminal.\n- Keep SKP project metadata inside `.skp/`.\n".to_string()
        }
        ".skp/memory/known-issues.md" => {
            "# Known Issues\n\nDocument recurring errors, root causes, and fixes here after debugging sessions.\n".to_string()
        }
        _ => return Err(DocumentationError::InvalidDocumentationPath),
    };
    Ok(content)
}

fn compact_summary(project_summary: &str, environment_report: &str) -> String {
    if !project_summary.trim().is_empty() {
        return project_summary.trim().to_string();
    }
    if environment_report.trim().is_empty() {
        return "Project documentation has not been generated from an environment scan yet."
            .to_string();
    }
    environment_report
        .lines()
        .take(18)
        .collect::<Vec<_>>()
        .join("\n")
}

fn commands_from_report(environment_report: &str) -> String {
    let mut commands = Vec::new();
    for line in environment_report.lines() {
        if line.starts_with("- Dev:") || line.starts_with("- Build:") || line.starts_with("- Test:")
        {
            commands.push(line.to_string());
        }
    }
    if commands.is_empty() {
        "- Dev: Not detected\n- Build: Not detected\n- Test: Not detected".to_string()
    } else {
        commands.join("\n")
    }
}

fn suggestion_for(path: &str, exists: bool, outdated: bool) -> String {
    if !exists {
        return format!("Generate {path}.");
    }
    if outdated {
        return format!("Refresh {path} from the latest project environment.");
    }
    format!("{path} is current.")
}

fn write_report(
    project_path: &Path,
    health: &DocumentationHealth,
) -> Result<(), DocumentationError> {
    let report_dir = project_path
        .join(".skp")
        .join("reports")
        .join("documentation");
    fs::create_dir_all(&report_dir).map_err(|error| map_io_error(error, &report_dir))?;
    let report_path = report_dir.join(REPORT_INDEX);
    fs::write(
        &report_path,
        format!(
            "{}\n",
            serde_json::to_string_pretty(health)
                .map_err(|error| DocumentationError::Io(error.to_string()))?
        ),
    )
    .map_err(|error| map_io_error(error, &report_path))
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, DocumentationError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(DocumentationError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(DocumentationError::FolderUnavailable(trimmed.to_string()));
    }
    fs::canonicalize(&path).map_err(|error| map_io_error(error, &path))
}

fn validate_documentation_path(path: &str) -> Result<(String, String), DocumentationError> {
    let normalized = path.trim().replace('\\', "/");
    DOCUMENTATION_FILES
        .iter()
        .find(|(allowed_path, _)| *allowed_path == normalized)
        .map(|(allowed_path, label)| ((*allowed_path).to_string(), (*label).to_string()))
        .ok_or(DocumentationError::InvalidDocumentationPath)
}

fn file_timestamp(path: &Path) -> Option<String> {
    path.metadata()
        .ok()
        .and_then(|metadata| metadata.modified().ok())
        .and_then(|modified| modified.duration_since(SystemTime::UNIX_EPOCH).ok())
        .map(|duration| duration.as_secs().to_string())
}

fn read_optional(path: PathBuf) -> String {
    fs::read_to_string(path).unwrap_or_default()
}

fn normalized_content(content: &str) -> String {
    if content.ends_with('\n') {
        content.to_string()
    } else {
        format!("{content}\n")
    }
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), DocumentationError> {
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

fn map_io_error(error: io::Error, path: &Path) -> DocumentationError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => DocumentationError::PermissionDenied(path_text),
        ErrorKind::NotFound => DocumentationError::FolderUnavailable(path_text),
        _ => DocumentationError::Io(format!("{path_text}: {error}")),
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
    fn scans_generates_and_applies_documentation() {
        let project_path = temp_project("docs");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let initial = documentation_health(DocumentationProjectInput {
            project_path: project_path.to_string_lossy().to_string(),
        })
        .expect("health");
        assert!(initial.missing_docs.contains(&"README.md".to_string()));

        let draft = generate_documentation_update(DocumentationGenerateInput {
            project_path: project_path.to_string_lossy().to_string(),
            target_path: "README.md".to_string(),
        })
        .expect("generate readme");
        assert!(!draft.exists);
        assert!(draft.content.contains("#"));

        let setup = generate_documentation_update(DocumentationGenerateInput {
            project_path: project_path.to_string_lossy().to_string(),
            target_path: "SETUP.md".to_string(),
        })
        .expect("generate setup");
        assert!(setup.content.contains("# Setup"));

        let env = generate_documentation_update(DocumentationGenerateInput {
            project_path: project_path.to_string_lossy().to_string(),
            target_path: ".env.example".to_string(),
        })
        .expect("generate env");
        assert!(env.content.contains("APP_ENV") || env.content.contains("APP_URL"));

        let updated = apply_documentation_update(DocumentationApplyInput {
            project_path: project_path.to_string_lossy().to_string(),
            target_path: "README.md".to_string(),
            content: draft.content,
        })
        .expect("apply readme");
        assert!(!updated.missing_docs.contains(&"README.md".to_string()));
        assert!(project_path.join("README.md").is_file());
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    fn temp_project(label: &str) -> PathBuf {
        let millis = SystemTime::now()
            .duration_since(SystemTime::UNIX_EPOCH)
            .map(|duration| duration.as_millis().to_string())
            .unwrap_or_else(|_| "0".to_string());
        std::env::temp_dir().join(format!("skp-{label}-{millis}"))
    }
}
