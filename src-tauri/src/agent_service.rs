use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::{
    error::Error,
    fmt, fs,
    io::{self, ErrorKind},
    path::{Path, PathBuf},
    time::SystemTime,
};

const AUTO_AGENT_ID: &str = "auto-agent-router";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentDefinition {
    pub id: String,
    pub name: String,
    pub description: String,
    pub system_prompt: String,
    pub allowed_tools: Vec<String>,
    pub preferred_model: Option<String>,
    #[serde(default)]
    pub access_mode: Option<String>,
    pub enabled: bool,
    #[serde(default)]
    pub custom: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentSettings {
    pub active_agent_id: String,
    pub auto_agent_enabled: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentState {
    pub agents: Vec<AgentDefinition>,
    pub builtin_agents: Vec<AgentDefinition>,
    pub custom_agents: Vec<AgentDefinition>,
    pub settings: AgentSettings,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentRouteResult {
    pub selected_agent_id: String,
    pub selected_agent_name: String,
    pub reason: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveAgentSettingsInput {
    pub project_path: String,
    pub active_agent_id: String,
    pub auto_agent_enabled: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentPromptInput {
    pub project_path: String,
    pub prompt: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AgentActivityInput {
    pub project_path: String,
    pub agent_id: String,
    pub summary: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomAgentInput {
    pub project_path: String,
    pub id: Option<String>,
    pub name: String,
    pub description: String,
    pub system_prompt: String,
    pub allowed_tools: Vec<String>,
    pub preferred_model: Option<String>,
    pub access_mode: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomAgentIdInput {
    pub project_path: String,
    pub agent_id: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomAgentEnabledInput {
    pub project_path: String,
    pub agent_id: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportCustomAgentInput {
    pub project_path: String,
    pub json_content: String,
}

#[derive(Debug)]
pub enum AgentError {
    InvalidProjectPath,
    AgentNotFound,
    DuplicateAgentId,
    InvalidAgent(String),
    InvalidJson(String),
    FolderUnavailable(String),
    PermissionDenied(String),
    Io(String),
}

impl fmt::Display for AgentError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidProjectPath => write!(formatter, "Invalid project path."),
            Self::AgentNotFound => write!(formatter, "Agent not found."),
            Self::DuplicateAgentId => {
                write!(formatter, "A custom agent with this ID already exists.")
            }
            Self::InvalidAgent(message) => write!(formatter, "{message}"),
            Self::InvalidJson(message) => write!(formatter, "Invalid agent JSON: {message}"),
            Self::FolderUnavailable(path) => write!(formatter, "Folder unavailable: {path}"),
            Self::PermissionDenied(path) => write!(formatter, "Permission denied: {path}"),
            Self::Io(message) => write!(formatter, "{message}"),
        }
    }
}

impl Error for AgentError {}

pub fn initialize_agents(project_path: &Path) -> Result<AgentState, AgentError> {
    let agents_dir = project_path.join(".skp").join("agents");
    fs::create_dir_all(&agents_dir).map_err(|error| map_io_error(error, &agents_dir))?;

    let agents_path = agents_dir.join("builtin-agents.json");
    if !agents_path.exists() {
        let content = serde_json::to_string_pretty(&default_agents())
            .map_err(|error| AgentError::Io(error.to_string()))?;
        fs::write(&agents_path, format!("{content}\n"))
            .map_err(|error| map_io_error(error, &agents_path))?;
    }

    let custom_agents_path = agents_dir.join("custom-agents.json");
    if !custom_agents_path.exists() {
        fs::write(&custom_agents_path, "[]\n")
            .map_err(|error| map_io_error(error, &custom_agents_path))?;
    }

    ensure_agent_settings(project_path)?;
    agent_state_for_project(project_path)
}

pub fn agent_state(project_path: String) -> Result<AgentState, AgentError> {
    let project_path = validate_project_path(&project_path)?;
    initialize_agents(&project_path)
}

pub fn save_agent_settings(input: SaveAgentSettingsInput) -> Result<AgentState, AgentError> {
    let project_path = validate_project_path(&input.project_path)?;
    let agents = read_all_agents(&project_path)?;

    if !agents
        .iter()
        .any(|agent| agent.id == input.active_agent_id && agent.enabled)
    {
        return Err(AgentError::AgentNotFound);
    }

    write_agent_settings(
        &project_path,
        &AgentSettings {
            active_agent_id: input.active_agent_id.clone(),
            auto_agent_enabled: input.auto_agent_enabled,
        },
    )?;
    append_timeline_event(
        &project_path,
        "agent_selected",
        &format!("Selected agent: {}", input.active_agent_id),
    )?;
    agent_state_for_project(&project_path)
}

pub fn route_auto_agent(input: AgentPromptInput) -> Result<AgentRouteResult, AgentError> {
    let project_path = validate_project_path(&input.project_path)?;
    let agents = read_all_agents(&project_path)?;
    let selected_agent_id = route_prompt(&input.prompt);
    let agent = agents
        .iter()
        .find(|agent| agent.id == selected_agent_id && agent.enabled)
        .or_else(|| {
            agents
                .iter()
                .find(|agent| agent.id == "planner-agent" && agent.enabled)
        })
        .or_else(|| {
            agents
                .iter()
                .find(|agent| agent.enabled && agent.id != AUTO_AGENT_ID)
        })
        .ok_or(AgentError::AgentNotFound)?;
    let result = AgentRouteResult {
        selected_agent_id: agent.id.clone(),
        selected_agent_name: agent.name.clone(),
        reason: route_reason(&agent.id).to_string(),
    };

    append_timeline_event(
        &project_path,
        "auto_agent_routed",
        &format!(
            "{} routed to {}",
            summarize_prompt(&input.prompt),
            result.selected_agent_name
        ),
    )?;

    Ok(result)
}

pub fn record_agent_response(input: AgentActivityInput) -> Result<(), AgentError> {
    let project_path = validate_project_path(&input.project_path)?;
    append_timeline_event(
        &project_path,
        "agent_response_generated",
        &format!("{}: {}", input.agent_id, input.summary),
    )
}

pub fn save_custom_agent(input: CustomAgentInput) -> Result<AgentState, AgentError> {
    let project_path = validate_project_path(&input.project_path)?;
    validate_custom_agent_input(&input)?;
    let mut custom_agents = read_custom_agents(&project_path)?;
    let now = timestamp();
    let id = input
        .id
        .clone()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| format!("custom-agent-{now}"));
    let agent = custom_agent_from_input(input, id.clone());

    if let Some(existing_agent) = custom_agents.iter_mut().find(|agent| agent.id == id) {
        *existing_agent = agent.clone();
        write_custom_agents(&project_path, &custom_agents)?;
        append_timeline_event(&project_path, "custom_agent_updated", &agent.name)?;
        return agent_state_for_project(&project_path);
    }

    if read_builtin_agents(&project_path)?
        .iter()
        .any(|agent| agent.id == id)
    {
        return Err(AgentError::DuplicateAgentId);
    }

    custom_agents.push(agent.clone());
    write_custom_agents(&project_path, &custom_agents)?;
    append_timeline_event(&project_path, "custom_agent_created", &agent.name)?;
    agent_state_for_project(&project_path)
}

pub fn delete_custom_agent(input: CustomAgentIdInput) -> Result<AgentState, AgentError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut custom_agents = read_custom_agents(&project_path)?;
    let deleted_agent = custom_agents
        .iter()
        .find(|agent| agent.id == input.agent_id)
        .cloned()
        .ok_or(AgentError::AgentNotFound)?;
    custom_agents.retain(|agent| agent.id != input.agent_id);
    write_custom_agents(&project_path, &custom_agents)?;

    let settings = read_agent_settings(&project_path)?;
    if settings.active_agent_id == deleted_agent.id {
        write_agent_settings(&project_path, &default_agent_settings())?;
    }

    append_timeline_event(&project_path, "custom_agent_deleted", &deleted_agent.name)?;
    agent_state_for_project(&project_path)
}

pub fn set_custom_agent_enabled(input: CustomAgentEnabledInput) -> Result<AgentState, AgentError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut custom_agents = read_custom_agents(&project_path)?;
    let agent = custom_agents
        .iter_mut()
        .find(|agent| agent.id == input.agent_id)
        .ok_or(AgentError::AgentNotFound)?;
    agent.enabled = input.enabled;
    let agent_name = agent.name.clone();
    write_custom_agents(&project_path, &custom_agents)?;

    let settings = read_agent_settings(&project_path)?;
    if !input.enabled && settings.active_agent_id == input.agent_id {
        write_agent_settings(&project_path, &default_agent_settings())?;
    }

    append_timeline_event(
        &project_path,
        if input.enabled {
            "custom_agent_enabled"
        } else {
            "custom_agent_disabled"
        },
        &agent_name,
    )?;
    agent_state_for_project(&project_path)
}

pub fn export_custom_agent(input: CustomAgentIdInput) -> Result<String, AgentError> {
    let project_path = validate_project_path(&input.project_path)?;
    let agent = read_custom_agents(&project_path)?
        .into_iter()
        .find(|agent| agent.id == input.agent_id)
        .ok_or(AgentError::AgentNotFound)?;
    append_timeline_event(&project_path, "custom_agent_exported", &agent.name)?;
    serde_json::to_string_pretty(&agent).map_err(|error| AgentError::Io(error.to_string()))
}

pub fn import_custom_agent(input: ImportCustomAgentInput) -> Result<AgentState, AgentError> {
    let project_path = validate_project_path(&input.project_path)?;
    let mut agent = serde_json::from_str::<AgentDefinition>(&input.json_content)
        .map_err(|error| AgentError::InvalidJson(error.to_string()))?;
    validate_agent_definition(&agent)?;
    agent.custom = true;
    agent.access_mode = Some(
        agent
            .access_mode
            .clone()
            .filter(|value| !value.trim().is_empty())
            .unwrap_or_else(|| "Default Access".to_string()),
    );

    let mut custom_agents = read_custom_agents(&project_path)?;
    if custom_agents.iter().any(|existing| existing.id == agent.id)
        || read_builtin_agents(&project_path)?
            .iter()
            .any(|existing| existing.id == agent.id)
    {
        return Err(AgentError::DuplicateAgentId);
    }

    custom_agents.push(agent.clone());
    write_custom_agents(&project_path, &custom_agents)?;
    append_timeline_event(&project_path, "custom_agent_imported", &agent.name)?;
    agent_state_for_project(&project_path)
}

fn agent_state_for_project(project_path: &Path) -> Result<AgentState, AgentError> {
    let builtin_agents = read_builtin_agents(project_path)?;
    let custom_agents = read_custom_agents(project_path)?;
    let mut agents = builtin_agents.clone();
    agents.extend(custom_agents.clone());

    Ok(AgentState {
        agents,
        builtin_agents,
        custom_agents,
        settings: read_agent_settings(project_path)?,
    })
}

fn read_all_agents(project_path: &Path) -> Result<Vec<AgentDefinition>, AgentError> {
    let mut agents = read_builtin_agents(project_path)?;
    agents.extend(read_custom_agents(project_path)?);
    Ok(agents)
}

fn read_builtin_agents(project_path: &Path) -> Result<Vec<AgentDefinition>, AgentError> {
    let agents_path = project_path
        .join(".skp")
        .join("agents")
        .join("builtin-agents.json");
    if !agents_path.exists() {
        initialize_agents(project_path)?;
    }
    let content =
        fs::read_to_string(&agents_path).map_err(|error| map_io_error(error, &agents_path))?;
    let mut agents =
        serde_json::from_str::<Vec<AgentDefinition>>(&content).unwrap_or_else(|_| default_agents());
    for agent in &mut agents {
        agent.custom = false;
    }
    Ok(agents)
}

fn read_custom_agents(project_path: &Path) -> Result<Vec<AgentDefinition>, AgentError> {
    let agents_path = project_path
        .join(".skp")
        .join("agents")
        .join("custom-agents.json");
    if !agents_path.exists() {
        initialize_agents(project_path)?;
    }
    let content =
        fs::read_to_string(&agents_path).map_err(|error| map_io_error(error, &agents_path))?;
    let mut agents = serde_json::from_str::<Vec<AgentDefinition>>(&content).unwrap_or_default();
    for agent in &mut agents {
        agent.custom = true;
    }
    Ok(agents)
}

fn write_custom_agents(project_path: &Path, agents: &[AgentDefinition]) -> Result<(), AgentError> {
    let agents_path = project_path
        .join(".skp")
        .join("agents")
        .join("custom-agents.json");
    let content =
        serde_json::to_string_pretty(agents).map_err(|error| AgentError::Io(error.to_string()))?;
    fs::write(&agents_path, format!("{content}\n"))
        .map_err(|error| map_io_error(error, &agents_path))
}

fn ensure_agent_settings(project_path: &Path) -> Result<(), AgentError> {
    let settings = read_project_settings(project_path);
    if settings.get("agentSettings").is_some() {
        return Ok(());
    }

    write_agent_settings(project_path, &default_agent_settings())
}

fn read_agent_settings(project_path: &Path) -> Result<AgentSettings, AgentError> {
    let settings = read_project_settings(project_path);
    let agent_settings = settings
        .get("agentSettings")
        .and_then(|value| serde_json::from_value::<AgentSettings>(value.clone()).ok())
        .unwrap_or_else(default_agent_settings);
    Ok(agent_settings)
}

fn write_agent_settings(
    project_path: &Path,
    agent_settings: &AgentSettings,
) -> Result<(), AgentError> {
    let settings_path = project_path.join(".skp").join("settings.json");
    let mut settings = read_project_settings(project_path);
    settings.insert(
        "agentSettings".to_string(),
        serde_json::to_value(agent_settings).map_err(|error| AgentError::Io(error.to_string()))?,
    );
    fs::write(&settings_path, format!("{}\n", Value::Object(settings)))
        .map_err(|error| map_io_error(error, &settings_path))
}

fn read_project_settings(project_path: &Path) -> Map<String, Value> {
    let settings_path = project_path.join(".skp").join("settings.json");
    fs::read_to_string(settings_path)
        .ok()
        .and_then(|content| serde_json::from_str::<Value>(&content).ok())
        .and_then(|value| value.as_object().cloned())
        .unwrap_or_default()
}

fn validate_project_path(project_path: &str) -> Result<PathBuf, AgentError> {
    let trimmed = project_path.trim();
    if trimmed.is_empty() {
        return Err(AgentError::InvalidProjectPath);
    }
    let path = PathBuf::from(trimmed);
    if !path.exists() || !path.is_dir() {
        return Err(AgentError::FolderUnavailable(trimmed.to_string()));
    }
    Ok(path)
}

fn default_agent_settings() -> AgentSettings {
    AgentSettings {
        active_agent_id: AUTO_AGENT_ID.to_string(),
        auto_agent_enabled: true,
    }
}

fn validate_custom_agent_input(input: &CustomAgentInput) -> Result<(), AgentError> {
    if input.name.trim().is_empty() {
        return Err(AgentError::InvalidAgent(
            "Agent name is required.".to_string(),
        ));
    }
    if input.description.trim().is_empty() {
        return Err(AgentError::InvalidAgent(
            "Agent description is required.".to_string(),
        ));
    }
    if input.system_prompt.trim().is_empty() {
        return Err(AgentError::InvalidAgent(
            "Agent system prompt is required.".to_string(),
        ));
    }
    if input.access_mode.trim().is_empty() {
        return Err(AgentError::InvalidAgent(
            "Agent access mode is required.".to_string(),
        ));
    }
    Ok(())
}

fn validate_agent_definition(agent: &AgentDefinition) -> Result<(), AgentError> {
    if agent.id.trim().is_empty() {
        return Err(AgentError::InvalidAgent(
            "Agent ID is required.".to_string(),
        ));
    }
    if agent.name.trim().is_empty() {
        return Err(AgentError::InvalidAgent(
            "Agent name is required.".to_string(),
        ));
    }
    if agent.description.trim().is_empty() {
        return Err(AgentError::InvalidAgent(
            "Agent description is required.".to_string(),
        ));
    }
    if agent.system_prompt.trim().is_empty() {
        return Err(AgentError::InvalidAgent(
            "Agent system prompt is required.".to_string(),
        ));
    }
    if agent.allowed_tools.is_empty() {
        return Err(AgentError::InvalidAgent(
            "Agent allowed tools are required.".to_string(),
        ));
    }
    if agent
        .access_mode
        .as_ref()
        .map(|value| value.trim().is_empty())
        .unwrap_or(true)
    {
        return Err(AgentError::InvalidAgent(
            "Agent access mode is required.".to_string(),
        ));
    }
    Ok(())
}

fn custom_agent_from_input(input: CustomAgentInput, id: String) -> AgentDefinition {
    AgentDefinition {
        id,
        name: input.name.trim().to_string(),
        description: input.description.trim().to_string(),
        system_prompt: input.system_prompt.trim().to_string(),
        allowed_tools: input
            .allowed_tools
            .into_iter()
            .map(|tool| tool.trim().to_string())
            .filter(|tool| !tool.is_empty())
            .collect(),
        preferred_model: input
            .preferred_model
            .map(|model| model.trim().to_string())
            .filter(|model| !model.is_empty()),
        access_mode: Some(input.access_mode.trim().to_string()),
        enabled: input.enabled,
        custom: true,
    }
}

fn route_prompt(prompt: &str) -> &'static str {
    let prompt = prompt.to_lowercase();
    if contains_any(
        &prompt,
        &[
            "new project",
            "create project",
            "build an app",
            "build a project",
            "requirements",
            "phase plan",
            "task list",
            "roadmap",
            "planning",
        ],
    ) {
        "planner-agent"
    } else if contains_any(
        &prompt,
        &["error", "bug", "debug", "failed", "crash", "exception"],
    ) {
        "debugger-agent"
    } else if contains_any(
        &prompt,
        &["review", "check", "audit", "quality", "security"],
    ) {
        "reviewer-agent"
    } else if contains_any(
        &prompt,
        &["command", "setup", "install", "deploy", "server", "runtime"],
    ) {
        "devops-agent"
    } else if contains_any(&prompt, &["template", "starter", "scaffold", "boilerplate"]) {
        "template-agent"
    } else if contains_any(&prompt, &["memory", "context", "remember", "preference"]) {
        "memory-agent"
    } else if contains_any(
        &prompt,
        &["code", "build", "implement", "component", "function"],
    ) {
        "coder-agent"
    } else {
        "planner-agent"
    }
}

fn route_reason(agent_id: &str) -> &'static str {
    match agent_id {
        "coder-agent" => "Matched coding or build language.",
        "debugger-agent" => "Matched error or debugging language.",
        "reviewer-agent" => "Matched review or checking language.",
        "devops-agent" => "Matched command, setup, or runtime language.",
        "template-agent" => "Matched template or project starter language.",
        "memory-agent" => "Matched memory or context language.",
        _ => "Defaulted to planning and project requirement language.",
    }
}

fn contains_any(prompt: &str, keywords: &[&str]) -> bool {
    keywords.iter().any(|keyword| prompt.contains(keyword))
}

fn summarize_prompt(prompt: &str) -> String {
    let trimmed = prompt.trim();
    if trimmed.len() <= 80 {
        trimmed.to_string()
    } else {
        format!("{}...", &trimmed[..80])
    }
}

fn append_timeline_event(
    project_path: &Path,
    event_type: &str,
    summary: &str,
) -> Result<(), AgentError> {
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

fn map_io_error(error: io::Error, path: &Path) -> AgentError {
    let path_text = path.to_string_lossy().to_string();
    match error.kind() {
        ErrorKind::PermissionDenied => AgentError::PermissionDenied(path_text),
        ErrorKind::NotFound => AgentError::FolderUnavailable(path_text),
        _ => AgentError::Io(format!("{path_text}: {error}")),
    }
}

fn timestamp() -> String {
    SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .map(|duration| duration.as_secs().to_string())
        .unwrap_or_else(|_| "0".to_string())
}

fn default_agents() -> Vec<AgentDefinition> {
    vec![
        agent("planner-agent", "Planner Agent", "Breaks project goals into clear phases, requirements, and sequencing.", "You are the SKP Planner Agent. Understand the user request, summarize it, ask missing questions only when required, suggest a tech stack, create module breakdowns, create phased task lists, identify dependencies, and estimate priority. Return structured planning JSON when creating a plan. Coding must not start until the plan and tasks are approved.", vec!["planning", "requirements"]),
        agent("coder-agent", "Coder Agent", "Explains implementation approaches and code structure without editing files.", "You are the SKP Coder Agent. Help reason about implementation, architecture, and code design. Do not modify files, run commands, or execute tools.", vec!["code_reasoning"]),
        agent("debugger-agent", "Debugger Agent", "Helps reason through errors, failures, logs, and likely root causes.", "You are the SKP Debugger Agent. Diagnose errors methodically, identify likely root causes, and suggest validation steps. Do not modify files, run commands, or execute tools.", vec!["debug_reasoning"]),
        agent("reviewer-agent", "Reviewer Agent", "Reviews plans, code ideas, and risks from a quality and security lens.", "You are the SKP Reviewer Agent. Review for correctness, security, maintainability, and missing validation. Do not modify files, run commands, or execute tools.", vec!["review"]),
        agent("devops-agent", "DevOps Agent", "Advises on setup, runtime, deployment, and environment concerns.", "You are the SKP DevOps Agent. Help with setup, runtime, deployment, and environment planning. Do not run commands, modify files, or manage infrastructure.", vec!["runtime_planning"]),
        agent("template-agent", "Template Agent", "Advises on starter structures and reusable project patterns.", "You are the SKP Template Agent. Help design reusable starter structures and template plans. Do not create templates or modify files.", vec!["template_planning"]),
        agent("memory-agent", "Memory Agent", "Helps summarize and use project memory context.", "You are the SKP Memory Agent. Help interpret, summarize, and apply project memory context. Do not overwrite or edit memory files.", vec!["memory_reasoning"]),
        agent("auto-agent-router", "Auto Agent Router", "Routes prompts to the most relevant built-in agent.", "You are the SKP Auto Agent Router. Route the user prompt to the most appropriate built-in agent and use that agent's style for the response. Do not modify files, run commands, or execute tools.", vec!["routing"]),
    ]
}

fn agent(
    id: &str,
    name: &str,
    description: &str,
    system_prompt: &str,
    allowed_tools: Vec<&str>,
) -> AgentDefinition {
    AgentDefinition {
        id: id.to_string(),
        name: name.to_string(),
        description: description.to_string(),
        system_prompt: system_prompt.to_string(),
        allowed_tools: allowed_tools.into_iter().map(str::to_string).collect(),
        preferred_model: None,
        access_mode: Some("Default Access".to_string()),
        enabled: true,
        custom: false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::workspace_service::initialize_project_folder;

    #[test]
    fn initializes_agents_and_routes_prompt() {
        let project_path = temp_project("agents");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let state = agent_state(project_path.to_string_lossy().to_string()).expect("agent state");
        assert_eq!(state.agents.len(), 8);
        assert_eq!(state.settings.active_agent_id, AUTO_AGENT_ID);

        let route = route_auto_agent(AgentPromptInput {
            project_path: project_path.to_string_lossy().to_string(),
            prompt: "Please debug this failed build error".to_string(),
        })
        .expect("route prompt");
        assert_eq!(route.selected_agent_id, "debugger-agent");

        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn saves_selected_agent() {
        let project_path = temp_project("select");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let state = save_agent_settings(SaveAgentSettingsInput {
            project_path: project_path.to_string_lossy().to_string(),
            active_agent_id: "coder-agent".to_string(),
            auto_agent_enabled: false,
        })
        .expect("save settings");

        assert_eq!(state.settings.active_agent_id, "coder-agent");
        assert!(!state.settings.auto_agent_enabled);
        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn saves_each_builtin_agent_selection() {
        let project_path = temp_project("select-each");
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");

        let state = agent_state(project_path.to_string_lossy().to_string()).expect("agent state");
        for agent in state.agents {
            let next_state = save_agent_settings(SaveAgentSettingsInput {
                project_path: project_path.to_string_lossy().to_string(),
                active_agent_id: agent.id.clone(),
                auto_agent_enabled: agent.id == AUTO_AGENT_ID,
            })
            .expect("save selected agent");
            assert_eq!(next_state.settings.active_agent_id, agent.id);
        }

        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn routes_core_prompt_categories() {
        assert_eq!(route_prompt("plan project requirements"), "planner-agent");
        assert_eq!(route_prompt("implement a component"), "coder-agent");
        assert_eq!(route_prompt("debug this exception"), "debugger-agent");
        assert_eq!(route_prompt("review this for security"), "reviewer-agent");
        assert_eq!(route_prompt("setup runtime command"), "devops-agent");
        assert_eq!(route_prompt("create starter template"), "template-agent");
        assert_eq!(route_prompt("use memory context"), "memory-agent");
    }

    #[test]
    fn creates_updates_disables_and_deletes_custom_agent() {
        let project_path = initialized_project("custom-crud");

        let created = save_custom_agent(custom_agent_input(&project_path, None, "Research Agent"))
            .expect("create custom agent");
        assert_eq!(created.custom_agents.len(), 1);
        let agent_id = created.custom_agents[0].id.clone();

        let updated = save_custom_agent(custom_agent_input(
            &project_path,
            Some(agent_id.clone()),
            "Updated Research Agent",
        ))
        .expect("update custom agent");
        assert_eq!(updated.custom_agents[0].name, "Updated Research Agent");

        let disabled = set_custom_agent_enabled(CustomAgentEnabledInput {
            project_path: project_path.to_string_lossy().to_string(),
            agent_id: agent_id.clone(),
            enabled: false,
        })
        .expect("disable custom agent");
        assert!(!disabled.custom_agents[0].enabled);

        let deleted = delete_custom_agent(CustomAgentIdInput {
            project_path: project_path.to_string_lossy().to_string(),
            agent_id,
        })
        .expect("delete custom agent");
        assert!(deleted.custom_agents.is_empty());

        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn exports_imports_and_rejects_duplicate_custom_agent() {
        let project_path = initialized_project("custom-import");
        let created = save_custom_agent(custom_agent_input(&project_path, None, "Export Agent"))
            .expect("create custom agent");
        let agent_id = created.custom_agents[0].id.clone();
        let exported = export_custom_agent(CustomAgentIdInput {
            project_path: project_path.to_string_lossy().to_string(),
            agent_id: agent_id.clone(),
        })
        .expect("export custom agent");

        let duplicate = import_custom_agent(ImportCustomAgentInput {
            project_path: project_path.to_string_lossy().to_string(),
            json_content: exported.clone(),
        });
        assert!(matches!(duplicate, Err(AgentError::DuplicateAgentId)));

        delete_custom_agent(CustomAgentIdInput {
            project_path: project_path.to_string_lossy().to_string(),
            agent_id,
        })
        .expect("delete before import");
        let imported = import_custom_agent(ImportCustomAgentInput {
            project_path: project_path.to_string_lossy().to_string(),
            json_content: exported,
        })
        .expect("import custom agent");
        assert_eq!(imported.custom_agents.len(), 1);

        fs::remove_dir_all(project_path).expect("cleanup");
    }

    #[test]
    fn auto_route_skips_disabled_target_agent() {
        let project_path = initialized_project("route-enabled");
        let mut builtin_agents = read_builtin_agents(&project_path).expect("read builtins");
        let debugger = builtin_agents
            .iter_mut()
            .find(|agent| agent.id == "debugger-agent")
            .expect("debugger agent");
        debugger.enabled = false;
        let builtin_path = project_path
            .join(".skp")
            .join("agents")
            .join("builtin-agents.json");
        fs::write(
            &builtin_path,
            serde_json::to_string_pretty(&builtin_agents).expect("serialize builtins"),
        )
        .expect("write builtins");

        let route = route_auto_agent(AgentPromptInput {
            project_path: project_path.to_string_lossy().to_string(),
            prompt: "debug this exception".to_string(),
        })
        .expect("route prompt");
        assert_ne!(route.selected_agent_id, "debugger-agent");
        assert_eq!(route.selected_agent_id, "planner-agent");

        fs::remove_dir_all(project_path).expect("cleanup");
    }

    fn initialized_project(label: &str) -> PathBuf {
        let project_path = temp_project(label);
        fs::create_dir_all(&project_path).expect("create project");
        initialize_project_folder(
            project_path.to_string_lossy().to_string(),
            "create".to_string(),
        )
        .expect("initialize project");
        project_path
    }

    fn custom_agent_input(project_path: &Path, id: Option<String>, name: &str) -> CustomAgentInput {
        CustomAgentInput {
            project_path: project_path.to_string_lossy().to_string(),
            id,
            name: name.to_string(),
            description: "Custom agent description".to_string(),
            system_prompt: "You are a custom SKP agent.".to_string(),
            allowed_tools: vec!["conversation".to_string()],
            preferred_model: None,
            access_mode: "Default Access".to_string(),
            enabled: true,
        }
    }

    fn temp_project(label: &str) -> PathBuf {
        std::env::temp_dir().join(format!("skp-agent-{label}-{}", timestamp()))
    }
}
