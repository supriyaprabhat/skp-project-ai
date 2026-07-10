use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind, Read, Write},
    net::{TcpStream, ToSocketAddrs},
    path::{Path, PathBuf},
    process::Command,
    time::{Duration, SystemTime},
};

const COMMON_PREVIEW_URLS: &[&str] = &[
    "http://127.0.0.1:3000",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    "http://127.0.0.1:8000",
    "http://localhost:8000",
    "http://127.0.0.1:8080",
    "http://localhost:8080",
];

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewSettings {
    pub preview_url: Option<String>,
    pub detected_url: Option<String>,
    pub status: String,
    pub detected_dev_command: Option<String>,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewDetectionResult {
    pub detected_urls: Vec<String>,
    pub status: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PreviewUrlInput {
    pub project_path: String,
    pub url: String,
}

#[derive(Debug)]
pub enum PreviewError {
    InvalidProjectPath,
    InvalidUrl,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for PreviewError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::InvalidUrl => write!(
                formatter,
                "Preview URL must be a local http URL using localhost or 127.0.0.1."
            ),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for PreviewError {}

pub fn get_preview_settings(input: PreviewProjectInput) -> Result<PreviewSettings, PreviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    Ok(read_preview_settings(&project_path))
}

pub fn save_preview_url(input: PreviewUrlInput) -> Result<PreviewSettings, PreviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    let url = normalize_local_url(&input.url)?;
    let mut settings = read_preview_settings(&project_path);
    settings.preview_url = Some(url.clone());
    settings.status = if probe_url(&url) { "running" } else { "saved" }.to_string();
    settings.updated_at = timestamp();
    write_preview_settings(&project_path, &settings)?;
    append_timeline_event(&project_path, "preview_url_saved", &url)?;
    Ok(settings)
}

pub fn clear_preview_url(input: PreviewProjectInput) -> Result<PreviewSettings, PreviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut settings = read_preview_settings(&project_path);
    settings.preview_url = None;
    settings.status = "not_configured".to_string();
    settings.updated_at = timestamp();
    write_preview_settings(&project_path, &settings)?;
    append_timeline_event(&project_path, "preview_url_saved", "Preview URL cleared")?;
    Ok(settings)
}

pub fn detect_preview(input: PreviewProjectInput) -> Result<PreviewDetectionResult, PreviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    let detected_urls = COMMON_PREVIEW_URLS
        .iter()
        .filter(|url| probe_url(url))
        .map(|url| (*url).to_string())
        .collect::<Vec<_>>();

    if detected_urls.is_empty() {
        append_timeline_event(
            &project_path,
            "preview_detection_failed",
            "No local preview server found",
        )?;
        return Ok(PreviewDetectionResult {
            detected_urls,
            status: "not_running".to_string(),
        });
    }

    let mut settings = read_preview_settings(&project_path);
    settings.detected_url = detected_urls.first().cloned();
    settings.preview_url = settings
        .preview_url
        .or_else(|| settings.detected_url.clone());
    settings.status = "running".to_string();
    settings.updated_at = timestamp();
    write_preview_settings(&project_path, &settings)?;
    append_timeline_event(
        &project_path,
        "preview_detected",
        detected_urls.first().map(String::as_str).unwrap_or(""),
    )?;
    Ok(PreviewDetectionResult {
        detected_urls,
        status: "running".to_string(),
    })
}

pub fn record_preview_opened(input: PreviewUrlInput) -> Result<(), PreviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    let url = normalize_local_url(&input.url)?;
    append_timeline_event(&project_path, "preview_url_opened", &url)
}

pub fn record_preview_refreshed(input: PreviewUrlInput) -> Result<(), PreviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    let url = normalize_local_url(&input.url)?;
    append_timeline_event(&project_path, "preview_refreshed", &url)
}

pub fn open_preview_external(input: PreviewUrlInput) -> Result<(), PreviewError> {
    let project_path = validate_project_path(&input.project_path)?;
    let url = normalize_local_url(&input.url)?;
    Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", &url])
        .spawn()
        .map_err(|error| {
            PreviewError::Io(format!("External browser could not be opened: {error}"))
        })?;
    append_timeline_event(&project_path, "preview_external_opened", &url)
}

fn probe_url(url: &str) -> bool {
    let Ok(parts) = parse_local_url(url) else {
        return false;
    };
    let Ok(mut addrs) = (parts.host.as_str(), parts.port).to_socket_addrs() else {
        return false;
    };
    let Some(addr) = addrs.next() else {
        return false;
    };
    let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(700)) else {
        return false;
    };
    let _ = stream.set_read_timeout(Some(Duration::from_millis(700)));
    let _ = stream.set_write_timeout(Some(Duration::from_millis(700)));
    let request = format!(
        "GET {} HTTP/1.1\r\nHost: {}\r\nConnection: close\r\n\r\n",
        parts.path, parts.host
    );
    if stream.write_all(request.as_bytes()).is_err() {
        return false;
    }
    let mut buffer = [0_u8; 64];
    matches!(stream.read(&mut buffer), Ok(size) if size > 0 && buffer.starts_with(b"HTTP/"))
}

