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

const IGNORED_DIRECTORIES: &[&str] = &["node_modules", "vendor", ".git", "dist", "build", ".skp"];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileNode {
    pub name: String,
    pub path: String,
    pub relative_path: String,
    pub is_directory: bool,
    pub children: Vec<FileNode>,
    pub children_loaded: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileExplorerState {
    pub root: FileNode,
    pub ignored_directories: Vec<String>,
    pub vs_code: VsCodeStatus,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VsCodeStatus {
    pub is_available: bool,
    pub cli_path: Option<String>,
    pub detection_source: String,
    pub version: Option<String>,
    pub setup_instructions: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VsCodeIntegrationState {
    pub status: VsCodeStatus,
    pub project_path: String,
    pub recent_files: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExplorerPathInput {
    pub project_path: String,
    pub target_path: String,
    pub vscode_cli_path: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExplorerLineInput {
    pub project_path: String,
    pub target_path: String,
    pub line_number: u32,
    pub vscode_cli_path: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExplorerProjectInput {
    pub project_path: String,
    pub vscode_cli_path: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VsCodeStatusInput {
    pub vscode_cli_path: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExplorerActionInput {
    pub project_path: String,
    pub target_path: String,
    pub action: String,
}

#[derive(Debug)]
pub enum FileExplorerError {
    InvalidProjectPath,
    TargetOutsideProject,
    FolderUnavailable(String),
    PermissionDenied(String),
    VsCodeUnavailable,
    Io(String),
}

impl fmt::Display for FileExplorerError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::TargetOutsideProject => write!(formatter, "Action blocked outside the project."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::VsCodeUnavailable => write!(formatter, "VS Code CLI is not available."),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for FileExplorerError {}

pub fn get_file_explorer_state(
    project_path: String,
) -> Result<FileExplorerState, FileExplorerError> {
    let project_path = canonical_project_path(&project_path)?;
    let root = build_node(&project_path, &project_path, 0, 1)?;

    Ok(FileExplorerState {
        root,
        ignored_directories: IGNORED_DIRECTORIES
            .iter()
            .map(|item| (*item).to_string())
            .collect(),
        vs_code: get_vs_code_status(None),
    })
}

pub fn get_folder_node(input: ExplorerPathInput) -> Result<FileNode, FileExplorerError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let target_path = validate_target_path(&project_path, &input.target_path)?;
    if !target_path.is_dir() {
        return Err(FileExplorerError::FolderUnavailable(input.target_path));
    }
    build_node(&target_path, &project_path, 0, 1)
}

pub fn get_vs_code_status(input: Option<VsCodeStatusInput>) -> VsCodeStatus {
    let manual_path = input.and_then(|value| value.vscode_cli_path);
    let resolved = resolve_code_cli(manual_path.as_deref());
    VsCodeStatus {
        is_available: resolved.is_some(),
        cli_path: resolved
            .as_ref()
            .map(|cli| cli.path.to_string_lossy().to_string()),
        detection_source: resolved
            .as_ref()
            .map(|cli| cli.source.clone())
            .unwrap_or_else(|| "Not found".to_string()),
        version: resolved
            .as_ref()
            .and_then(|cli| code_version(&cli.path).ok()),
        setup_instructions: vec![
            "Open VS Code".to_string(),
            "Press Ctrl+Shift+P".to_string(),
            "Search \"Shell Command\"".to_string(),
            "Install `code` command in PATH".to_string(),
            "Or browse to the VS Code CLI path in SKP settings.".to_string(),
        ],
    }
}

pub fn get_vs_code_integration_state(
    project_path: String,
    vscode_cli_path: Option<String>,
) -> Result<VsCodeIntegrationState, FileExplorerError> {
    let project_path = canonical_project_path(&project_path)?;
    let status = get_vs_code_status(Some(VsCodeStatusInput { vscode_cli_path }));
    append_timeline_event(&project_path, "vscode_cli_detected", &project_path)?;
    Ok(VsCodeIntegrationState {
        status,
        project_path: project_path.to_string_lossy().to_string(),
        recent_files: read_recent_files(&project_path),
    })
}

pub fn open_project_in_vs_code(input: ExplorerProjectInput) -> Result<(), FileExplorerError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let cli = ensure_code_cli_available(input.vscode_cli_path.as_deref())?;
    run_code_command(
        &cli.path,
        ["-r".to_string(), project_path.to_string_lossy().to_string()],
    )?;
    append_timeline_event(&project_path, "vscode_project_opened", &project_path)?;
    Ok(())
}

pub fn open_file_in_vs_code(input: ExplorerPathInput) -> Result<(), FileExplorerError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let target_path = validate_target_path(&project_path, &input.target_path)?;
    let cli = ensure_code_cli_available(input.vscode_cli_path.as_deref())?;
    run_code_command(&cli.path, [target_path.to_string_lossy().to_string()])?;
    remember_recent_file(&project_path, &target_path)?;
    append_timeline_event(&project_path, "vscode_file_opened", &target_path)?;
    Ok(())
}

pub fn open_file_at_line_in_vs_code(input: ExplorerLineInput) -> Result<(), FileExplorerError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let target_path = validate_target_path(&project_path, &input.target_path)?;
    let cli = ensure_code_cli_available(input.vscode_cli_path.as_deref())?;
    run_code_command(
        &cli.path,
        [
            "-g".to_string(),
            format!(
                "{}:{}",
                target_path.to_string_lossy(),
                input.line_number.max(1)
            ),
        ],
    )?;
    remember_recent_file(&project_path, &target_path)?;
    append_timeline_event(&project_path, "vscode_file_opened", &target_path)?;
    Ok(())
}

pub fn open_vs_code_terminal(input: ExplorerProjectInput) -> Result<(), FileExplorerError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let cli = ensure_code_cli_available(input.vscode_cli_path.as_deref())?;
    run_code_command(
        &cli.path,
        ["-r".to_string(), project_path.to_string_lossy().to_string()],
    )?;
    append_timeline_event(&project_path, "vscode_terminal_requested", &project_path)?;
    Ok(())
}

pub fn reveal_path_in_windows_explorer(input: ExplorerPathInput) -> Result<(), FileExplorerError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let target_path = validate_target_path(&project_path, &input.target_path)?;

    let status = if target_path.is_dir() {
        Command::new("explorer").arg(&target_path).status()
    } else {
        Command::new("explorer")
            .arg(format!("/select,{}", target_path.to_string_lossy()))
            .status()
    }
    .map_err(|error| map_io_error(error, &target_path))?;

    if !status.success() {
        return Err(FileExplorerError::Io(
            "Windows Explorer could not reveal the selected path.".to_string(),
        ));
    }

    append_timeline_event(&project_path, "file_revealed_in_explorer", &target_path)?;
    Ok(())
}

pub fn record_file_explorer_action(input: ExplorerActionInput) -> Result<(), FileExplorerError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let target_path = validate_target_path(&project_path, &input.target_path)?;
    append_timeline_event(&project_path, &input.action, &target_path)
}

pub fn record_path_copied(input: ExplorerPathInput) -> Result<(), FileExplorerError> {
    let project_path = canonical_project_path(&input.project_path)?;
    let target_path = validate_target_path(&project_path, &input.target_path)?;
    append_timeline_event(&project_path, "file_path_copied", &target_path)
}

fn build_node(
    path: &Path,
    root: &Path,
    depth: usize,
    max_depth: usize,
) -> Result<FileNode, FileExplorerError> {
    let metadata = fs::metadata(path).map_err(|error| map_io_error(error, path))?;
    let name = path
        .file_name()
        .and_then(|value| value.to_str())
        .map(ToString::to_string)
        .unwrap_or_else(|| path.to_string_lossy().to_string());
    let relative_path = path
        .strip_prefix(root)
        .ok()
        .and_then(|value| value.to_str())
        .unwrap_or("")
        .replace('\\', "/");

    let mut node = FileNode {
        name,
        path: path.to_string_lossy().to_string(),
        relative_path,
        is_directory: metadata.is_dir(),
        children: Vec::new(),
        children_loaded: !metadata.is_dir(),
    };

    if metadata.is_dir() {
        if depth >= max_depth {
            node.children_loaded = false;
            return Ok(node);
        }

        let mut children = Vec::new();

        for entry in fs::read_dir(path).map_err(|error| map_io_error(error, path))? {
            let entry = entry.map_err(|error| map_io_error(error, path))?;
            let child_path = entry.path();
            let child_name = entry.file_name().to_string_lossy().to_string();

            if child_path.is_dir() && should_ignore_directory(&child_name) {
                continue;
            }

            children.push(build_node(&child_path, root, depth + 1, max_depth)?);
        }

        children.sort_by(|left, right| {
            right
                .is_directory
                .cmp(&left.is_directory)
                .then_with(|| left.name.to_lowercase().cmp(&right.name.to_lowercase()))
        });
        node.children = children;
        node.children_loaded = true;
    }

    Ok(node)
}

fn should_ignore_directory(name: &str) -> bool {
    IGNORED_DIRECTORIES
        .iter()
        .any(|ignored| name.eq_ignore_ascii_case(ignored))
}

fn canonical_project_path(project_path: &str) -> Result<PathBuf, FileExplorerError> {
    let trimmed = project_path.trim();

    if trimmed.is_empty() {
        return Err(FileExplorerError::InvalidProjectPath);
    }

    let path = PathBuf::from(trimmed);

    if !path.exists() || !path.is_dir() {
        return Err(FileExplorerError::FolderUnavailable(trimmed.to_string()));
    }

    fs::canonicalize(&path).map_err(|error| map_io_error(error, &path))
}

fn validate_target_path(
    project_path: &Path,
    target_path: &str,
) -> Result<PathBuf, FileExplorerError> {
    let target = PathBuf::from(target_path.trim());

    if !target.exists() {
        return Err(FileExplorerError::FolderUnavailable(
            target_path.to_string(),
        ));
    }

    let canonical_target =
        fs::canonicalize(&target).map_err(|error| map_io_error(error, &target))?;

    if !canonical_target.starts_with(project_path) {
        return Err(FileExplorerError::TargetOutsideProject);
    }

    Ok(canonical_target)
}

#[derive(Debug, Clone)]
struct ResolvedCli {
    path: PathBuf,
    source: String,
}

fn ensure_code_cli_available(manual_path: Option<&str>) -> Result<ResolvedCli, FileExplorerError> {
    resolve_code_cli(manual_path).ok_or(FileExplorerError::VsCodeUnavailable)
}

fn resolve_code_cli(manual_path: Option<&str>) -> Option<ResolvedCli> {
    if let Some(path) = manual_path.and_then(normalize_cli_candidate) {
        if cli_works(&path) {
            return Some(ResolvedCli {
                path,
                source: "Found by manual path".to_string(),
            });
        }
    }

    for path in path_candidates() {
        if cli_works(&path) {
            return Some(ResolvedCli {
                path,
                source: "Found in PATH".to_string(),
            });
        }
    }

    for path in default_install_candidates() {
        if cli_works(&path) {
            return Some(ResolvedCli {
                path,
                source: "Found in default install path".to_string(),
            });
        }
    }

    None
}

fn normalize_cli_candidate(value: &str) -> Option<PathBuf> {
    let trimmed = value.trim().trim_matches('"');
    if trimmed.is_empty() {
        return None;
    }
    let path = PathBuf::from(trimmed);
    if path.is_file() {
        fs::canonicalize(&path).ok().or(Some(path))
    } else {
        None
    }
}

fn path_candidates() -> Vec<PathBuf> {
    let mut candidates = Vec::new();
    if let Ok(output) = Command::new("where.exe").arg("code").output() {
        if output.status.success() {
            let stdout = String::from_utf8_lossy(&output.stdout);
            for line in stdout.lines() {
                if let Some(path) = normalize_cli_candidate(line) {
                    candidates.push(path);
                }
            }
        }
    }
    candidates.sort_by_key(|path| if is_cmd(path) { 0 } else { 1 });
    candidates
}

fn default_install_candidates() -> Vec<PathBuf> {
    let mut candidates = Vec::new();
    if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
        let base = PathBuf::from(local_app_data)
            .join("Programs")
            .join("Microsoft VS Code")
            .join("bin");
        candidates.push(base.join("code.cmd"));
        candidates.push(base.join("code"));
    }
    if let Ok(user_profile) = std::env::var("USERPROFILE") {
        let base = PathBuf::from(user_profile)
            .join("AppData")
            .join("Local")
            .join("Programs")
            .join("Microsoft VS Code")
            .join("bin");
        candidates.push(base.join("code.cmd"));
        candidates.push(base.join("code"));
    }
    if let Ok(program_files) = std::env::var("ProgramFiles") {
        let base = PathBuf::from(program_files)
            .join("Microsoft VS Code")
            .join("bin");
        candidates.push(base.join("code.cmd"));
        candidates.push(base.join("code"));
    }
    candidates
}

fn cli_works(path: &Path) -> bool {
    code_version(path).is_ok()
}

fn code_version(path: &Path) -> Result<String, FileExplorerError> {
    let output = code_command(path)
        .arg("--version")
        .output()
        .map_err(|error| FileExplorerError::Io(format!("VS Code CLI test failed: {error}")))?;
    if !output.status.success() {
        return Err(FileExplorerError::VsCodeUnavailable);
    }
    Ok(String::from_utf8_lossy(&output.stdout)
        .lines()
        .next()
        .unwrap_or("")
        .trim()
        .to_string())
}

fn run_code_command<I>(cli_path: &Path, args: I) -> Result<(), FileExplorerError>
where
    I: IntoIterator<Item = String>,
{
    code_command(cli_path)
        .args(args)
        .spawn()
        .map(|_| ())
        .map_err(|error| FileExplorerError::Io(format!("VS Code could not be opened: {error}")))
}

fn code_command(cli_path: &Path) -> Command {
    if is_cmd(cli_path) {
        let mut command = Command::new("cmd");
        command.arg("/C").arg(cli_path);
        command
    } else {
        Command::new(cli_path)
    }
}

fn is_cmd(path: &Path) -> bool {
    path.extension()
        .and_then(|extension| extension.to_str())
        .map(|extension| extension.eq_ignore_ascii_case("cmd"))
        .unwrap_or(false)
}

fn recent_files_path(project_path: &Path) -> PathBuf {
    project_path.join(".skp").join("recent-vscode-files.json")
}

fn read_recent_files(project_path: &Path) -> Vec<String> {
    fs::read_to_string(recent_files_path(project_path))
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<String>>(&content).ok())
        .unwrap_or_default()
}

