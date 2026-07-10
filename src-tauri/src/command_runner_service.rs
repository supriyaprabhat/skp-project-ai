use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{
    collections::{HashMap, HashSet},
    error::Error,
    ffi::OsString,
    fmt, fs,
    io::{self, BufRead, BufReader, ErrorKind},
    path::{Component, Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{Arc, Mutex, OnceLock},
    thread,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

const ALLOWED_EXECUTABLES: &[&str] = &[
    "node",
    "npm",
    "npx",
    "php",
    "composer",
    "flutter",
    "dart",
    "git",
    "cargo",
    "rustc",
    "code",
    "docker",
    "docker-compose",
];
const BLOCKED_EXECUTABLES: &[&str] = &[
    "cmd",
    "cmd.exe",
    "powershell",
    "powershell.exe",
    "pwsh",
    "pwsh.exe",
    "shutdown",
    "shutdown.exe",
    "diskpart",
    "diskpart.exe",
    "format",
    "format.com",
    "reg",
    "reg.exe",
    "runas",
    "runas.exe",
];
const SENSITIVE_KEYS: &[&str] = &["key", "token", "secret", "password", "passwd", "auth"];

static CANCELLED_COMMANDS: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum CommandCategory {
    Bootstrap,
    DependencyInstall,
    Validation,
    Git,
    Repair,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum CommandStatus {
    Queued,
    WaitingApproval,
    Running,
    Success,
    Failed,
    Cancelled,
    TimedOut,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CommandRiskLevel {
    Low,
    Medium,
    High,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ControlledCommandRequest {
    pub id: Option<String>,
    pub category: CommandCategory,
    pub executable: String,
    pub arguments: Vec<String>,
    pub working_directory: String,
    pub environment: Option<HashMap<String, String>>,
    pub timeout_seconds: Option<u64>,
    pub risk_level: CommandRiskLevel,
    pub requires_approval: bool,
    pub related_project_id: Option<String>,
    pub related_task_id: Option<String>,
    pub related_chat_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ControlledCommandResult {
    pub id: String,
    pub status: CommandStatus,
    pub started_at: Option<String>,
    pub completed_at: Option<String>,
    pub exit_code: Option<i32>,
    pub stdout: Vec<String>,
    pub stderr: Vec<String>,
    pub error_message: Option<String>,
    pub log_path: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandPolicyResult {
    pub allowed: bool,
    pub executable_path: Option<String>,
    pub message: String,
    pub risk_level: CommandRiskLevel,
    pub blocked_patterns: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedExecutable {
    pub executable: String,
    pub path: Option<String>,
    pub found: bool,
    pub source: String,
    pub version: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DependencyState {
    pub status: String,
    pub project_type: String,
    pub package_manager: String,
    pub missing_dependencies: Vec<String>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectValidationResult {
    pub commands: Vec<ControlledCommandResult>,
    pub status: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CancelCommandInput {
    pub command_id: String,
}

#[derive(Debug)]
pub enum CommandRunnerError {
    InvalidWorkingDirectory,
    ExecutableBlocked(String),
    ExecutableNotAllowed(String),
    ExecutableNotFound(String),
    ArgumentBlocked(String),
    TooManyEnvironmentVariables,
    SpawnFailed(String),
    Io(String),
}

impl fmt::Display for CommandRunnerError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidWorkingDirectory => write!(formatter, "Invalid working directory."),
            Self::ExecutableBlocked(executable) => {
                write!(formatter, "Blocked executable: {executable}")
            }
            Self::ExecutableNotAllowed(executable) => {
                write!(
                    formatter,
                    "Executable is not in the SKP allowlist: {executable}"
                )
            }
            Self::ExecutableNotFound(executable) => {
                write!(formatter, "Executable not found: {executable}")
            }
            Self::ArgumentBlocked(argument) => {
                write!(formatter, "Blocked command argument: {argument}")
            }
            Self::TooManyEnvironmentVariables => {
                write!(formatter, "Too many environment variables.")
            }
            Self::SpawnFailed(message) => write!(formatter, "{message}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for CommandRunnerError {}

pub fn check_command_policy(
    request: ControlledCommandRequest,
) -> Result<CommandPolicyResult, CommandRunnerError> {
    let executable = executable_name(&request.executable);
    let blocked_patterns = blocked_patterns(&request)?;
    if blocked_name(&executable) {
        return Ok(CommandPolicyResult {
            allowed: false,
            executable_path: None,
            message: format!("{executable} is blocked by command policy."),
            risk_level: request.risk_level,
            blocked_patterns,
        });
    }
    if !allowed_name(&executable) {
        return Ok(CommandPolicyResult {
            allowed: false,
            executable_path: None,
            message: format!("{executable} is not in the command allowlist."),
            risk_level: request.risk_level,
            blocked_patterns,
        });
    }
    if !blocked_patterns.is_empty() {
        return Ok(CommandPolicyResult {
            allowed: false,
            executable_path: None,
            message: "Command arguments matched blocked policy patterns.".to_string(),
            risk_level: request.risk_level,
            blocked_patterns,
        });
    }
    let executable_path = resolve_executable_path(&request.executable).ok();
    Ok(CommandPolicyResult {
        allowed: executable_path.is_some(),
        executable_path: executable_path.map(|path| path.to_string_lossy().to_string()),
        message: "Command policy check completed.".to_string(),
        risk_level: request.risk_level,
        blocked_patterns,
    })
}

pub fn execute_controlled_command(
    request: ControlledCommandRequest,
) -> Result<ControlledCommandResult, CommandRunnerError> {
    let id = request
        .id
        .clone()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| format!("command-{}", timestamp()));
    let started_at = timestamp();
    let working_directory = validate_working_directory(&request.working_directory)?;
    validate_policy_or_error(&request)?;
    let executable_path = resolve_executable_path(&request.executable)?;
    validate_arguments(&request.arguments)?;
    validate_environment(request.environment.as_ref())?;
    clear_cancelled(&id);

    let stdout_lines: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
    let stderr_lines: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
    let mut child = spawn_child(&request, &executable_path, &working_directory)?;
    let stdout_handle = child
        .stdout
        .take()
        .map(|stdout| collect_output(stdout_lines.clone(), BufReader::new(stdout)));
    let stderr_handle = child
        .stderr
        .take()
        .map(|stderr| collect_output(stderr_lines.clone(), BufReader::new(stderr)));

    let timeout = Duration::from_secs(request.timeout_seconds.unwrap_or(900).max(1));
    let started = Instant::now();
    let mut exit_code = None;
    let mut error_message = None;

    let status = loop {
        if is_cancelled(&id) {
            kill_child(&mut child);
            error_message = Some("Command cancelled by user.".to_string());
            break CommandStatus::Cancelled;
        }
        if started.elapsed() >= timeout {
            kill_child(&mut child);
            error_message = Some(format!(
                "Command timed out after {} seconds.",
                timeout.as_secs()
            ));
            break CommandStatus::TimedOut;
        }
        match child
            .try_wait()
            .map_err(|error| CommandRunnerError::SpawnFailed(error.to_string()))?
        {
            Some(exit_status) => {
                exit_code = exit_status.code();
                break if exit_status.success() {
                    CommandStatus::Success
                } else {
                    CommandStatus::Failed
                };
            }
            None => thread::sleep(Duration::from_millis(100)),
        }
    };

    if let Some(handle) = stdout_handle {
        let _ = handle.join();
    }
    if let Some(handle) = stderr_handle {
        let _ = handle.join();
    }

    let stdout = redact_lines(clone_lines(&stdout_lines));
    let stderr = redact_lines(clone_lines(&stderr_lines));
    if status == CommandStatus::Failed && error_message.is_none() {
        error_message = Some(
            stderr
                .last()
                .cloned()
                .unwrap_or_else(|| "Command failed.".to_string()),
        );
    }
    let completed_at = timestamp();
    let mut result = ControlledCommandResult {
        id: id.clone(),
        status,
        started_at: Some(started_at),
        completed_at: Some(completed_at),
        exit_code,
        stdout,
        stderr,
        error_message,
        log_path: None,
    };
    let log_path = write_command_logs(&working_directory, &request, &result)?;
    result.log_path = Some(log_path.to_string_lossy().to_string());
    Ok(result)
}

pub fn cancel_controlled_command(input: CancelCommandInput) -> Result<(), CommandRunnerError> {
    cancelled_commands()
        .lock()
        .map_err(|error| CommandRunnerError::Io(error.to_string()))?
        .insert(input.command_id);
    Ok(())
}

pub fn rescan_toolchains() -> Vec<ResolvedExecutable> {
    ALLOWED_EXECUTABLES
        .iter()
        .map(|tool| {
            let path = resolve_executable_path(tool).ok();
            let version = path
                .as_ref()
                .and_then(|resolved| detect_version(resolved).ok());
            ResolvedExecutable {
                executable: tool.to_string(),
                path: path.as_ref().map(|item| item.to_string_lossy().to_string()),
                found: path.is_some(),
                source: if path.is_some() {
                    "PATH or known install path"
                } else {
                    "Not found"
                }
                .to_string(),
                version,
            }
        })
        .collect()
}

pub fn dependency_state(input: CommandProjectInput) -> Result<DependencyState, CommandRunnerError> {
    let project_path = validate_working_directory(&input.project_path)?;
    let mut missing = Vec::new();
    let mut warnings = Vec::new();
    let mut project_type = "Unknown".to_string();
    let mut package_manager = "Unknown".to_string();

    if project_path.join("composer.json").exists() {
        project_type = "Laravel/PHP".to_string();
        if !project_path.join("vendor").exists() {
            missing.push("vendor".to_string());
        }
    }
    if project_path.join("package.json").exists() {
        project_type = if project_path.join("vite.config.ts").exists()
            || project_path.join("vite.config.js").exists()
        {
            "React/Vite or Node".to_string()
        } else {
            "Node.js".to_string()
        };
        package_manager = detect_js_package_manager(&project_path);
        if package_manager != "npm" {
            warnings.push(format!(
                "{package_manager} detected. SKP command execution supports npm first."
            ));
        }
        if !project_path.join("node_modules").exists() {
            missing.push("node_modules".to_string());
        }
    }
    if project_path.join("pubspec.yaml").exists() {
        project_type = "Flutter".to_string();
        package_manager = "flutter".to_string();
        if !project_path.join(".dart_tool").exists() {
            missing.push(".dart_tool".to_string());
        }
    }

    let status = if missing.is_empty() {
        "Dependencies Ready"
    } else {
        "Dependencies Missing"
    };

    Ok(DependencyState {
        status: status.to_string(),
        project_type,
        package_manager,
        missing_dependencies: missing,
        warnings,
    })
}

pub fn install_missing_dependencies(
    input: CommandProjectInput,
) -> Result<Vec<ControlledCommandResult>, CommandRunnerError> {
    let project_path = validate_working_directory(&input.project_path)?;
    let mut results = Vec::new();

    if project_path.join("composer.json").exists() && !project_path.join("vendor").exists() {
        results.push(execute_controlled_command(command_request(
            CommandCategory::DependencyInstall,
            "composer",
            &["install"],
            &project_path,
            1800,
            CommandRiskLevel::Medium,
        ))?);
    }
    if project_path.join("package.json").exists() && !project_path.join("node_modules").exists() {
        let package_manager = detect_js_package_manager(&project_path);
        if package_manager != "npm" {
            return Err(CommandRunnerError::ExecutableNotAllowed(format!(
                "{package_manager} projects are detected but not executable yet"
            )));
        }
        results.push(execute_controlled_command(command_request(
            CommandCategory::DependencyInstall,
            "npm",
            &["install"],
            &project_path,
            1800,
            CommandRiskLevel::Medium,
        ))?);
    }
    if project_path.join("pubspec.yaml").exists() && !project_path.join(".dart_tool").exists() {
        results.push(execute_controlled_command(command_request(
            CommandCategory::DependencyInstall,
            "flutter",
            &["pub", "get"],
            &project_path,
            1800,
            CommandRiskLevel::Medium,
        ))?);
    }

    Ok(results)
}

pub fn validate_project_commands(
    input: CommandProjectInput,
) -> Result<ProjectValidationResult, CommandRunnerError> {
    let project_path = validate_working_directory(&input.project_path)?;
    let mut results = Vec::new();

    if project_path.join("composer.json").exists() {
        results.push(execute_controlled_command(command_request(
            CommandCategory::Validation,
            "php",
            &["artisan", "--version"],
            &project_path,
            300,
            CommandRiskLevel::Low,
        ))?);
    }
    if project_path.join("package.json").exists() {
        let scripts = package_scripts(&project_path);
        if scripts.contains("build") {
            results.push(execute_controlled_command(command_request(
                CommandCategory::Validation,
                "npm",
                &["run", "build"],
                &project_path,
                900,
                CommandRiskLevel::Low,
            ))?);
        } else {
            results.push(execute_controlled_command(command_request(
                CommandCategory::Validation,
                "npm",
                &["--version"],
                &project_path,
                120,
                CommandRiskLevel::Low,
            ))?);
        }
    }
    if project_path.join("pubspec.yaml").exists() {
        results.push(execute_controlled_command(command_request(
            CommandCategory::Validation,
            "flutter",
            &["analyze"],
            &project_path,
            900,
            CommandRiskLevel::Low,
        ))?);
    }
    if project_path.join("src-tauri").join("Cargo.toml").exists() {
        results.push(execute_controlled_command(command_request(
            CommandCategory::Validation,
            "cargo",
            &["check"],
            &project_path.join("src-tauri"),
            900,
            CommandRiskLevel::Low,
        ))?);
    }

    let status = if results
        .iter()
        .all(|result| result.status == CommandStatus::Success)
    {
        "success"
    } else {
        "failed"
    };
    Ok(ProjectValidationResult {
        commands: results,
        status: status.to_string(),
    })
}

fn command_request(
    category: CommandCategory,
    executable: &str,
    arguments: &[&str],
    working_directory: &Path,
    timeout_seconds: u64,
    risk_level: CommandRiskLevel,
) -> ControlledCommandRequest {
    ControlledCommandRequest {
        id: Some(format!("command-{}", timestamp())),
        category,
        executable: executable.to_string(),
        arguments: arguments.iter().map(|item| item.to_string()).collect(),
        working_directory: working_directory.to_string_lossy().to_string(),
        environment: None,
        timeout_seconds: Some(timeout_seconds),
        risk_level,
        requires_approval: true,
        related_project_id: None,
        related_task_id: None,
        related_chat_id: None,
    }
}

fn spawn_child(
    request: &ControlledCommandRequest,
    executable_path: &Path,
    working_directory: &Path,
) -> Result<Child, CommandRunnerError> {
    let mut command = Command::new(executable_path);
    command
        .args(&request.arguments)
        .current_dir(working_directory)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .stdin(Stdio::null());
    if let Some(environment) = &request.environment {
        for (key, value) in environment {
            if !is_sensitive(key) {
                command.env(key, value);
            }
        }
    }
    command.spawn().map_err(|error| {
        CommandRunnerError::SpawnFailed(format!("Unable to start command: {error}"))
    })
}

fn collect_output<R: BufRead + Send + 'static>(
    target: Arc<Mutex<Vec<String>>>,
    mut reader: R,
) -> thread::JoinHandle<()> {
    thread::spawn(move || {
        let mut line = String::new();
        loop {
            line.clear();
            match reader.read_line(&mut line) {
                Ok(0) | Err(_) => break,
                Ok(_) => {
                    let clean_line = line.trim_end().to_string();
                    if let Ok(mut lines) = target.lock() {
                        lines.push(clean_line.clone());
                    }
                }
            }
        }
    })
}

fn kill_child(child: &mut Child) {
    let _ = child.kill();
    let _ = child.wait();
}

fn clone_lines(lines: &Arc<Mutex<Vec<String>>>) -> Vec<String> {
    lines.lock().map(|items| items.clone()).unwrap_or_default()
}

fn redact_lines(lines: Vec<String>) -> Vec<String> {
    lines
        .into_iter()
        .map(|line| redact_sensitive_text(&line))
        .collect()
}

fn validate_policy_or_error(request: &ControlledCommandRequest) -> Result<(), CommandRunnerError> {
    let executable = executable_name(&request.executable);
    if blocked_name(&executable) {
        return Err(CommandRunnerError::ExecutableBlocked(executable));
    }
    if !allowed_name(&executable) {
        return Err(CommandRunnerError::ExecutableNotAllowed(executable));
    }
    let blocked = blocked_patterns(request)?;
    if let Some(pattern) = blocked.first() {
        return Err(CommandRunnerError::ArgumentBlocked(pattern.clone()));
    }
    validate_arguments(&request.arguments)?;
    Ok(())
}

fn validate_arguments(arguments: &[String]) -> Result<(), CommandRunnerError> {
    for argument in arguments {
        let lower = argument.to_lowercase();
        if lower.contains("encodedcommand")
            || lower.contains("restart-computer")
            || lower.contains("shutdown")
            || lower.contains("diskpart")
            || lower.contains("reg add")
            || lower.contains("runas")
            || lower.contains("..\\")
            || lower.contains("../")
        {
            return Err(CommandRunnerError::ArgumentBlocked(argument.clone()));
        }
    }
    Ok(())
}

fn blocked_patterns(request: &ControlledCommandRequest) -> Result<Vec<String>, CommandRunnerError> {
    let mut blocked = Vec::new();
    let executable = executable_name(&request.executable);
    let joined = request
        .arguments
        .iter()
        .map(|argument| argument.to_lowercase())
        .collect::<Vec<_>>()
        .join(" ");

    for argument in &request.arguments {
        let lower = argument.to_lowercase();
        for pattern in [
            "encodedcommand",
            "-encodedcommand",
            "-enc",
            "restart-computer",
            "shutdown",
            "diskpart",
            "format ",
            "reg add",
            "regedit",
            "runas",
            "schtasks",
            "new-service",
            "sc.exe",
            "start-process",
            "verb runas",
            "../",
            "..\\",
            "\\\\?\\",
            "\\\\.\\",
        ] {
            if lower.contains(pattern) {
                blocked.push(pattern.to_string());
            }
        }
    }
    if executable == "git" {
        for pattern in [
            "reset --hard",
            "clean -f",
            "clean -fd",
            "clean -xdf",
            "push --force",
            "push -f",
            "branch -d",
            "branch -d",
            "checkout -f",
            "checkout --",
            "restore .",
            "restore --source",
            "credential",
            "config credential",
            "remote set-url",
        ] {
            if joined.contains(pattern) {
                blocked.push(pattern.to_string());
            }
        }
    }
    if executable == "docker" || executable == "docker-compose" {
        for pattern in [
            "--privileged",
            "--pid=host",
            "--net=host",
            "-v /:/",
            "-v c:\\",
        ] {
            if joined.contains(pattern) {
                blocked.push(pattern.to_string());
            }
        }
    }
    for pattern in [
        "migrate:fresh",
        "migrate:reset",
        "db:wipe",
        "schema:drop",
        "audit fix --force",
        "install -g",
        "curl ",
        "wget ",
        "invoke-webrequest",
        "iex",
    ] {
        if joined.contains(pattern) {
            blocked.push(pattern.to_string());
        }
    }
    blocked.sort();
    blocked.dedup();
    Ok(blocked)
}

fn validate_environment(
    environment: Option<&HashMap<String, String>>,
) -> Result<(), CommandRunnerError> {
    if let Some(environment) = environment {
        if environment.len() > 50 {
            return Err(CommandRunnerError::TooManyEnvironmentVariables);
        }
        for key in environment.keys() {
            if key.contains('=') || key.contains('\0') {
                return Err(CommandRunnerError::ArgumentBlocked(key.clone()));
            }
        }
    }
    Ok(())
}

fn resolve_executable_path(executable: &str) -> Result<PathBuf, CommandRunnerError> {
    let candidate = PathBuf::from(executable);
    if candidate.is_absolute() {
        let name = executable_name(executable);
        if blocked_name(&name) {
            return Err(CommandRunnerError::ExecutableBlocked(name));
        }
        if !allowed_name(&name) {
            return Err(CommandRunnerError::ExecutableNotAllowed(name));
        }
        if candidate.exists() && candidate.is_file() {
            return Ok(candidate);
        }
        return Err(CommandRunnerError::ExecutableNotFound(
            executable.to_string(),
        ));
    }

    let name = executable_name(executable);
    if blocked_name(&name) {
        return Err(CommandRunnerError::ExecutableBlocked(name));
    }
    if !allowed_name(&name) {
        return Err(CommandRunnerError::ExecutableNotAllowed(name));
    }

    for path in candidate_executable_paths(&name) {
        if path.exists() && path.is_file() {
            return Ok(path);
        }
    }
    Err(CommandRunnerError::ExecutableNotFound(
        executable.to_string(),
    ))
}

fn candidate_executable_paths(name: &str) -> Vec<PathBuf> {
    let mut candidates = Vec::new();
    let names = executable_file_names(name);
    if let Some(path_env) = std::env::var_os("PATH") {
        for dir in std::env::split_paths(&path_env) {
            for file_name in &names {
                candidates.push(dir.join(file_name));
            }
        }
    }
    for dir in known_install_paths() {
        for file_name in &names {
            candidates.push(dir.join(file_name));
        }
    }
    candidates
}

fn executable_file_names(name: &str) -> Vec<OsString> {
    if cfg!(windows) {
        let preferred: Vec<String> = match name {
            "npm" => vec!["npm.cmd", "npm.exe", "npm"]
                .into_iter()
                .map(String::from)
                .collect(),
            "npx" => vec!["npx.cmd", "npx.exe", "npx"]
                .into_iter()
                .map(String::from)
                .collect(),
            "composer" => vec!["composer.bat", "composer.cmd", "composer.exe", "composer"]
                .into_iter()
                .map(String::from)
                .collect(),
            "flutter" => vec!["flutter.bat", "flutter.cmd", "flutter.exe", "flutter"]
                .into_iter()
                .map(String::from)
                .collect(),
            "dart" => vec!["dart.exe", "dart.bat", "dart"]
                .into_iter()
                .map(String::from)
                .collect(),
            "code" => vec!["code.cmd", "code.exe", "code"]
                .into_iter()
                .map(String::from)
                .collect(),
            "docker-compose" => vec!["docker-compose.exe", "docker-compose"]
                .into_iter()
                .map(String::from)
                .collect(),
            _ => vec![format!("{name}.exe"), name.to_string()],
        };
        preferred.into_iter().map(OsString::from).collect()
    } else {
        vec![OsString::from(name)]
    }
}

fn known_install_paths() -> Vec<PathBuf> {
    let mut paths = Vec::new();
    if cfg!(windows) {
        if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
            paths.push(PathBuf::from(&local_app_data).join("Programs\\Microsoft VS Code\\bin"));
            paths.push(PathBuf::from(&local_app_data).join("Programs\\nodejs"));
        }
        if let Ok(program_files) = std::env::var("ProgramFiles") {
            paths.push(PathBuf::from(&program_files).join("Microsoft VS Code\\bin"));
            paths.push(PathBuf::from(&program_files).join("nodejs"));
            paths.push(PathBuf::from(&program_files).join("Git\\cmd"));
            paths.push(PathBuf::from(&program_files).join("Docker\\Docker\\resources\\bin"));
        }
        if let Ok(program_files_x86) = std::env::var("ProgramFiles(x86)") {
            paths.push(PathBuf::from(&program_files_x86).join("Microsoft VS Code\\bin"));
        }
    }
    paths
}

fn validate_working_directory(path: &str) -> Result<PathBuf, CommandRunnerError> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err(CommandRunnerError::InvalidWorkingDirectory);
    }
    let candidate = PathBuf::from(trimmed);
    if candidate.components().any(|component| {
        matches!(
            component,
            Component::ParentDir | Component::Prefix(_) if !candidate.is_absolute()
        )
    }) {
        return Err(CommandRunnerError::InvalidWorkingDirectory);
    }
    if !candidate.exists() || !candidate.is_dir() {
        return Err(CommandRunnerError::InvalidWorkingDirectory);
    }
    Ok(candidate)
}

fn write_command_logs(
    working_directory: &Path,
    request: &ControlledCommandRequest,
    result: &ControlledCommandResult,
) -> Result<PathBuf, CommandRunnerError> {
    let log_root = nearest_project_log_root(working_directory);
    fs::create_dir_all(&log_root).map_err(|error| map_io_error(error, &log_root))?;
    let stem = format!(
        "{}_{}",
        timestamp(),
        sanitize_file_name(&request.executable)
    );
    let json_path = log_root.join(format!("{stem}.json"));
    let log_path = log_root.join(format!("{stem}.log"));
    let redacted_request = redacted_request(request);
    let metadata = serde_json::json!({
        "request": redacted_request,
        "result": result,
    });
    fs::write(
        &json_path,
        format!(
            "{}\n",
            serde_json::to_string_pretty(&metadata)
                .map_err(|error| CommandRunnerError::Io(error.to_string()))?
        ),
    )
    .map_err(|error| map_io_error(error, &json_path))?;
    fs::write(
        &log_path,
        format!(
            "STDOUT\n{}\n\nSTDERR\n{}\n",
            result.stdout.join("\n"),
            result.stderr.join("\n")
        ),
    )
    .map_err(|error| map_io_error(error, &log_path))?;
    Ok(json_path)
}

fn nearest_project_log_root(working_directory: &Path) -> PathBuf {
    let mut current = Some(working_directory);
    while let Some(path) = current {
        if path.join(".skp").is_dir() {
            return path.join(".skp").join("logs").join("commands");
        }
        current = path.parent();
    }
    working_directory.join(".skp").join("logs").join("commands")
}

fn redacted_request(request: &ControlledCommandRequest) -> Value {
    let env = request
        .environment
        .as_ref()
        .map(|items| {
            items
                .iter()
                .map(|(key, value)| {
                    (
                        key.clone(),
                        if is_sensitive(key) {
                            "[REDACTED]".to_string()
                        } else {
                            value.clone()
                        },
                    )
                })
                .collect::<HashMap<_, _>>()
        })
        .unwrap_or_default();
    serde_json::json!({
        "id": request.id,
        "category": request.category,
        "executable": request.executable,
        "arguments": request.arguments.iter().map(|argument| {
            if is_sensitive(argument) { "[REDACTED]".to_string() } else { argument.clone() }
        }).collect::<Vec<_>>(),
        "workingDirectory": request.working_directory,
        "environment": env,
        "timeoutSeconds": request.timeout_seconds,
        "riskLevel": request.risk_level,
        "requiresApproval": request.requires_approval,
        "relatedProjectId": request.related_project_id,
        "relatedTaskId": request.related_task_id,
        "relatedChatId": request.related_chat_id,
    })
}

fn redact_sensitive_text(text: &str) -> String {
    let mut redacted = Vec::new();
    for part in text.split_whitespace() {
        let lower = part.to_ascii_lowercase();
        let should_redact = is_sensitive(&lower)
            || lower.starts_with("bearer ")
            || lower.contains("sk-")
            || lower.contains("ghp_")
            || lower.contains("xoxb-")
            || lower.contains("-----begin")
            || lower.contains("private_key")
            || lower.contains("client_secret");
        redacted.push(if should_redact {
            "[REDACTED_SECRET]"
        } else {
            part
        });
    }
    redacted.join(" ")
}

fn package_scripts(project_path: &Path) -> HashSet<String> {
    fs::read_to_string(project_path.join("package.json"))
        .ok()
        .and_then(|content| serde_json::from_str::<Value>(&content).ok())
        .and_then(|value| value.get("scripts").and_then(Value::as_object).cloned())
        .map(|scripts| scripts.keys().cloned().collect())
        .unwrap_or_default()
}

fn detect_js_package_manager(project_path: &Path) -> String {
    if let Ok(content) = fs::read_to_string(project_path.join("package.json")) {
        if let Ok(value) = serde_json::from_str::<Value>(&content) {
            if let Some(package_manager) = value.get("packageManager").and_then(Value::as_str) {
                return package_manager
                    .split('@')
                    .next()
                    .unwrap_or("npm")
                    .to_string();
            }
        }
    }
    if project_path.join("pnpm-lock.yaml").exists() {
        "pnpm".to_string()
    } else if project_path.join("yarn.lock").exists() {
        "yarn".to_string()
    } else {
        "npm".to_string()
    }
}

fn detect_version(executable_path: &Path) -> Result<String, CommandRunnerError> {
    let output = Command::new(executable_path)
        .arg("--version")
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .map_err(|error| CommandRunnerError::SpawnFailed(error.to_string()))?;
    let text = if output.status.success() {
        String::from_utf8_lossy(&output.stdout).to_string()
    } else {
        String::from_utf8_lossy(&output.stderr).to_string()
    };
    Ok(text.lines().next().unwrap_or("").trim().to_string())
}

fn executable_name(executable: &str) -> String {
    Path::new(executable)
        .file_stem()
        .and_then(|name| name.to_str())
        .unwrap_or(executable)
        .to_ascii_lowercase()
}

fn blocked_name(name: &str) -> bool {
    BLOCKED_EXECUTABLES
        .iter()
        .any(|blocked| executable_name(blocked) == name)
}

fn allowed_name(name: &str) -> bool {
    ALLOWED_EXECUTABLES
        .iter()
        .any(|allowed| executable_name(allowed) == name)
}

fn is_sensitive(value: &str) -> bool {
    let lower = value.to_ascii_lowercase();
    SENSITIVE_KEYS.iter().any(|item| lower.contains(item))
}

fn sanitize_file_name(value: &str) -> String {
    value
        .chars()
        .map(|character| {
            if character.is_ascii_alphanumeric() || character == '-' {
                character
            } else {
                '-'
            }
        })
        .collect()
}

fn cancelled_commands() -> &'static Mutex<HashSet<String>> {
    CANCELLED_COMMANDS.get_or_init(|| Mutex::new(HashSet::new()))
}

fn is_cancelled(id: &str) -> bool {
    cancelled_commands()
        .lock()
        .map(|items| items.contains(id))
        .unwrap_or(false)
}

fn clear_cancelled(id: &str) {
    if let Ok(mut items) = cancelled_commands().lock() {
        items.remove(id);
    }
}

fn map_io_error(error: io::Error, path: &Path) -> CommandRunnerError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => {
            CommandRunnerError::Io(format!("Permission denied: {path_text}"))
        }
        ErrorKind::NotFound => CommandRunnerError::Io(format!("Folder unavailable: {path_text}")),
        _ => CommandRunnerError::Io(format!("{path_text}: {error}")),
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
    fn blocks_disallowed_executable() {
        let request = command_request(
            CommandCategory::Validation,
            "powershell",
            &["-EncodedCommand", "abc"],
            &std::env::temp_dir(),
            5,
            CommandRiskLevel::High,
        );
        let policy = check_command_policy(request).expect("policy");
        assert!(!policy.allowed);
    }

    #[test]
    fn blocks_destructive_git_commands() {
        let request = command_request(
            CommandCategory::Git,
            "git",
            &["reset", "--hard"],
            &std::env::temp_dir(),
            5,
            CommandRiskLevel::High,
        );
        let policy = check_command_policy(request).expect("policy");
        assert!(!policy.allowed);
        assert!(policy
            .blocked_patterns
            .contains(&"reset --hard".to_string()));
    }

    #[test]
    fn blocks_framework_destructive_database_commands() {
        let request = command_request(
            CommandCategory::Repair,
            "php",
            &["artisan", "migrate:fresh", "--force"],
            &std::env::temp_dir(),
            5,
            CommandRiskLevel::High,
        );
        let policy = check_command_policy(request).expect("policy");
        assert!(!policy.allowed);
        assert!(policy
            .blocked_patterns
            .contains(&"migrate:fresh".to_string()));
    }

    #[test]
    fn redacts_sensitive_command_output() {
        let lines = redact_lines(vec![
            "API_KEY=real-secret".to_string(),
            "normal output".to_string(),
        ]);
        assert_eq!(lines[0], "[REDACTED_SECRET]");
        assert_eq!(lines[1], "normal output");
    }

    #[test]
    fn detects_missing_node_dependencies() {
        let path = temp_project("deps");
        fs::create_dir_all(&path).expect("dir");
        fs::write(
            path.join("package.json"),
            r#"{"scripts":{"build":"vite build"}}"#,
        )
        .expect("package");
        let state = dependency_state(CommandProjectInput {
            project_path: path.to_string_lossy().to_string(),
        })
        .expect("state");
        assert_eq!(state.package_manager, "npm");
        assert!(state
            .missing_dependencies
            .contains(&"node_modules".to_string()));
        let _ = fs::remove_dir_all(path);
    }

    #[test]
    fn executes_allowed_version_command_when_available() {
        if resolve_executable_path("node").is_err() {
            return;
        }

        let result = execute_controlled_command(command_request(
            CommandCategory::Validation,
            "node",
            &["--version"],
            &std::env::temp_dir(),
            10,
            CommandRiskLevel::Low,
        ))
        .expect("node version command");

        assert_eq!(result.status, CommandStatus::Success);
        assert!(result.stdout.join("\n").contains('v'));
        assert!(result.log_path.is_some());
    }

    fn temp_project(label: &str) -> PathBuf {
        let mut path = std::env::temp_dir();
        path.push(format!("skp-command-runner-{label}-{}", timestamp()));
        path
    }
}