fn read_preview_settings(project_path: &Path) -> PreviewSettings {
    read_project_settings(project_path)
        .get("preview")
        .cloned()
        .and_then(|value| serde_json::from_value::<PreviewSettings>(value).ok())
        .unwrap_or_else(default_preview_settings)
}

fn write_preview_settings(
    project_path: &Path,
    preview: &PreviewSettings,
) -> Result<(), PreviewError> {
    let path = project_path.join(".skp").join("settings.json");
    let mut content = read_project_settings(project_path)
        .as_object()
        .cloned()
        .unwrap_or_default();
    content.insert(
        "preview".to_string(),
        serde_json::to_value(preview).map_err(|error| PreviewError::Io(error.to_string()))?,
    );
    write_file(&path, &format!("{}\n", Value::Object(content)))
}

fn read_project_settings(project_path: &Path) -> Value {
    fs::read_to_string(project_path.join(".skp").join("settings.json"))
        .ok()
        .and_then(|content| serde_json::from_str::<Value>(&content).ok())
        .unwrap_or_else(|| json!({}))
}

fn default_preview_settings() -> PreviewSettings {
    PreviewSettings {
        preview_url: None,
        detected_url: None,
        status: "not_configured".to_string(),
        detected_dev_command: None,
        updated_at: "0".to_string(),
    }
}

fn normalize_local_url(url: &str) -> Result<String, PreviewError> {
    let mut trimmed = url.trim().trim_end_matches('/').to_string();
    if trimmed.is_empty() {
        return Err(PreviewError::InvalidUrl);
    }
    if !trimmed.starts_with("http://") {
        trimmed = format!("http://{trimmed}");
    }
    let parts = parse_local_url(&trimmed)?;
    Ok(format!(
        "http://{}:{}{}",
        parts.host, parts.port, parts.path
    ))
}

struct LocalUrlParts {
    host: String,
    port: u16,
    path: String,
}

fn parse_local_url(url: &str) -> Result<LocalUrlParts, PreviewError> {
    let rest = url
        .strip_prefix("http://")
        .ok_or(PreviewError::InvalidUrl)?;
    if rest.contains('@') || rest.contains("..") {
        return Err(PreviewError::InvalidUrl);
    }
    let (authority, path) = rest
        .split_once('/')
        .map(|(authority, path)| (authority, format!("/{path}")))
        .unwrap_or((rest, "/".to_string()));
    let (host, port_text) = authority.rsplit_once(':').ok_or(PreviewError::InvalidUrl)?;
    if host != "localhost" && host != "127.0.0.1" {
        return Err(PreviewError::InvalidUrl);
    }
    let port = port_text
        .parse::<u16>()
        .map_err(|_| PreviewError::InvalidUrl)?;
    if port == 0 {
        return Err(PreviewError::InvalidUrl);
    }
    Ok(LocalUrlParts {
        host: host.to_string(),
        port,
        path,
    })
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, PreviewError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(PreviewError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(PreviewError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), PreviewError> {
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
    write_file(&timeline_path, &format!("{}\n", Value::Array(events)))
}

fn write_file(path: &Path, content: &str) -> Result<(), PreviewError> {
    fs::write(path, content).map_err(|error| map_io_error(error, path))
}

fn map_io_error(error: io::Error, path: &Path) -> PreviewError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => PreviewError::PermissionDenied(path_text),
        ErrorKind::NotFound => PreviewError::FolderUnavailable(path_text),
        _ => PreviewError::Io(format!("{path_text}: {error}")),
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
    fn rejects_non_local_urls() {
        assert!(normalize_local_url("https://example.com").is_err());
        assert!(normalize_local_url("http://192.168.0.1:3000").is_err());
        assert_eq!(
            normalize_local_url("localhost:3000").expect("url"),
            "http://localhost:3000/"
        );
    }

    #[test]
    fn saves_preview_settings() {
        let project_path = temp_project("preview-settings");
        fs::create_dir_all(&project_path).expect("project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize");
        let settings = save_preview_url(PreviewUrlInput {
            project_path: project_path.to_string_lossy().to_string(),
            url: "http://127.0.0.1:6553".to_string(),
        })
        .expect("save");
        assert_eq!(
            settings.preview_url.as_deref(),
            Some("http://127.0.0.1:6553/")
        );
        let content =
            fs::read_to_string(project_path.join(".skp/settings.json")).expect("settings");
        assert!(content.contains("previewUrl"));
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn probe_returns_false_for_unavailable_local_server() {
        assert!(!probe_url("http://127.0.0.1:9"));
    }

    fn temp_project(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-{label}-{}", timestamp()))
    }
}
