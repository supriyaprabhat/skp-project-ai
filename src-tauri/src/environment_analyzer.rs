use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::BTreeSet,
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

use crate::documentation_service::update_environment_documentation;

const IGNORED_DIRECTORIES: &[&str] = &["node_modules", "vendor", ".git", "dist", "build", ".skp"];
const DEFAULT_MAX_SCAN_DEPTH: usize = 8;
const DEFAULT_MAX_FILES_TO_SCAN: usize = 20_000;
const MAX_ANALYZED_FILE_BYTES: u64 = 1_000_000;
const ANALYZED_FILES: &[&str] = &[
    "package.json",
    "composer.json",
    "pubspec.yaml",
    "vite.config.js",
    "vite.config.ts",
    "tailwind.config.js",
    "tailwind.config.ts",
    "tsconfig.json",
    "Dockerfile",
    "docker-compose.yml",
    "README.md",
    ".env.example",
    ".gitignore",
];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvironmentReport {
    pub project_name: String,
    pub project_path: String,
    pub project_type: String,
    pub frameworks: Vec<String>,
    pub languages: Vec<String>,
    pub package_managers: Vec<String>,
    pub important_config_files: Vec<String>,
    pub dev_command: Option<String>,
    pub build_command: Option<String>,
    pub test_command: Option<String>,
    pub database_indicators: Vec<String>,
    pub environment_files: Vec<String>,
    pub has_readme: bool,
    pub has_git_repository: bool,
    pub has_docker_files: bool,
    pub missing_recommended_files: Vec<String>,
    pub warnings: Vec<String>,
    pub last_scanned_at: String,
    pub file_count: usize,
    pub scan_duration_ms: u128,
    pub scan_truncated: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EnvironmentScanInput {
    pub project_path: String,
    pub max_scan_depth: Option<usize>,
    pub max_files_to_scan: Option<usize>,
}

#[derive(Debug)]
pub enum EnvironmentAnalyzerError {
    InvalidProjectPath,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for EnvironmentAnalyzerError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::FolderUnavailable(path) => {
                write!(formatter, "Project folder unavailable: {path}")
            }
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for EnvironmentAnalyzerError {}

pub fn analyze_project_environment(
    project_path: String,
) -> Result<EnvironmentReport, EnvironmentAnalyzerError> {
    analyze_project_environment_with_limits(EnvironmentScanInput {
        project_path,
        max_scan_depth: Some(DEFAULT_MAX_SCAN_DEPTH),
        max_files_to_scan: Some(DEFAULT_MAX_FILES_TO_SCAN),
    })
}

pub fn analyze_project_environment_with_limits(
    input: EnvironmentScanInput,
) -> Result<EnvironmentReport, EnvironmentAnalyzerError> {
    let max_scan_depth = input
        .max_scan_depth
        .filter(|value| *value > 0)
        .unwrap_or(DEFAULT_MAX_SCAN_DEPTH);
    let max_files_to_scan = input
        .max_files_to_scan
        .filter(|value| *value > 0)
        .unwrap_or(DEFAULT_MAX_FILES_TO_SCAN);
    let project_path = validate_project_path(&input.project_path)?;
    let result = analyze_project(&project_path, max_scan_depth, max_files_to_scan);

    match result {
        Ok(report) => {
            write_environment_report(&project_path, &report)?;
            write_project_summary(&project_path, &report)?;
            update_environment_documentation(&project_path)
                .map_err(|error| EnvironmentAnalyzerError::Io(error.to_string()))?;
            append_timeline_event(
                &project_path,
                "success",
                &format!("Detected {}", report.project_type),
            )?;
            Ok(report)
        }
        Err(error) => {
            let _ = append_timeline_event(&project_path, "failed", &error.to_string());
            Err(error)
        }
    }
}

fn analyze_project(
    project_path: &Path,
    max_scan_depth: usize,
    max_files_to_scan: usize,
) -> Result<EnvironmentReport, EnvironmentAnalyzerError> {
    let started_at = SystemTime::now();
    let scan = collect_project_files(project_path, max_scan_depth, max_files_to_scan)?;
    let files = scan.files;
    let mut frameworks = BTreeSet::new();
    let mut languages = BTreeSet::new();
    let mut package_managers = BTreeSet::new();
    let mut database_indicators = BTreeSet::new();
    let mut environment_files = BTreeSet::new();
    let mut important_config_files = BTreeSet::new();
    let mut warnings = Vec::new();
    let mut dev_command = None;
    let mut build_command = None;
    let mut test_command = None;
    let package_json = read_optional(project_path, "package.json");
    let composer_json = read_optional(project_path, "composer.json");
    let pubspec_yaml = read_optional(project_path, "pubspec.yaml");

    for file in &files {
        if ANALYZED_FILES.contains(&file.as_str()) {
            important_config_files.insert(file.clone());
        }

        if file.ends_with(".ts") || file.ends_with(".tsx") || file == "tsconfig.json" {
            languages.insert("TypeScript".to_string());
        }
        if file.ends_with(".js") || file.ends_with(".jsx") {
            languages.insert("JavaScript".to_string());
        }
        if file.ends_with(".php") || file == "composer.json" {
            languages.insert("PHP".to_string());
        }
        if file.ends_with(".dart") || file == "pubspec.yaml" {
            languages.insert("Dart".to_string());
        }
        if file.ends_with(".html") {
            languages.insert("HTML".to_string());
        }
        if file.ends_with(".css") {
            languages.insert("CSS".to_string());
        }
        if file == ".env" || file == ".env.example" || file.starts_with(".env.") {
            environment_files.insert(file.clone());
        }
    }

    if let Some(content) = &package_json {
        package_managers.insert(detect_node_package_manager(project_path));
        languages.insert("JavaScript".to_string());
        detect_package_json(
            content,
            &mut frameworks,
            &mut database_indicators,
            &mut dev_command,
            &mut build_command,
            &mut test_command,
            &mut warnings,
        );
    }

    if let Some(content) = &composer_json {
        package_managers.insert("Composer".to_string());
        languages.insert("PHP".to_string());
        if content.contains("laravel/framework") {
            frameworks.insert("Laravel".to_string());
        }
        if content.contains("mysql") {
            database_indicators.insert("MySQL".to_string());
        }
    }

    if let Some(content) = &pubspec_yaml {
        package_managers.insert("Pub".to_string());
        languages.insert("Dart".to_string());
        if content.contains("flutter:") || content.contains("sdk: flutter") {
            frameworks.insert("Flutter".to_string());
        }
    }

    if files
        .iter()
        .any(|file| file == "vite.config.js" || file == "vite.config.ts")
    {
        frameworks.insert("Vite".to_string());
    }
    if files
        .iter()
        .any(|file| file == "tailwind.config.js" || file == "tailwind.config.ts")
    {
        frameworks.insert("Tailwind CSS".to_string());
    }
    if files.iter().any(|file| file.ends_with(".html"))
        && files
            .iter()
            .any(|file| file.ends_with(".css") || file.ends_with(".js"))
    {
        frameworks.insert("HTML/CSS/JS".to_string());
    }

    let has_readme = project_path.join("README.md").is_file();
    let has_git_repository = project_path.join(".git").is_dir();
    let has_docker_files = project_path.join("Dockerfile").is_file()
        || project_path.join("docker-compose.yml").is_file();
    let missing_recommended_files =
        missing_recommended_files(has_readme, project_path.join(".gitignore").is_file());

    if !has_readme {
        warnings.push("README.md is missing.".to_string());
    }
    if !project_path.join(".env.example").is_file() {
        warnings.push(".env.example is missing.".to_string());
    }
    if package_json.is_none() && composer_json.is_none() && pubspec_yaml.is_none() {
        warnings.push("No common dependency manifest found.".to_string());
    }
    if scan.truncated {
        warnings.push(format!(
            "Scan stopped after {} files or depth {}. Increase Performance Settings for a deeper scan.",
            max_files_to_scan, max_scan_depth
        ));
    }

    let frameworks = sorted(frameworks);
    let project_type =
        detect_project_type(&frameworks, &package_json, &composer_json, &pubspec_yaml);

    Ok(EnvironmentReport {
        project_name: project_path
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or("Untitled Project")
            .to_string(),
        project_path: project_path.to_string_lossy().to_string(),
        project_type,
        frameworks,
        languages: sorted(languages),
        package_managers: sorted(package_managers),
        important_config_files: sorted(important_config_files),
        dev_command,
        build_command,
        test_command,
        database_indicators: sorted(database_indicators),
        environment_files: sorted(environment_files),
        has_readme,
        has_git_repository,
        has_docker_files,
        missing_recommended_files,
        warnings,
        last_scanned_at: timestamp(),
        file_count: files.len(),
        scan_duration_ms: started_at
            .elapsed()
            .map(|duration| duration.as_millis())
            .unwrap_or(0),
        scan_truncated: scan.truncated,
    })
}

fn detect_package_json(
    content: &str,
    frameworks: &mut BTreeSet<String>,
    database_indicators: &mut BTreeSet<String>,
    dev_command: &mut Option<String>,
    build_command: &mut Option<String>,
    test_command: &mut Option<String>,
    warnings: &mut Vec<String>,
) {
    let Ok(value) = serde_json::from_str::<Value>(content) else {
        warnings.push("package.json could not be parsed.".to_string());
        return;
    };
    let text = content.to_lowercase();

    if text.contains("\"react\"") {
        frameworks.insert("React".to_string());
    }
    if text.contains("\"vite\"") {
        frameworks.insert("Vite".to_string());
    }
    if text.contains("tailwindcss") {
        frameworks.insert("Tailwind CSS".to_string());
    }
    for db in ["mysql", "postgres", "sqlite", "mongodb", "prisma"] {
        if text.contains(db) {
            database_indicators.insert(db.to_string());
        }
    }

    if let Some(scripts) = value.get("scripts").and_then(Value::as_object) {
        *dev_command = scripts
            .get("dev")
            .and_then(Value::as_str)
            .map(|_| "npm run dev".to_string());
        *build_command = scripts
            .get("build")
            .and_then(Value::as_str)
            .map(|_| "npm run build".to_string());
        *test_command = scripts
            .get("test")
            .and_then(Value::as_str)
            .map(|_| "npm test".to_string());
    }
}

fn detect_project_type(
    frameworks: &[String],
    package_json: &Option<String>,
    composer_json: &Option<String>,
    pubspec_yaml: &Option<String>,
) -> String {
    if frameworks.iter().any(|item| item == "Laravel") {
        "Laravel".to_string()
    } else if frameworks.iter().any(|item| item == "Flutter") || pubspec_yaml.is_some() {
        "Flutter".to_string()
    } else if frameworks.iter().any(|item| item == "React") {
        "React".to_string()
    } else if frameworks.iter().any(|item| item == "Vite") {
        "Vite".to_string()
    } else if package_json.is_some() {
        "Node.js".to_string()
    } else if composer_json.is_some() {
        "PHP/Composer".to_string()
    } else if frameworks.iter().any(|item| item == "HTML/CSS/JS") {
        "HTML/CSS/JS".to_string()
    } else {
        "Unknown".to_string()
    }
}

struct ScanCollection {
    files: Vec<String>,
    truncated: bool,
}

fn collect_project_files(
    project_path: &Path,
    max_depth: usize,
    max_files: usize,
) -> Result<ScanCollection, EnvironmentAnalyzerError> {
    let mut scan = ScanCollection {
        files: Vec::new(),
        truncated: false,
    };
    collect_files_recursive(
        project_path,
        project_path,
        &mut scan,
        0,
        max_depth,
        max_files,
    )?;
    Ok(scan)
}

fn collect_files_recursive(
    root: &Path,
    current: &Path,
    scan: &mut ScanCollection,
    depth: usize,
    max_depth: usize,
    max_files: usize,
) -> Result<(), EnvironmentAnalyzerError> {
    if scan.files.len() >= max_files {
        scan.truncated = true;
        return Ok(());
    }

    for entry in fs::read_dir(current).map_err(|error| map_io_error(error, current))? {
        if scan.files.len() >= max_files {
            scan.truncated = true;
            break;
        }
        let entry = entry.map_err(|error| map_io_error(error, current))?;
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();

        if path.is_dir() {
            if IGNORED_DIRECTORIES
                .iter()
                .any(|ignored| name.eq_ignore_ascii_case(ignored))
            {
                continue;
            }
            if depth >= max_depth {
                scan.truncated = true;
                continue;
            }
            collect_files_recursive(root, &path, scan, depth + 1, max_depth, max_files)?;
        } else if let Ok(relative) = path.strip_prefix(root) {
            scan.files
                .push(relative.to_string_lossy().replace('\\', "/"));
        }
    }

    Ok(())
}

fn write_environment_report(
    project_path: &Path,
    report: &EnvironmentReport,
) -> Result<(), EnvironmentAnalyzerError> {
    let report_path = project_path
        .join(".skp")
        .join("reports")
        .join("environment-report.md");
    write_file(&report_path, &render_environment_report(report))
}

fn write_project_summary(
    project_path: &Path,
    report: &EnvironmentReport,
) -> Result<(), EnvironmentAnalyzerError> {
    let summary_path = project_path.join(".skp").join("project-summary.md");
    write_file(&summary_path, &render_project_summary(report))
}

fn append_timeline_event(
    project_path: &Path,
    status: &str,
    summary: &str,
) -> Result<(), EnvironmentAnalyzerError> {
    let timeline_path = project_path.join(".skp").join("timeline.json");
    let mut events = fs::read_to_string(&timeline_path)
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<Value>>(&content).ok())
        .unwrap_or_default();
    events.push(json!({
        "type": "environment_scan",
        "status": status,
        "timestamp": timestamp(),
        "summary": summary,
    }));
    write_file(&timeline_path, &format!("{}\n", Value::Array(events)))
}

fn render_environment_report(report: &EnvironmentReport) -> String {
    format!(
        "# Environment Report\n\n\
Project: {}\n\n\
Path: `{}`\n\n\
Last scanned: {}\n\n\
## Summary\n\n\
- Project type: {}\n\
- Frameworks: {}\n\
- Languages: {}\n\
- Package managers: {}\n\n\
## Commands\n\n\
- Dev: {}\n\
- Build: {}\n\
- Test: {}\n\n\
## Indicators\n\n\
- Config files: {}\n\
- Database indicators: {}\n\
- Environment files: {}\n\
- README: {}\n\
- Git repository: {}\n\
- Docker files: {}\n\n\
## Performance\n\n\
- Files scanned: {}\n\
- Scan duration: {} ms\n\
- Scan truncated: {}\n\n\
## Missing Recommended Files\n\n{}\n\n\
## Risks / Warnings\n\n{}\n",
        report.project_name,
        report.project_path,
        report.last_scanned_at,
        report.project_type,
        list_or_none(&report.frameworks),
        list_or_none(&report.languages),
        list_or_none(&report.package_managers),
        report.dev_command.as_deref().unwrap_or("Not detected"),
        report.build_command.as_deref().unwrap_or("Not detected"),
        report.test_command.as_deref().unwrap_or("Not detected"),
        list_or_none(&report.important_config_files),
        list_or_none(&report.database_indicators),
        list_or_none(&report.environment_files),
        yes_no(report.has_readme),
        yes_no(report.has_git_repository),
        yes_no(report.has_docker_files),
        report.file_count,
        report.scan_duration_ms,
        yes_no(report.scan_truncated),
        bullet_list(&report.missing_recommended_files),
        bullet_list(&report.warnings),
    )
}

fn render_project_summary(report: &EnvironmentReport) -> String {
    format!(
        "# {}\n\n\
Project type: {}\n\n\
Frameworks: {}\n\n\
Languages: {}\n\n\
Last environment scan: {}\n\n\
See `.skp/reports/environment-report.md` for details.\n",
        report.project_name,
        report.project_type,
        list_or_none(&report.frameworks),
        list_or_none(&report.languages),
        report.last_scanned_at,
    )
}

fn detect_node_package_manager(project_path: &Path) -> String {
    if project_path.join("pnpm-lock.yaml").is_file() {
        "pnpm".to_string()
    } else if project_path.join("yarn.lock").is_file() {
        "Yarn".to_string()
    } else {
        "npm".to_string()
    }
}

fn read_optional(project_path: &Path, relative: &str) -> Option<String> {
    let path = project_path.join(relative);
    if fs::metadata(&path).ok()?.len() > MAX_ANALYZED_FILE_BYTES {
        return None;
    }
    fs::read_to_string(path).ok()
}

fn missing_recommended_files(has_readme: bool, has_gitignore: bool) -> Vec<String> {
    let mut missing = Vec::new();
    if !has_readme {
        missing.push("README.md".to_string());
    }
    if !has_gitignore {
        missing.push(".gitignore".to_string());
    }
    missing
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, EnvironmentAnalyzerError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(EnvironmentAnalyzerError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(EnvironmentAnalyzerError::FolderUnavailable(
            trimmed.to_string(),
        ));
    }
    Ok(path)
}

fn sorted(values: BTreeSet<String>) -> Vec<String> {
    values.into_iter().collect()
}

fn list_or_none(values: &[String]) -> String {
    if values.is_empty() {
        "None detected".to_string()
    } else {
        values.join(", ")
    }
}

fn bullet_list(values: &[String]) -> String {
    if values.is_empty() {
        "- None".to_string()
    } else {
        values
            .iter()
            .map(|value| format!("- {value}"))
            .collect::<Vec<_>>()
            .join("\n")
    }
}

fn yes_no(value: bool) -> &'static str {
    if value {
        "Yes"
    } else {
        "No"
    }
}

