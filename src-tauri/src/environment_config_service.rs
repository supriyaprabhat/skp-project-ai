use crate::{
    command_runner_service::{dependency_state, CommandProjectInput},
    project_bootstrap_service::detect_project_initialization,
    timeline_logger::{record_timeline_event, TimelineEventInput},
};
use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeMap, BTreeSet},
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

const ENV_FILES: &[&str] = &[
    ".env",
    ".env.example",
    ".env.local",
    ".env.development",
    ".env.production",
    ".env.testing",
];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvironmentSetupState {
    pub env_files: Vec<EnvFileStatus>,
    pub variables: Vec<EnvironmentVariableStatus>,
    pub database: DatabaseConfigStatus,
    pub readiness: ProjectReadiness,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvFileStatus {
    pub path: String,
    pub exists: bool,
    pub readable: bool,
    pub writable: bool,
    pub last_modified: Option<String>,
    pub variable_count: usize,
    pub missing_compared_with_example: Vec<String>,
    pub extra_variables: Vec<String>,
    pub validation_status: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvironmentVariableStatus {
    pub key: String,
    pub source: String,
    pub required: bool,
    pub sensitive: bool,
    pub category: String,
    pub description: String,
    pub default_value: Option<String>,
    pub validation_type: String,
    pub status: String,
    pub masked_value: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseConfigStatus {
    pub detected_driver: Option<String>,
    pub host_configured: bool,
    pub port_configured: bool,
    pub database_configured: bool,
    pub credentials_configured: bool,
    pub connection_status: String,
    pub migration_status: String,
    pub readiness_status: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectReadiness {
    pub status: String,
    pub blockers: Vec<String>,
    pub warnings: Vec<String>,
    pub recommended_action: String,
    pub checked_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvironmentProjectInput {
    pub project_path: String,
}

#[derive(Debug)]
pub enum EnvironmentConfigError {
    InvalidProjectPath,
    FolderUnavailable(String),
    PermissionDenied(String),
    EnvExampleMissing,
    Io(String),
}

impl fmt::Display for EnvironmentConfigError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::EnvExampleMissing => write!(formatter, ".env.example is missing."),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for EnvironmentConfigError {}

pub fn environment_setup_state(
    input: EnvironmentProjectInput,
) -> Result<EnvironmentSetupState, EnvironmentConfigError> {
    let project_path = validate_project_path(&input.project_path)?;
    let env_maps = read_env_maps(&project_path);
    let env_files = env_file_statuses(&project_path, &env_maps)?;
    let variables = variable_statuses(&project_path, &env_maps);
    let database = database_status(&env_maps);
    let readiness = calculate_readiness(&project_path, &variables, &database)?;
    write_readiness_report(&project_path, &readiness, &env_files, &variables, &database)?;
    Ok(EnvironmentSetupState {
        env_files,
        variables,
        database,
        readiness,
    })
}

pub fn create_env_from_example(
    input: EnvironmentProjectInput,
) -> Result<EnvironmentSetupState, EnvironmentConfigError> {
    let project_path = validate_project_path(&input.project_path)?;
    let example_path = project_path.join(".env.example");
    let env_path = project_path.join(".env");
    if !example_path.exists() {
        return Err(EnvironmentConfigError::EnvExampleMissing);
    }
    if env_path.exists() {
        let backup_dir = project_path.join(".skp").join("backups");
        fs::create_dir_all(&backup_dir).map_err(|error| map_io_error(error, &backup_dir))?;
        let backup_path = backup_dir.join(format!("env-{}.backup", timestamp()));
        fs::copy(&env_path, &backup_path).map_err(|error| map_io_error(error, &backup_path))?;
    }
    let sanitized = sanitize_example_env(
        &fs::read_to_string(&example_path).map_err(|error| map_io_error(error, &example_path))?,
    );
    fs::write(&env_path, sanitized).map_err(|error| map_io_error(error, &env_path))?;
    let _ = record_timeline_event(TimelineEventInput {
        project_path: input.project_path.clone(),
        event_type: "environment_file_created".to_string(),
        summary: ".env created from .env.example with secret values redacted.".to_string(),
    });
    environment_setup_state(input)
}

fn env_file_statuses(
    project_path: &Path,
    env_maps: &BTreeMap<String, BTreeMap<String, String>>,
) -> Result<Vec<EnvFileStatus>, EnvironmentConfigError> {
    let example_keys = env_maps
        .get(".env.example")
        .map(|items| items.keys().cloned().collect::<BTreeSet<_>>())
        .unwrap_or_default();
    Ok(ENV_FILES
        .iter()
        .map(|file| {
            let path = project_path.join(file);
            let keys = env_maps
                .get(*file)
                .map(|items| items.keys().cloned().collect::<BTreeSet<_>>())
                .unwrap_or_default();
            let last_modified = path
                .metadata()
                .ok()
                .and_then(|metadata| metadata.modified().ok())
                .and_then(system_time);
            let missing = example_keys.difference(&keys).cloned().collect::<Vec<_>>();
            let extra = keys.difference(&example_keys).cloned().collect::<Vec<_>>();
            let exists = path.exists();
            EnvFileStatus {
                path: (*file).to_string(),
                exists,
                readable: exists && fs::File::open(&path).is_ok(),
                writable: if exists {
                    fs::OpenOptions::new().append(true).open(&path).is_ok()
                } else {
                    project_path.is_dir()
                },
                last_modified,
                variable_count: keys.len(),
                missing_compared_with_example: missing,
                extra_variables: extra,
                validation_status: if exists { "checked" } else { "missing" }.to_string(),
            }
        })
        .collect())
}

fn variable_statuses(
    project_path: &Path,
    env_maps: &BTreeMap<String, BTreeMap<String, String>>,
) -> Vec<EnvironmentVariableStatus> {
    let profile = profile_variables(project_path);
    let env = env_maps.get(".env");
    let example = env_maps.get(".env.example");
    let mut keys = profile
        .iter()
        .map(|item| item.key.to_string())
        .collect::<BTreeSet<_>>();
    if let Some(example) = example {
        keys.extend(example.keys().cloned());
    }
    if let Some(env) = env {
        keys.extend(env.keys().cloned());
    }

    keys.into_iter()
        .map(|key| {
            let profile_item = profile.iter().find(|item| item.key == key);
            let value = env.and_then(|items| items.get(&key));
            let source = if value.is_some() {
                ".env"
            } else if example.and_then(|items| items.get(&key)).is_some() {
                ".env.example"
            } else {
                "profile"
            };
            let sensitive = is_sensitive_key(&key);
            let status = match value {
                None => "missing",
                Some(value) if value.trim().is_empty() => "missing",
                Some(value) if is_placeholder(value) => "placeholder",
                Some(_) => "valid",
            };
            EnvironmentVariableStatus {
                key: key.clone(),
                source: source.to_string(),
                required: profile_item.map(|item| item.required).unwrap_or(false),
                sensitive,
                category: profile_item
                    .map(|item| item.category.to_string())
                    .unwrap_or_else(|| category_for_key(&key)),
                description: profile_item
                    .map(|item| item.description.to_string())
                    .unwrap_or_else(|| format!("Environment variable {key}")),
                default_value: profile_item.and_then(|item| item.default_value.map(str::to_string)),
                validation_type: "string".to_string(),
                status: status.to_string(),
                masked_value: if value.is_some() {
                    "********".to_string()
                } else {
                    "".to_string()
                },
            }
        })
        .collect()
}

fn database_status(env_maps: &BTreeMap<String, BTreeMap<String, String>>) -> DatabaseConfigStatus {
    let env = env_maps.get(".env");
    let driver = env
        .and_then(|items| items.get("DB_CONNECTION"))
        .filter(|value| !value.trim().is_empty())
        .cloned();
    let host = env
        .and_then(|items| items.get("DB_HOST"))
        .is_some_and(|value| !value.trim().is_empty());
    let port = env
        .and_then(|items| items.get("DB_PORT"))
        .is_some_and(|value| !value.trim().is_empty());
    let database = env
        .and_then(|items| items.get("DB_DATABASE"))
        .is_some_and(|value| !value.trim().is_empty());
    let username = env
        .and_then(|items| items.get("DB_USERNAME"))
        .is_some_and(|value| !value.trim().is_empty());
    let password_present = env.and_then(|items| items.get("DB_PASSWORD")).is_some();
    let readiness = if driver.as_deref() == Some("sqlite") {
        if database {
            "configured"
        } else {
            "missing_database"
        }
    } else if driver.is_some() && host && port && database && username && password_present {
        "configured"
    } else if driver.is_some() {
        "incomplete"
    } else {
        "not_detected"
    };
    DatabaseConfigStatus {
        detected_driver: driver,
        host_configured: host,
        port_configured: port,
        database_configured: database,
        credentials_configured: username && password_present,
        connection_status: "not_tested".to_string(),
        migration_status: "not_checked".to_string(),
        readiness_status: readiness.to_string(),
    }
}

fn calculate_readiness(
    project_path: &Path,
    variables: &[EnvironmentVariableStatus],
    database: &DatabaseConfigStatus,
) -> Result<ProjectReadiness, EnvironmentConfigError> {
    let mut blockers = Vec::new();
    let mut warnings = Vec::new();
    let detection = detect_project_initialization(project_path.to_string_lossy().to_string())
        .map_err(|error| EnvironmentConfigError::Io(error.to_string()))?;
    if !detection.initialized {
        blockers.push("Framework bootstrap is incomplete.".to_string());
    }
    let dependency = dependency_state(CommandProjectInput {
        project_path: project_path.to_string_lossy().to_string(),
    })
    .map_err(|error| EnvironmentConfigError::Io(error.to_string()))?;
    if dependency.status == "Dependencies Missing" {
        blockers.push(format!(
            "Dependencies missing: {}.",
            dependency.missing_dependencies.join(", ")
        ));
    }
    for variable in variables {
        if variable.required
            && matches!(
                variable.status.as_str(),
                "missing" | "placeholder" | "invalid"
            )
        {
            blockers.push(format!("{} is {}.", variable.key, variable.status));
        }
    }
    if requires_database(project_path) && database.readiness_status != "configured" {
        blockers.push("Database configuration is incomplete.".to_string());
    }
    if !project_path
        .join(".skp")
        .join("reports")
        .join("environment-report.md")
        .exists()
    {
        blockers.push("Environment report has not been generated.".to_string());
    }
    if !project_path.join("README.md").exists() {
        warnings.push("README.md is missing.".to_string());
    }
    if !project_path.join(".git").is_dir() {
        warnings.push("Git repository is not initialized.".to_string());
    }
    let status = if !detection.initialized {
        "Not Initialized"
    } else if blockers.iter().any(|item| item.contains("Dependencies")) {
        "Missing Dependencies"
    } else if blockers.iter().any(|item| item.contains("Database")) {
        "Database Setup Required"
    } else if blockers
        .iter()
        .any(|item| item.contains("APP_KEY") || item.contains("Environment"))
    {
        "Needs Configuration"
    } else if !blockers.is_empty() {
        "Validation Required"
    } else if warnings.is_empty() {
        "Ready"
    } else {
        "Ready with Warnings"
    };
    Ok(ProjectReadiness {
        status: status.to_string(),
        blockers,
        warnings,
        recommended_action: if status == "Ready" || status == "Ready with Warnings" {
            "continue".to_string()
        } else {
            "open_environment_setup".to_string()
        },
        checked_at: timestamp(),
    })
}

fn write_readiness_report(
    project_path: &Path,
    readiness: &ProjectReadiness,
    env_files: &[EnvFileStatus],
    variables: &[EnvironmentVariableStatus],
    database: &DatabaseConfigStatus,
) -> Result<(), EnvironmentConfigError> {
    let report_dir = project_path.join(".skp").join("reports");
    fs::create_dir_all(&report_dir).map_err(|error| map_io_error(error, &report_dir))?;
    let missing_vars = variables
        .iter()
        .filter(|item| item.required && item.status != "valid")
        .map(|item| item.key.clone())
        .collect::<Vec<_>>();
    let sensitive_count = variables.iter().filter(|item| item.sensitive).count();
    let content = format!(
        "# Project Readiness\n\nStatus: {}\nChecked: {}\n\n## Environment Files\n{}\n\n## Missing Variables\n{}\n\nSensitive variable count: {}\nDatabase driver: {}\nDatabase readiness: {}\n\n## Blockers\n{}\n\n## Warnings\n{}\n",
        readiness.status,
        readiness.checked_at,
        env_files
            .iter()
            .map(|file| format!("- {}: {} variable(s), {}", file.path, file.variable_count, file.validation_status))
            .collect::<Vec<_>>()
            .join("\n"),
        list_or_none(&missing_vars),
        sensitive_count,
        database.detected_driver.clone().unwrap_or_else(|| "not detected".to_string()),
        database.readiness_status,
        list_or_none(&readiness.blockers),
        list_or_none(&readiness.warnings),
    );
    fs::write(report_dir.join("project-readiness.md"), content)
        .map_err(|error| map_io_error(error, &report_dir.join("project-readiness.md")))?;
    Ok(())
}

fn read_env_maps(project_path: &Path) -> BTreeMap<String, BTreeMap<String, String>> {
    ENV_FILES
        .iter()
        .filter_map(|file| {
            let path = project_path.join(file);
            fs::read_to_string(&path)
                .ok()
                .map(|content| ((*file).to_string(), parse_env(&content)))
        })
        .collect()
}

fn parse_env(content: &str) -> BTreeMap<String, String> {
    content
        .lines()
        .filter_map(|line| {
            let trimmed = line.trim();
            if trimmed.is_empty() || trimmed.starts_with('#') {
                return None;
            }
            let (key, value) = trimmed.split_once('=')?;
            Some((
                key.trim().to_string(),
                value.trim().trim_matches('"').to_string(),
            ))
        })
        .collect()
}

fn sanitize_example_env(content: &str) -> String {
    content
        .lines()
        .map(|line| {
            let trimmed = line.trim();
            if trimmed.starts_with('#') || !trimmed.contains('=') {
                return line.to_string();
            }
            let (key, value) = trimmed.split_once('=').unwrap_or((trimmed, ""));
            if is_sensitive_key(key) {
                format!("{key}=")
            } else {
                format!("{key}={}", safe_default(key, value))
            }
        })
        .collect::<Vec<_>>()
        .join("\n")
        + "\n"
}

fn safe_default(key: &str, value: &str) -> String {
    if key == "APP_ENV" && value.trim().is_empty() {
        "local".to_string()
    } else if key == "APP_DEBUG" && value.trim().is_empty() {
        "true".to_string()
    } else if key == "DB_HOST" && value.trim().is_empty() {
        "127.0.0.1".to_string()
    } else {
        value.to_string()
    }
}

#[derive(Clone)]
struct ProfileVariable {
    key: &'static str,
    required: bool,
    category: &'static str,
    description: &'static str,
    default_value: Option<&'static str>,
}

fn profile_variables(project_path: &Path) -> Vec<ProfileVariable> {
    if project_path.join("artisan").exists() {
        return vec![
            pv("APP_NAME", true, "app", "Application name", Some("SKP App")),
            pv(
                "APP_ENV",
                true,
                "app",
                "Application environment",
                Some("local"),
            ),
            pv("APP_KEY", true, "security", "Laravel application key", None),
            pv("APP_DEBUG", true, "app", "Debug mode", Some("true")),
            pv(
                "APP_URL",
                true,
                "app",
                "Application URL",
                Some("http://localhost"),
            ),
            pv(
                "DB_CONNECTION",
                true,
                "database",
                "Database driver",
                Some("mysql"),
            ),
            pv(
                "DB_HOST",
                true,
                "database",
                "Database host",
                Some("127.0.0.1"),
            ),
            pv("DB_PORT", true, "database", "Database port", Some("3306")),
            pv("DB_DATABASE", true, "database", "Database name", None),
            pv("DB_USERNAME", true, "database", "Database username", None),
            pv("DB_PASSWORD", false, "database", "Database password", None),
            pv(
                "CACHE_STORE",
                true,
                "runtime",
                "Cache store",
                Some("database"),
            ),
            pv(
                "QUEUE_CONNECTION",
                true,
                "runtime",
                "Queue connection",
                Some("database"),
            ),
            pv(
                "SESSION_DRIVER",
                true,
                "runtime",
                "Session driver",
                Some("database"),
            ),
            pv("MAIL_MAILER", true, "mail", "Mail transport", Some("log")),
        ];
    }
    if project_path.join("package.json").exists() {
        let package = fs::read_to_string(project_path.join("package.json")).unwrap_or_default();
        if package.contains("vite")
            || project_path.join("vite.config.ts").exists()
            || project_path.join("vite.config.js").exists()
        {
            return vec![
                pv(
                    "VITE_APP_NAME",
                    false,
                    "frontend",
                    "Vite app name",
                    Some("SKP App"),
                ),
                pv("VITE_API_BASE_URL", false, "frontend", "API base URL", None),
            ];
        }
        return vec![
            pv(
                "NODE_ENV",
                true,
                "runtime",
                "Node runtime environment",
                Some("development"),
            ),
            pv("PORT", false, "runtime", "HTTP port", Some("3000")),
            pv("DATABASE_URL", false, "database", "Database URL", None),
            pv("JWT_SECRET", false, "security", "JWT signing secret", None),
        ];
    }
    Vec::new()
}

fn pv(
    key: &'static str,
    required: bool,
    category: &'static str,
    description: &'static str,
    default_value: Option<&'static str>,
) -> ProfileVariable {
    ProfileVariable {
        key,
        required,
        category,
        description,
        default_value,
    }
}

fn requires_database(project_path: &Path) -> bool {
    project_path.join("artisan").exists()
        || project_path.join("database").join("migrations").is_dir()
        || fs::read_to_string(project_path.join("package.json"))
            .unwrap_or_default()
            .to_ascii_lowercase()
            .contains("sequelize")
}

fn is_sensitive_key(key: &str) -> bool {
    let upper = key.to_ascii_uppercase();
    [
        "API_KEY",
        "SECRET",
        "TOKEN",
        "PASSWORD",
        "PRIVATE_KEY",
        "ACCESS_KEY",
        "CLIENT_SECRET",
        "APP_KEY",
    ]
    .iter()
    .any(|item| upper.contains(item))
}

fn is_placeholder(value: &str) -> bool {
    let lower = value.trim().to_ascii_lowercase();
    lower.is_empty()
        || lower.contains("changeme")
        || lower.contains("your_")
        || lower.contains("replace")
        || lower == "null"
        || lower == "todo"
}

fn category_for_key(key: &str) -> String {
    if key.starts_with("DB_") || key == "DATABASE_URL" {
        "database".to_string()
    } else if is_sensitive_key(key) {
        "security".to_string()
    } else if key.starts_with("VITE_") {
        "frontend".to_string()
    } else {
        "general".to_string()
    }
}

fn list_or_none(items: &[String]) -> String {
    if items.is_empty() {
        "None".to_string()
    } else {
        items
            .iter()
            .map(|item| format!("- {item}"))
            .collect::<Vec<_>>()
            .join("\n")
    }
}

fn validate_project_path(path: &str) -> Result<PathBuf, EnvironmentConfigError> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err(EnvironmentConfigError::InvalidProjectPath);
    }
    let project_path = PathBuf::from(trimmed);
    if !project_path.exists() || !project_path.is_dir() {
        return Err(EnvironmentConfigError::FolderUnavailable(
            trimmed.to_string(),
        ));
    }
    Ok(project_path)
}

fn system_time(value: SystemTime) -> Option<String> {
    value
        .duration_since(UNIX_EPOCH)
        .ok()
        .map(|duration| duration.as_secs().to_string())
}

fn map_io_error(error: io::Error, path: &Path) -> EnvironmentConfigError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => EnvironmentConfigError::PermissionDenied(path_text),
        ErrorKind::NotFound => EnvironmentConfigError::FolderUnavailable(path_text),
        _ => EnvironmentConfigError::Io(format!("{path_text}: {error}")),
    }
}

fn timestamp() -> String {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn redacts_sensitive_env_values_and_reports_missing() {
        let project = temp_project("env");
        fs::create_dir_all(&project).expect("project");
        fs::write(project.join("package.json"), "{}").expect("package");
        fs::write(project.join(".env.example"), "API_KEY=secret\nNODE_ENV=\n").expect("example");
        fs::write(
            project.join(".env"),
            "API_KEY=real-secret\nNODE_ENV=development\n",
        )
        .expect("env");

        let state = environment_setup_state(EnvironmentProjectInput {
            project_path: project.to_string_lossy().to_string(),
        })
        .expect("state");

        let api_key = state
            .variables
            .iter()
            .find(|item| item.key == "API_KEY")
            .expect("api key");
        assert!(api_key.sensitive);
        assert_eq!(api_key.masked_value, "********");
        assert!(!format!("{state:?}").contains("real-secret"));
        let _ = fs::remove_dir_all(project);
    }

    #[test]
    fn creates_env_from_example_without_secret_values() {
        let project = temp_project("create");
        fs::create_dir_all(project.join(".skp/backups")).expect("project");
        fs::write(project.join("package.json"), "{}").expect("package");
        fs::write(project.join(".env.example"), "API_KEY=secret\nNODE_ENV=\n").expect("example");

        create_env_from_example(EnvironmentProjectInput {
            project_path: project.to_string_lossy().to_string(),
        })
        .expect("create env");

        let content = fs::read_to_string(project.join(".env")).expect("env");
        assert!(content.contains("API_KEY="));
        assert!(!content.contains("secret"));
        let _ = fs::remove_dir_all(project);
    }

    fn temp_project(label: &str) -> PathBuf {
        let mut path = std::env::temp_dir();
        path.push(format!("skp-env-config-{label}-{}", timestamp()));
        path
    }
}
