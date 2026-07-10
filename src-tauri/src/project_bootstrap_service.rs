use crate::{
    command_runner_service::{
        execute_controlled_command, rescan_toolchains, CommandCategory, CommandRiskLevel,
        ControlledCommandRequest,
    },
    environment_analyzer::analyze_project_environment,
    timeline_logger::{record_timeline_event, TimelineEventInput},
    workspace_service::initialize_project_folder,
};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum BootstrapProjectType {
    Laravel,
    Node,
    ReactVite,
    Flutter,
    Html,
    Tailwind,
    LaravelSaas,
    ReactDashboard,
    Crm,
    Portfolio,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapRegistryEntry {
    pub id: BootstrapProjectType,
    pub label: String,
    pub required_tools: Vec<String>,
    pub recommended_tools: Vec<String>,
    pub bootstrap_strategy: String,
    pub expected_files: Vec<String>,
    pub bootstrap_command: Vec<String>,
    pub dependency_command: Vec<String>,
    pub dev_command: Option<String>,
    pub build_command: Option<String>,
    pub test_command: Option<String>,
    pub default_ignored_folders: Vec<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapInput {
    pub project_path: String,
    pub project_type: BootstrapProjectType,
    pub project_name: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapRunInput {
    pub project_path: String,
    pub project_type: BootstrapProjectType,
    pub project_name: Option<String>,
    pub install_dependencies: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectInitializationDetection {
    pub initialized: bool,
    pub detected_project_type: Option<String>,
    pub matched_files: Vec<String>,
    pub missing_files: Vec<String>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolchainStatus {
    pub tool: String,
    pub available: bool,
    pub version: Option<String>,
    pub install_hint: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapCommandPlan {
    pub id: String,
    pub project_type: BootstrapProjectType,
    pub project_name: String,
    pub project_path: String,
    pub bootstrap_strategy: String,
    pub create_command: String,
    pub dependency_command: String,
    pub validation_files: Vec<String>,
    pub dev_command: Option<String>,
    pub build_command: Option<String>,
    pub test_command: Option<String>,
    pub warnings: Vec<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapRunResult {
    pub success: bool,
    pub plan: BootstrapCommandPlan,
    pub create_output: String,
    pub dependency_output: String,
    pub validation: ProjectInitializationDetection,
}

#[derive(Debug)]
pub enum BootstrapError {
    InvalidProjectPath,
    FolderUnavailable(String),
    PermissionDenied(String),
    ToolMissing(String),
    CommandFailed(String),
    Io(String),
}

impl fmt::Display for BootstrapError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::ToolMissing(tool) => write!(formatter, "Required tool is missing: {tool}"),
            Self::CommandFailed(message) => write!(formatter, "{message}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for BootstrapError {}

pub fn framework_bootstrap_registry() -> Vec<BootstrapRegistryEntry> {
    vec![
        entry(
            BootstrapProjectType::Laravel,
            "Laravel",
            &["php", "composer"],
            &["git", "node", "npm"],
            "composer-create-project",
            &["artisan", "composer.json", "app", "routes", "config"],
            &["composer", "create-project", "laravel/laravel", "."],
            &["composer", "install"],
            Some("php artisan serve"),
            None,
            Some("php artisan test"),
        ),
        entry(
            BootstrapProjectType::ReactVite,
            "React with Vite",
            &["node", "npm"],
            &["git"],
            "npm-create-vite",
            &["package.json", "src", "index.html"],
            &[
                "npm",
                "create",
                "vite@latest",
                ".",
                "--",
                "--template",
                "react-ts",
            ],
            &["npm", "install"],
            Some("npm run dev"),
            Some("npm run build"),
            None,
        ),
        entry(
            BootstrapProjectType::Node,
            "Node.js",
            &["node", "npm"],
            &["git"],
            "npm-init",
            &["package.json"],
            &["npm", "init", "-y"],
            &["npm", "install"],
            Some("npm start"),
            None,
            None,
        ),
        entry(
            BootstrapProjectType::Flutter,
            "Flutter",
            &["flutter"],
            &["git"],
            "flutter-create",
            &["pubspec.yaml", "lib", "android", "windows"],
            &["flutter", "create", "."],
            &["flutter", "pub", "get"],
            Some("flutter run"),
            Some("flutter build windows"),
            Some("flutter test"),
        ),
        entry(
            BootstrapProjectType::Html,
            "HTML/CSS/JavaScript",
            &["node", "npm"],
            &["git"],
            "npm-create-vite-vanilla",
            &["package.json", "src", "index.html"],
            &[
                "npm",
                "create",
                "vite@latest",
                ".",
                "--",
                "--template",
                "vanilla",
            ],
            &["npm", "install"],
            Some("npm run dev"),
            Some("npm run build"),
            None,
        ),
        entry(
            BootstrapProjectType::Tailwind,
            "Tailwind CSS Website",
            &["node", "npm"],
            &["git"],
            "npm-create-vite-tailwind",
            &["package.json", "src", "index.html"],
            &[
                "npm",
                "create",
                "vite@latest",
                ".",
                "--",
                "--template",
                "vanilla",
            ],
            &["npm", "install"],
            Some("npm run dev"),
            Some("npm run build"),
            None,
        ),
        entry(
            BootstrapProjectType::LaravelSaas,
            "Laravel SaaS Template",
            &["php", "composer"],
            &["git", "node", "npm"],
            "composer-create-project",
            &["artisan", "composer.json", "app", "routes", "config"],
            &["composer", "create-project", "laravel/laravel", "."],
            &["composer", "install"],
            Some("php artisan serve"),
            None,
            Some("php artisan test"),
        ),
        entry(
            BootstrapProjectType::ReactDashboard,
            "React Dashboard Template",
            &["node", "npm"],
            &["git"],
            "npm-create-vite",
            &["package.json", "src", "index.html"],
            &[
                "npm",
                "create",
                "vite@latest",
                ".",
                "--",
                "--template",
                "react-ts",
            ],
            &["npm", "install"],
            Some("npm run dev"),
            Some("npm run build"),
            None,
        ),
        entry(
            BootstrapProjectType::Crm,
            "CRM Template",
            &["node", "npm"],
            &["git"],
            "npm-create-vite",
            &["package.json", "src", "index.html"],
            &[
                "npm",
                "create",
                "vite@latest",
                ".",
                "--",
                "--template",
                "react-ts",
            ],
            &["npm", "install"],
            Some("npm run dev"),
            Some("npm run build"),
            None,
        ),
        entry(
            BootstrapProjectType::Portfolio,
            "Portfolio Website Template",
            &["node", "npm"],
            &["git"],
            "npm-create-vite",
            &["package.json", "src", "index.html"],
            &[
                "npm",
                "create",
                "vite@latest",
                ".",
                "--",
                "--template",
                "react-ts",
            ],
            &["npm", "install"],
            Some("npm run dev"),
            Some("npm run build"),
            None,
        ),
    ]
}

pub fn detect_project_initialization(
    project_path: String,
) -> Result<ProjectInitializationDetection, BootstrapError> {
    let path = validate_project_path(&project_path)?;
    let registry = framework_bootstrap_registry();
    let mut best: Option<ProjectInitializationDetection> = None;

    for item in registry {
        let matched_files = item
            .expected_files
            .iter()
            .filter(|file| path.join(file).exists())
            .cloned()
            .collect::<Vec<_>>();
        let missing_files = item
            .expected_files
            .iter()
            .filter(|file| !path.join(file).exists())
            .cloned()
            .collect::<Vec<_>>();
        let initialized = missing_files.is_empty();
        let detection = ProjectInitializationDetection {
            initialized,
            detected_project_type: if matched_files.is_empty() {
                None
            } else {
                Some(item.label.clone())
            },
            matched_files,
            missing_files,
            message: if initialized {
                format!("Valid {} project detected.", item.label)
            } else {
                format!("{} project is not fully initialized.", item.label)
            },
        };

        if detection.initialized {
            return Ok(detection);
        }
        if best
            .as_ref()
            .map(|current| detection.matched_files.len() > current.matched_files.len())
            .unwrap_or(true)
        {
            best = Some(detection);
        }
    }

    Ok(best.unwrap_or(ProjectInitializationDetection {
        initialized: false,
        detected_project_type: None,
        matched_files: Vec::new(),
        missing_files: Vec::new(),
        message: "No initialized framework project detected.".to_string(),
    }))
}

pub fn verify_bootstrap_tools(
    input: BootstrapInput,
) -> Result<Vec<ToolchainStatus>, BootstrapError> {
    let entry = registry_entry(&input.project_type)?;
    let mut tools = entry.required_tools;
    for tool in entry.recommended_tools {
        if !tools.contains(&tool) {
            tools.push(tool);
        }
    }

    Ok(tools
        .into_iter()
        .map(|tool| detect_tool(&tool))
        .collect::<Vec<_>>())
}

pub fn generate_bootstrap_request(
    input: BootstrapInput,
) -> Result<BootstrapCommandPlan, BootstrapError> {
    let path = validate_project_path(&input.project_path)?;
    let entry = registry_entry(&input.project_type)?;
    let project_name = input
        .project_name
        .filter(|name| !name.trim().is_empty())
        .or_else(|| {
            path.file_name()
                .and_then(|name| name.to_str())
                .map(ToString::to_string)
        })
        .unwrap_or_else(|| "skp-project".to_string());
    let mut warnings = Vec::new();
    if !folder_has_only_allowed_bootstrap_files(&path)? {
        warnings.push(
            "Target folder is not empty. Official framework generators may refuse to initialize it."
                .to_string(),
        );
    }

    let plan = BootstrapCommandPlan {
        id: format!("bootstrap-{}", timestamp()),
        project_type: input.project_type,
        project_name,
        project_path: path.to_string_lossy().to_string(),
        bootstrap_strategy: entry.bootstrap_strategy,
        create_command: shell_text(&entry.bootstrap_command),
        dependency_command: shell_text(&entry.dependency_command),
        validation_files: entry.expected_files,
        dev_command: entry.dev_command,
        build_command: entry.build_command,
        test_command: entry.test_command,
        warnings,
    };

    write_bootstrap_request(&path, &plan)?;
    let _ = record_timeline_event(TimelineEventInput {
        project_path: plan.project_path.clone(),
        event_type: "project_bootstrap_requested".to_string(),
        summary: format!("{} bootstrap request generated.", plan.create_command),
    });
    Ok(plan)
}

pub fn run_bootstrap(input: BootstrapRunInput) -> Result<BootstrapRunResult, BootstrapError> {
    let plan = generate_bootstrap_request(BootstrapInput {
        project_path: input.project_path.clone(),
        project_type: input.project_type.clone(),
        project_name: input.project_name,
    })?;
    let tools = verify_bootstrap_tools(BootstrapInput {
        project_path: input.project_path.clone(),
        project_type: input.project_type.clone(),
        project_name: None,
    })?;
    if let Some(missing) = tools
        .iter()
        .find(|status| !status.available && required_tool(&input.project_type, &status.tool))
    {
        return Err(BootstrapError::ToolMissing(missing.tool.clone()));
    }

    let path = validate_project_path(&input.project_path)?;
    let entry = registry_entry(&input.project_type)?;
    let create_output =
        run_structured_command(&path, CommandCategory::Bootstrap, &entry.bootstrap_command)?;
    let dependency_output = if input.install_dependencies {
        run_structured_command(
            &path,
            CommandCategory::DependencyInstall,
            &entry.dependency_command,
        )?
    } else {
        String::new()
    };
    let validation = detect_project_initialization(input.project_path.clone())?;
    if !validation.initialized {
        return Err(BootstrapError::CommandFailed(format!(
            "Bootstrap command finished, but validation failed: {}",
            validation.message
        )));
    }

    let _ = initialize_project_folder(input.project_path.clone(), "open".to_string());
    let _ = analyze_project_environment(input.project_path.clone());
    let _ = record_timeline_event(TimelineEventInput {
        project_path: input.project_path,
        event_type: "project_bootstrap_completed".to_string(),
        summary: plan.create_command.clone(),
    });

    Ok(BootstrapRunResult {
        success: true,
        plan,
        create_output,
        dependency_output,
        validation,
    })
}

#[allow(clippy::too_many_arguments)]
fn entry(
    id: BootstrapProjectType,
    label: &str,
    required_tools: &[&str],
    recommended_tools: &[&str],
    bootstrap_strategy: &str,
    expected_files: &[&str],
    bootstrap_command: &[&str],
    dependency_command: &[&str],
    dev_command: Option<&str>,
    build_command: Option<&str>,
    test_command: Option<&str>,
) -> BootstrapRegistryEntry {
    BootstrapRegistryEntry {
        id,
        label: label.to_string(),
        required_tools: required_tools.iter().map(|item| item.to_string()).collect(),
        recommended_tools: recommended_tools
            .iter()
            .map(|item| item.to_string())
            .collect(),
        bootstrap_strategy: bootstrap_strategy.to_string(),
        expected_files: expected_files.iter().map(|item| item.to_string()).collect(),
        bootstrap_command: bootstrap_command
            .iter()
            .map(|item| item.to_string())
            .collect(),
        dependency_command: dependency_command
            .iter()
            .map(|item| item.to_string())
            .collect(),
        dev_command: dev_command.map(ToString::to_string),
        build_command: build_command.map(ToString::to_string),
        test_command: test_command.map(ToString::to_string),
        default_ignored_folders: vec![
            "node_modules".to_string(),
            "vendor".to_string(),
            ".git".to_string(),
            "dist".to_string(),
            "build".to_string(),
            ".skp".to_string(),
        ],
    }
}

fn registry_entry(
    project_type: &BootstrapProjectType,
) -> Result<BootstrapRegistryEntry, BootstrapError> {
    framework_bootstrap_registry()
        .into_iter()
        .find(|entry| std::mem::discriminant(&entry.id) == std::mem::discriminant(project_type))
        .ok_or_else(|| BootstrapError::Io("Unknown project type.".to_string()))
}

fn required_tool(project_type: &BootstrapProjectType, tool: &str) -> bool {
    registry_entry(project_type)
        .map(|entry| entry.required_tools.contains(&tool.to_string()))
        .unwrap_or(false)
}

fn detect_tool(tool: &str) -> ToolchainStatus {
    let resolved = rescan_toolchains()
        .into_iter()
        .find(|entry| entry.executable == tool);
    match resolved {
        Some(entry) if entry.found => ToolchainStatus {
            tool: tool.to_string(),
            available: true,
            version: entry.version,
            install_hint: String::new(),
        },
        Some(entry) => ToolchainStatus {
            tool: tool.to_string(),
            available: false,
            version: entry.version,
            install_hint: install_hint(tool),
        },
        None => ToolchainStatus {
            tool: tool.to_string(),
            available: false,
            version: None,
            install_hint: install_hint(tool),
        },
    }
}

fn run_structured_command(
    project_path: &Path,
    category: CommandCategory,
    command: &[String],
) -> Result<String, BootstrapError> {
    if command.is_empty() {
        return Ok(String::new());
    }
    let result = execute_controlled_command(ControlledCommandRequest {
        id: Some(format!("bootstrap-command-{}", timestamp())),
        category,
        executable: command[0].clone(),
        arguments: command.iter().skip(1).cloned().collect(),
        working_directory: project_path.to_string_lossy().to_string(),
        environment: None,
        timeout_seconds: Some(1800),
        risk_level: CommandRiskLevel::Medium,
        requires_approval: true,
        related_project_id: None,
        related_task_id: None,
        related_chat_id: None,
    })
    .map_err(|error| BootstrapError::CommandFailed(error.to_string()))?;
    let output = format!("{}\n{}", result.stdout.join("\n"), result.stderr.join("\n"));
    if matches!(
        result.status,
        crate::command_runner_service::CommandStatus::Success
    ) {
        Ok(output)
    } else {
        Err(BootstrapError::CommandFailed(format!(
            "Bootstrap command failed: {}",
            result
                .error_message
                .unwrap_or_else(|| output.trim().to_string())
        )))
    }
}

fn write_bootstrap_request(
    project_path: &Path,
    plan: &BootstrapCommandPlan,
) -> Result<(), BootstrapError> {
    let bootstrap_dir = project_path.join(".skp").join("bootstrap");
    fs::create_dir_all(&bootstrap_dir).map_err(|error| map_io_error(error, &bootstrap_dir))?;
    let path = bootstrap_dir.join(format!("{}.json", plan.id));
    let content = serde_json::to_string_pretty(plan)
        .map_err(|error| BootstrapError::Io(error.to_string()))?;
    fs::write(&path, format!("{content}\n")).map_err(|error| map_io_error(error, &path))
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, BootstrapError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(BootstrapError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(BootstrapError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn folder_has_only_allowed_bootstrap_files(path: &Path) -> Result<bool, BootstrapError> {
    let allowed: HashMap<&str, bool> = [(".skp", true), (".gitignore", true)].into_iter().collect();
    let entries = fs::read_dir(path).map_err(|error| map_io_error(error, path))?;
    for entry in entries {
        let entry = entry.map_err(|error| map_io_error(error, path))?;
        let name = entry.file_name().to_string_lossy().to_string();
        if !allowed.contains_key(name.as_str()) {
            return Ok(false);
        }
    }
    Ok(true)
}

fn shell_text(command: &[String]) -> String {
    command
        .iter()
        .map(|part| {
            if part.contains(' ') {
                format!("\"{part}\"")
            } else {
                part.clone()
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

fn install_hint(tool: &str) -> String {
    match tool {
        "php" => "Install PHP and ensure php.exe is available in PATH.".to_string(),
        "composer" => "Install Composer and ensure composer is available in PATH.".to_string(),
        "node" => "Install Node.js LTS and reopen SKP after PATH updates.".to_string(),
        "npm" => "Install Node.js LTS, which includes npm.".to_string(),
        "flutter" => "Install Flutter SDK and ensure flutter is available in PATH.".to_string(),
        "git" => "Install Git for Windows and ensure git is available in PATH.".to_string(),
        _ => format!("Install {tool} and ensure it is available in PATH."),
    }
}

fn map_io_error(error: io::Error, path: &Path) -> BootstrapError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => BootstrapError::PermissionDenied(path_text),
        ErrorKind::NotFound => BootstrapError::FolderUnavailable(path_text),
        _ => BootstrapError::Io(format!("{path_text}: {error}")),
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
    fn detects_react_vite_project() {
        let path = unique_temp_project("react");
        fs::create_dir_all(path.join("src")).expect("src");
        fs::write(path.join("package.json"), "{}").expect("package");
        fs::write(path.join("index.html"), "").expect("index");

        let result =
            detect_project_initialization(path.to_string_lossy().to_string()).expect("detect");

        assert!(result.initialized);
        assert_eq!(
            result.detected_project_type.as_deref(),
            Some("React with Vite")
        );
        let _ = fs::remove_dir_all(path);
    }

    #[test]
    fn generates_bootstrap_plan_without_manual_files() {
        let path = unique_temp_project("plan");
        fs::create_dir_all(path.join(".skp")).expect("skp");

        let plan = generate_bootstrap_request(BootstrapInput {
            project_path: path.to_string_lossy().to_string(),
            project_type: BootstrapProjectType::ReactVite,
            project_name: Some("notes".to_string()),
        })
        .expect("plan");

        assert!(plan.create_command.contains("npm create vite@latest"));
        assert!(path.join(".skp").join("bootstrap").exists());
        let _ = fs::remove_dir_all(path);
    }

    fn unique_temp_project(label: &str) -> PathBuf {
        let mut path = std::env::temp_dir();
        path.push(format!("skp-bootstrap-test-{label}-{}", timestamp()));
        path
    }
}
