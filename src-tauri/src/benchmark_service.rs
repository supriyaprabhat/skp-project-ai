use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BenchmarkProjectInput {
    pub project_path: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BenchmarkRunInput {
    pub project_path: String,
    pub run: Value,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BenchmarkState {
    pub runs: Vec<Value>,
    pub latest_score: Option<f64>,
    pub best_score: Option<f64>,
    pub regression_status: String,
    pub release_gate_status: String,
    pub latest_report_path: Option<String>,
}

#[derive(Debug)]
pub enum BenchmarkError {
    InvalidProjectPath,
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for BenchmarkError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for BenchmarkError {}

pub fn benchmark_state(input: BenchmarkProjectInput) -> Result<BenchmarkState, BenchmarkError> {
    let project_path = validate_project_path(&input.project_path)?;
    Ok(build_state(
        &project_path,
        read_history(&history_path(&project_path)),
    ))
}

pub fn save_benchmark_run(input: BenchmarkRunInput) -> Result<BenchmarkState, BenchmarkError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut run = input.run;
    let id = run
        .get("id")
        .and_then(Value::as_str)
        .filter(|value| !value.trim().is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| format!("benchmark-{}", timestamp()));
    set_value(&mut run, "id", json!(id));
    set_value(&mut run, "completedAt", json!(timestamp()));

    let report_markdown = benchmark_report_markdown(&run);
    let reports_dir = project_path.join(".skp").join("reports").join("benchmarks");
    fs::create_dir_all(&reports_dir).map_err(|error| map_io_error(error, &reports_dir))?;
    let report_path = reports_dir.join(format!("{id}.md"));
    write_file(&report_path, &report_markdown)?;
    write_file(&project_path.join("BENCHMARK_REPORT.md"), &report_markdown)?;
    set_value(
        &mut run,
        "reportPath",
        json!(report_path.to_string_lossy().to_string()),
    );

    let mut runs = read_history(&history_path(&project_path));
    runs.push(run.clone());
    write_json_array(&history_path(&project_path), &runs)?;

    let status = run
        .get("status")
        .and_then(Value::as_str)
        .unwrap_or("completed");
    append_timeline(
        &project_path,
        if status == "failed" {
            "benchmark_failed"
        } else {
            "benchmark_completed"
        },
        run.get("benchmarkName")
            .and_then(Value::as_str)
            .unwrap_or("Benchmark run"),
    )?;
    append_timeline(&project_path, "benchmark_report_generated", &id)?;
    if run
        .get("regressionDetected")
        .and_then(Value::as_bool)
        .unwrap_or(false)
    {
        append_timeline(&project_path, "benchmark_regression_detected", &id)?;
    }
    append_timeline(&project_path, "agent_score_calculated", &id)?;
    append_timeline(&project_path, "model_score_calculated", &id)?;

    Ok(build_state(&project_path, runs))
}

fn build_state(project_path: &Path, runs: Vec<Value>) -> BenchmarkState {
    let latest = runs.last();
    let latest_score = latest.and_then(overall_score);
    let best_score = runs.iter().filter_map(overall_score).reduce(f64::max);
    let regression_status = latest
        .and_then(|run| run.get("regressionStatus"))
        .and_then(Value::as_str)
        .unwrap_or("No benchmark runs yet")
        .to_string();
    let release_gate_status = latest
        .and_then(|run| run.get("releaseGateStatus"))
        .and_then(Value::as_str)
        .unwrap_or("Not evaluated")
        .to_string();
    let latest_report_path = latest
        .and_then(|run| run.get("reportPath"))
        .and_then(Value::as_str)
        .map(str::to_string)
        .or_else(|| {
            let path = project_path.join("BENCHMARK_REPORT.md");
            path.is_file().then(|| path.to_string_lossy().to_string())
        });

    BenchmarkState {
        runs,
        latest_score,
        best_score,
        regression_status,
        release_gate_status,
        latest_report_path,
    }
}

fn benchmark_report_markdown(run: &Value) -> String {
    let scores = run.get("scores").unwrap_or(&Value::Null);
    let agent_scores = run.get("agentScores").unwrap_or(&Value::Null);
    let model_scores = run.get("modelScores").unwrap_or(&Value::Null);
    format!(
        "# Benchmark Report\n\n\
         - Benchmark: {}\n\
         - SKP version: {}\n\
         - Model used: {}\n\
         - Agents used: {}\n\
         - Status: {}\n\
         - Build status: {}\n\
         - Test status: {}\n\
         - Final score: {}\n\
         - Regression status: {}\n\
         - Release gate: {}\n\n\
         ## Score Breakdown\n\n{}\n\n\
         ## Agent Evaluation\n\n{}\n\n\
         ## Model Evaluation\n\n{}\n\n\
         ## Failures\n\n{}\n\n\
         ## Fixes Applied\n\n{}\n\n\
         ## Weak Areas\n\n{}\n",
        text(run, "benchmarkName", "Unknown"),
        text(run, "skpVersion", "Unknown"),
        text(run, "modelName", "Not selected"),
        array_text(run, "agentsUsed"),
        text(run, "status", "completed"),
        text(run, "buildStatus", "not_run"),
        text(run, "testStatus", "not_run"),
        overall_score(run)
            .map(|score| format!("{score:.1}"))
            .unwrap_or_else(|| "0".to_string()),
        text(run, "regressionStatus", "Not evaluated"),
        text(run, "releaseGateStatus", "Not evaluated"),
        markdown_table(scores),
        markdown_table(agent_scores),
        markdown_table(model_scores),
        list_markdown(run, "failures", "No failures recorded."),
        list_markdown(run, "fixes", "No fixes recorded."),
        list_markdown(run, "weakAreas", "No weak areas recorded."),
    )
}

fn markdown_table(value: &Value) -> String {
    let Some(object) = value.as_object() else {
        return "No data.".to_string();
    };
    let mut lines = vec![
        "| Metric | Value |".to_string(),
        "| --- | ---: |".to_string(),
    ];
    for (key, value) in object {
        lines.push(format!("| {} | {} |", key, printable(value)));
    }
    lines.join("\n")
}

fn list_markdown(run: &Value, key: &str, empty: &str) -> String {
    let items = run
        .get(key)
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|item| item.as_str().map(str::to_string))
        .collect::<Vec<_>>();
    if items.is_empty() {
        empty.to_string()
    } else {
        items
            .iter()
            .map(|item| format!("- {item}"))
            .collect::<Vec<_>>()
            .join("\n")
    }
}

fn printable(value: &Value) -> String {
    value
        .as_f64()
        .map(|number| format!("{number:.1}"))
        .or_else(|| value.as_i64().map(|number| number.to_string()))
        .or_else(|| value.as_str().map(str::to_string))
        .unwrap_or_else(|| value.to_string())
}

fn text(value: &Value, key: &str, fallback: &str) -> String {
    value
        .get(key)
        .and_then(Value::as_str)
        .unwrap_or(fallback)
        .to_string()
}

fn array_text(value: &Value, key: &str) -> String {
    let items = value
        .get(key)
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter_map(|item| item.as_str().map(str::to_string))
        .collect::<Vec<_>>();
    if items.is_empty() {
        "None".to_string()
    } else {
        items.join(", ")
    }
}

fn overall_score(run: &Value) -> Option<f64> {
    run.get("scores")
        .and_then(|scores| scores.get("overall"))
        .and_then(Value::as_f64)
}

fn set_value(value: &mut Value, key: &str, next: Value) {
    if let Some(object) = value.as_object_mut() {
        object.insert(key.to_string(), next);
    }
}

fn history_path(project_path: &Path) -> PathBuf {
    project_path.join(".skp").join("benchmark-history.json")
}

fn read_history(path: &Path) -> Vec<Value> {
    fs::read_to_string(path)
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<Value>>(&content).ok())
        .unwrap_or_default()
}