fn remember_recent_file(project_path: &Path, target_path: &Path) -> Result<(), FileExplorerError> {
    let canonical_target =
        fs::canonicalize(target_path).map_err(|error| map_io_error(error, target_path))?;
    let relative = canonical_target
        .strip_prefix(project_path)
        .ok()
        .and_then(|path| path.to_str())
        .unwrap_or_else(|| canonical_target.to_str().unwrap_or(""))
        .replace('\\', "/");
    let mut files = read_recent_files(project_path);
    files.retain(|file| file != &relative);
    files.insert(0, relative);
    files.truncate(10);
    let path = recent_files_path(project_path);
    write_file(
        &path,
        &format!(
            "{}\n",
            serde_json::to_string_pretty(&files)
                .map_err(|error| FileExplorerError::Io(error.to_string()))?
        ),
    )
}

fn append_timeline_event(
    project_path: &Path,
    action: &str,
    target_path: &Path,
) -> Result<(), FileExplorerError> {
    let timeline_path = project_path.join(".skp").join("timeline.json");
    let mut events = read_timeline(&timeline_path);
    events.push(json!({
        "timestamp": timestamp(),
        "action": action,
        "targetPath": target_path.to_string_lossy(),
    }));
    write_file(&timeline_path, &format!("{}\n", Value::Array(events)))
}