fn write_file(path: &Path, content: &str) -> Result<(), EnvironmentAnalyzerError> {
    fs::write(path, content).map_err(|error| map_io_error(error, path))
}

fn map_io_error(error: io::Error, path: &Path) -> EnvironmentAnalyzerError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => EnvironmentAnalyzerError::PermissionDenied(path_text),
        ErrorKind::NotFound => EnvironmentAnalyzerError::FolderUnavailable(path_text),
        _ => EnvironmentAnalyzerError::Io(format!("{path_text}: {error}")),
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
    fn analyzes_blank_folder() {
        let project_path = temp_project("blank");
        fs::create_dir_all(&project_path).expect("create blank project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let report = analyze_project_environment(project_path.to_string_lossy().to_string())
            .expect("analyze blank project");

        assert_eq!(report.project_type, "Unknown");
        assert!(project_path
            .join(".skp/reports/environment-report.md")
            .is_file());
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn analyzes_react_vite_project() {
        let project_path = temp_project("react");
        fs::create_dir_all(&project_path).expect("create project");
        fs::write(
            project_path.join("package.json"),
            r#"{"scripts":{"dev":"vite","build":"vite build","test":"vitest"},"dependencies":{"@vitejs/plugin-react":"latest","react":"latest","vite":"latest","tailwindcss":"latest"}}"#,
        )
        .expect("write package json");
        fs::write(project_path.join("vite.config.ts"), "").expect("write vite config");
        fs::write(project_path.join("tailwind.config.ts"), "").expect("write tailwind config");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let report = analyze_project_environment(project_path.to_string_lossy().to_string())
            .expect("analyze react project");

        assert_eq!(report.project_type, "React");
        assert!(report.frameworks.contains(&"React".to_string()));
        assert!(report.frameworks.contains(&"Vite".to_string()));
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn analyzes_laravel_project() {
        let project_path = temp_project("laravel");
        fs::create_dir_all(&project_path).expect("create project");
        fs::write(
            project_path.join("composer.json"),
            r#"{"require":{"laravel/framework":"^12.0","ext-pdo":"*"}}"#,
        )
        .expect("write composer json");
        fs::write(project_path.join(".env.example"), "DB_CONNECTION=mysql\n")
            .expect("write env example");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let report = analyze_project_environment(project_path.to_string_lossy().to_string())
            .expect("analyze laravel project");

        assert_eq!(report.project_type, "Laravel");
        assert!(report.frameworks.contains(&"Laravel".to_string()));
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn optimized_scan_warns_when_file_limit_is_reached() {
        let project_path = temp_project("large-limit");
        fs::create_dir_all(project_path.join("src")).expect("create src");
        for index in 0..40 {
            fs::write(
                project_path.join("src").join(format!("file-{index}.ts")),
                "",
            )
            .expect("write source file");
        }
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let report = analyze_project_environment_with_limits(EnvironmentScanInput {
            project_path: project_path.to_string_lossy().to_string(),
            max_scan_depth: Some(4),
            max_files_to_scan: Some(10),
        })
        .expect("analyze large project with limit");

        assert!(report.scan_truncated);
        assert_eq!(report.file_count, 10);
        assert!(report
            .warnings
            .iter()
            .any(|warning| warning.contains("Scan stopped")));
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    fn temp_project(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-env-{label}-{}", timestamp()))
    }
}