fn write_json_array(path: &Path, value: &[Value]) -> Result<(), BenchmarkError> {
    let content = serde_json::to_string_pretty(value)
        .map_err(|error| BenchmarkError::Io(error.to_string()))?;
    write_file(path, &format!("{content}\n"))
}

fn write_file(path: &Path, content: &str) -> Result<(), BenchmarkError> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| map_io_error(error, parent))?;
    }
    fs::write(path, content).map_err(|error| map_io_error(error, path))
}

fn append_timeline(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), BenchmarkError> {
    let path = project_path.join(".skp").join("timeline.json");
    let mut events = fs::read_to_string(&path)
        .ok()
        .and_then(|content| serde_json::from_str::<Vec<Value>>(&content).ok())
        .unwrap_or_default();
    events.push(json!({
        "type": event_type,
        "timestamp": timestamp(),
        "summary": summary,
    }));
    write_json_array(&path, &events)
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, BenchmarkError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(BenchmarkError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(BenchmarkError::FolderUnavailable(trimmed.to_string()));
    }
    if !path.join(".skp").is_dir() {
        return Err(BenchmarkError::FolderUnavailable(
            "Open the project in SKP before running benchmarks.".to_string(),
        ));
    }
    Ok(path)
}

fn map_io_error(error: io::Error, path: &Path) -> BenchmarkError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => BenchmarkError::PermissionDenied(path_text),
        ErrorKind::NotFound => BenchmarkError::FolderUnavailable(path_text),
        _ => BenchmarkError::Io(format!("{path_text}: {error}")),
    }
}

fn timestamp() -> String {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
}