fn read_timeline(timeline_path: &Path) -> Vec<Value> {
    fs::read_to_string(timeline_path)
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<Value>>(&content).ok())
        .unwrap_or_default()
}

fn write_file(path: &Path, content: &str) -> Result<(), FileExplorerError> {
    fs::write(path, content).map_err(|error| map_io_error(error, path))
}

fn map_io_error(error: io::Error, path: &Path) -> FileExplorerError {
    let path_text = path.to_string_lossy().to_string();

    match error.kind() {
        ErrorKind::PermissionDenied => FileExplorerError::PermissionDenied(path_text),
        ErrorKind::NotFound => FileExplorerError::FolderUnavailable(path_text),
        _ => FileExplorerError::Io(format!("{path_text}: {error}")),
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
    use crate::workspace_service::initialize_project_folder;

    #[test]
    fn builds_tree_while_ignoring_default_folders() {
        let project_path = unique_temp_project("tree");
        fs::create_dir_all(project_path.join("src")).expect("create src");
        fs::create_dir_all(project_path.join("node_modules")).expect("create ignored");
        fs::write(project_path.join("src").join("main.ts"), "").expect("write file");
        fs::write(project_path.join("node_modules").join("ignored.js"), "").expect("write ignored");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let state = get_file_explorer_state(project_path.to_string_lossy().to_string())
            .expect("get explorer state");

        assert!(state.root.children.iter().any(|child| child.name == "src"));
        assert!(!state
            .root
            .children
            .iter()
            .any(|child| child.name == "node_modules"));
        assert!(!state.root.children.iter().any(|child| child.name == ".skp"));

        fs::remove_dir_all(project_path).expect("cleanup temp project");
    }

    #[test]
    fn lazily_loads_folder_children() {
        let project_path = unique_temp_project("lazy-tree");
        fs::create_dir_all(project_path.join("src").join("deep")).expect("create nested src");
        fs::write(project_path.join("src").join("deep").join("main.ts"), "")
            .expect("write nested file");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let state = get_file_explorer_state(project_path.to_string_lossy().to_string())
            .expect("get explorer state");
        let src = state
            .root
            .children
            .iter()
            .find(|child| child.name == "src")
            .expect("src visible");
        assert!(!src.children_loaded);

        let loaded = get_folder_node(ExplorerPathInput {
            project_path: project_path.to_string_lossy().to_string(),
            target_path: project_path.join("src").to_string_lossy().to_string(),
            vscode_cli_path: None,
        })
        .expect("load src folder");
        assert!(loaded.children_loaded);
        assert!(loaded.children.iter().any(|child| child.name == "deep"));

        fs::remove_dir_all(project_path).expect("cleanup temp project");
    }

    #[test]
    fn rejects_targets_outside_project() {
        let project_path = unique_temp_project("inside");
        let outside_path = unique_temp_project("outside-file.txt");
        fs::create_dir_all(&project_path).expect("create temp project");
        fs::write(&outside_path, "").expect("write outside file");

        let project = canonical_project_path(&project_path.to_string_lossy()).expect("project");
        let error = validate_target_path(&project, &outside_path.to_string_lossy())
            .expect_err("outside path should be rejected");

        assert!(matches!(error, FileExplorerError::TargetOutsideProject));
        fs::remove_dir_all(project_path).expect("cleanup temp project");
        fs::remove_file(outside_path).expect("cleanup outside file");
    }

    #[test]
    fn records_copied_path_and_recent_files_safely() {
        let project_path = unique_temp_project("vscode-recent");
        fs::create_dir_all(project_path.join("src")).expect("create src");
        let file_path = project_path.join("src").join("main.ts");
        fs::write(&file_path, "").expect("write file");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");
        let project = canonical_project_path(&project_path.to_string_lossy()).expect("project");

        remember_recent_file(&project, &file_path).expect("remember recent");
        let state = get_vs_code_integration_state(project_path.to_string_lossy().to_string(), None)
            .expect("integration state");
        assert_eq!(state.recent_files, vec!["src/main.ts".to_string()]);

        record_path_copied(ExplorerPathInput {
            project_path: project_path.to_string_lossy().to_string(),
            target_path: file_path.to_string_lossy().to_string(),
            vscode_cli_path: None,
        })
        .expect("record copied path");
        let timeline =
            fs::read_to_string(project_path.join(".skp/timeline.json")).expect("timeline");
        assert!(timeline.contains("file_path_copied"));
        assert!(timeline.contains("vscode_cli_detected"));

        fs::remove_dir_all(project_path).expect("cleanup temp project");
    }

    fn unique_temp_project(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-explorer-{label}-{}", timestamp()))
    }
}
