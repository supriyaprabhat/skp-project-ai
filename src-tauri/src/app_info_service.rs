use crate::command_runner_service::rescan_toolchains;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    process::Command,
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};

const VERSION_JSON: &str = include_str!("../../release/version.json");
const APP_DATA_DIRS: &[&str] = &[
    "database",
    "settings",
    "logs",
    "cache",
    "providers",
    "agents",
    "templates",
    "plugins",
    "reports",
    "updates",
    "recovery",
];
const REQUIRED_RESOURCES: &[&str] = &[
    "help/getting-started.md",
    "help/troubleshooting.md",
    "agents/builtin-agents.json",
    "templates/builtin-templates.json",
    "policies/command-allowlist.json",
    "policies/security-policy.md",
    "plugins/recommendations.json",
    "environment/profiles.json",
];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReleaseInfo {
    pub app_name: String,
    pub product_name: String,
    pub description: String,
    pub publisher: String,
    pub identifier: String,
    pub version: String,
    pub release_channel: String,
    pub release_name: String,
    pub build_profile: String,
    pub license_status: String,
    pub copyright: String,
    pub build_date: String,
    pub platform: String,
    pub architecture: String,
    pub tauri_version: String,
    pub frontend_version: String,
    pub rust_version: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppDataStatus {
    pub app_data_dir: String,
    pub initialized_dirs: Vec<String>,
    pub missing_resources: Vec<String>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticsExport {
    pub export_path: String,
    pub generated_at: String,
}

#[derive(Debug)]
pub enum AppInfoError {
    AppDataUnavailable(String),
    Io(String),
}

impl fmt::Display for AppInfoError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::AppDataUnavailable(message) => write!(formatter, "{message}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for AppInfoError {}

pub fn release_info() -> ReleaseInfo {
    let metadata = release_metadata();
    ReleaseInfo {
        app_name: text(&metadata, "appName", "SKP"),
        product_name: text(&metadata, "productName", "SKP Coding Agent"),
        description: text(
            &metadata,
            "description",
            "Offline-first AI coding agent for Windows with local and cloud model support.",
        ),
        publisher: text(&metadata, "publisher", "Supriya Prabhat"),
        identifier: text(&metadata, "identifier", "com.skp.codingagent"),
        version: env!("CARGO_PKG_VERSION").to_string(),
        release_channel: text(&metadata, "releaseChannel", "rc"),
        release_name: text(&metadata, "releaseName", "SKP Release Candidate 1"),
        build_profile: text(&metadata, "buildProfile", "release-candidate"),
        license_status: text(&metadata, "licenseStatus", "Free"),
        copyright: text(&metadata, "copyright", "Copyright (c) 2026 SKP"),
        build_date: option_env!("SKP_BUILD_DATE")
            .unwrap_or("development-build")
            .to_string(),
        platform: "Windows".to_string(),
        architecture: std::env::consts::ARCH.to_string(),
        tauri_version: tauri::VERSION.to_string(),
        frontend_version: text(&metadata, "version", env!("CARGO_PKG_VERSION")),
        rust_version: option_env!("RUSTC_VERSION")
            .unwrap_or("not captured")
            .to_string(),
    }
}

pub fn initialize_app_data(app: &AppHandle) -> Result<AppDataStatus, AppInfoError> {
    let root = app_data_dir(app)?;
    let mut initialized_dirs = Vec::new();
    for dir in APP_DATA_DIRS {
        let path = root.join(dir);
        fs::create_dir_all(&path).map_err(|error| map_io_error(error, &path))?;
        initialized_dirs.push(path.to_string_lossy().to_string());
    }
    let startup_marker = root.join("recovery").join("startup-marker.json");
    write_json_file(
        &startup_marker,
        &json!({
            "startedAt": timestamp(),
            "status": "started"
        }),
    )?;

    let missing_resources = missing_resource_files(app);
    let warnings = if missing_resources.is_empty() {
        Vec::new()
    } else {
        vec![
            "One or more bundled resources are missing. Fallback defaults may be used.".to_string(),
        ]
    };

    Ok(AppDataStatus {
        app_data_dir: root.to_string_lossy().to_string(),
        initialized_dirs,
        missing_resources,
        warnings,
    })
}

pub fn app_data_status(app: AppHandle) -> Result<AppDataStatus, AppInfoError> {
    initialize_app_data(&app)
}

pub fn open_app_data_folder(app: AppHandle) -> Result<(), AppInfoError> {
    let root = app_data_dir(&app)?;
    fs::create_dir_all(&root).map_err(|error| map_io_error(error, &root))?;
    Command::new("explorer")
        .arg(&root)
        .spawn()
        .map_err(|error| AppInfoError::Io(format!("Unable to open app data folder: {error}")))?;
    Ok(())
}

pub fn export_diagnostics(app: AppHandle) -> Result<DiagnosticsExport, AppInfoError> {
    let root = app_data_dir(&app)?;
    let report_dir = root.join("reports").join("diagnostics");
    fs::create_dir_all(&report_dir).map_err(|error| map_io_error(error, &report_dir))?;
    let generated_at = timestamp();
    let path = report_dir.join(format!("diagnostics-{generated_at}.json"));
    let payload = json!({
        "releaseInfo": release_info(),
        "generatedAt": generated_at,
        "appDataStatus": initialize_app_data(&app)?,
        "toolchains": rescan_toolchains(),
        "securitySummary": {
            "secretValuesIncluded": false,
            "projectSourceIncluded": false,
            "apiKeysIncluded": false,
            "environmentValuesIncluded": false
        },
        "configurationStatus": {
            "singleUser": true,
            "offlineFirst": true,
            "licenseStatus": "Free",
            "vsCodePrimaryEditor": true
        }
    });
    write_json_file(&path, &payload)?;
    Ok(DiagnosticsExport {
        export_path: path.to_string_lossy().to_string(),
        generated_at,
    })
}

fn release_metadata() -> Value {
    serde_json::from_str(VERSION_JSON).unwrap_or_else(|_| json!({}))
}

fn text(value: &Value, key: &str, fallback: &str) -> String {
    value
        .get(key)
        .and_then(Value::as_str)
        .unwrap_or(fallback)
        .to_string()
}

fn app_data_dir(app: &AppHandle) -> Result<PathBuf, AppInfoError> {
    app.path()
        .app_data_dir()
        .map_err(|error| AppInfoError::AppDataUnavailable(error.to_string()))
}

fn missing_resource_files(app: &AppHandle) -> Vec<String> {
    let dev_resource_root = PathBuf::from(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .map(Path::to_path_buf)
        .unwrap_or_else(|| PathBuf::from("."))
        .join("resources");
    let mut resource_roots = Vec::new();
    if let Ok(resource_dir) = app.path().resource_dir() {
        resource_roots.push(resource_dir.join("resources"));
        resource_roots.push(resource_dir);
    }
    resource_roots.push(dev_resource_root);

    REQUIRED_RESOURCES
        .iter()
        .filter(|relative| {
            !resource_roots
                .iter()
                .any(|root| root.join(relative).is_file())
        })
        .map(|relative| (*relative).to_string())
        .collect()
}

fn write_json_file(path: &Path, value: &Value) -> Result<(), AppInfoError> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
    }
    let content =
        serde_json::to_string_pretty(value).map_err(|error| AppInfoError::Io(error.to_string()))?;
    fs::write(path, format!("{content}\n")).map_err(|error| map_io_error(error, path))
}

fn map_io_error(error: io::Error, path: &Path) -> AppInfoError {
    let path_text = path.to_string_lossy();
    match error.kind() {
        ErrorKind::PermissionDenied => AppInfoError::Io(format!("Permission denied: {path_text}")),
        ErrorKind::NotFound => AppInfoError::Io(format!("Path unavailable: {path_text}")),
        _ => AppInfoError::Io(format!("{path_text}: {error}")),
    }
}

fn timestamp() -> String {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
}
