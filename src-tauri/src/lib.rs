mod agent_run_service;
mod agent_service;
mod app_info_service;
mod benchmark_service;
mod code_review_service;
mod command_runner_service;
mod debug_report_service;
mod docker_service;
mod documentation_service;
mod environment_analyzer;
mod environment_config_service;
mod file_explorer_service;
mod file_operation_service;
mod git_service;
mod memory_service;
mod model_provider_service;
mod performance_service;
mod permission_service;
mod plan_service;
mod plugin_service;
mod preview_service;
mod project_bootstrap_service;
mod project_types;
mod security_guard;
mod task_execution_service;
mod task_service;
mod template_service;
mod timeline_logger;
mod update_service;
mod voice_service;
mod windows_dialog;
mod workspace_service;

use agent_run_service::{
    agent_run_summary, save_agent_run_log, AgentRunLogInput, AgentRunProjectInput, AgentRunSummary,
};
use agent_service::{
    agent_state, delete_custom_agent, export_custom_agent, import_custom_agent,
    record_agent_response, route_auto_agent, save_agent_settings, save_custom_agent,
    set_custom_agent_enabled, AgentActivityInput, AgentPromptInput, AgentRouteResult, AgentState,
    CustomAgentEnabledInput, CustomAgentIdInput, CustomAgentInput, ImportCustomAgentInput,
    SaveAgentSettingsInput,
};
use app_info_service::{
    app_data_status, export_diagnostics, initialize_app_data, open_app_data_folder, release_info,
    AppDataStatus, DiagnosticsExport, ReleaseInfo,
};
use benchmark_service::{
    benchmark_state, save_benchmark_run, BenchmarkProjectInput, BenchmarkRunInput, BenchmarkState,
};
use code_review_service::{
    accept_code_review, code_review_state, create_code_review, open_code_review,
    reject_code_review, restore_code_review, CodeReviewActionInput, CodeReviewInput,
    CodeReviewProjectInput, CodeReviewState,
};
use command_runner_service::{
    cancel_controlled_command, check_command_policy, dependency_state, execute_controlled_command,
    install_missing_dependencies, rescan_toolchains, validate_project_commands, CancelCommandInput,
    CommandPolicyResult, CommandProjectInput, ControlledCommandRequest, ControlledCommandResult,
    DependencyState, ProjectValidationResult, ResolvedExecutable,
};
use debug_report_service::{
    debug_report_state, save_debug_report, update_debug_report_status, DebugProjectInput,
    DebugReport, DebugReportState, DebugReportStatusInput, SaveDebugReportInput,
};
use docker_service::{
    delete_docker_profile, docker_state, record_docker_event, save_docker_profile,
    set_active_docker_profile, DockerProfileIdInput, DockerProfileInput, DockerProjectInput,
    DockerSettingsInput, DockerState,
};
use documentation_service::{
    apply_documentation_update, documentation_health, generate_documentation_update,
    DocumentationApplyInput, DocumentationDraft, DocumentationGenerateInput, DocumentationHealth,
    DocumentationProjectInput,
};
use environment_analyzer::{
    analyze_project_environment, analyze_project_environment_with_limits, EnvironmentReport,
    EnvironmentScanInput,
};
use environment_config_service::{
    create_env_from_example, environment_setup_state, EnvironmentProjectInput,
    EnvironmentSetupState,
};
use file_explorer_service::{
    get_file_explorer_state, get_folder_node, get_vs_code_integration_state, get_vs_code_status,
    open_file_at_line_in_vs_code, open_file_in_vs_code, open_project_in_vs_code,
    open_vs_code_terminal, record_file_explorer_action, record_path_copied,
    reveal_path_in_windows_explorer, ExplorerActionInput, ExplorerLineInput, ExplorerPathInput,
    ExplorerProjectInput, FileExplorerState, VsCodeIntegrationState, VsCodeStatus,
    VsCodeStatusInput,
};
use file_operation_service::{
    backup_list, create_file, create_folder, delete_backup, delete_file, edit_file,
    file_operation_summary, list_files, read_file, restore_backup, restore_snapshot, search_files,
    snapshot_file, snapshot_list, write_file, BackupIdInput, BackupMetadata, FileEditInput,
    FileListResult, FileOperationSummary, FilePathInput, FileSearchInput, FileSearchMatch,
    FileTextResult, FileWriteInput, FolderCreateInput, SnapshotIdInput, SnapshotMetadata,
};
use git_service::{
    git_checkout_branch, git_commit, git_create_branch, git_diff, git_init, git_restore_file,
    git_status, GitBranchInput, GitCommitInput, GitDiffResult, GitFileInput, GitProjectInput,
    GitStatus,
};
use memory_service::{
    memory_context, memory_state, read_memory_file, save_memory_file, search_memory, MemoryFile,
    MemoryFileInput, MemorySearchMatch, MemoryState, SaveMemoryInput, SearchMemoryInput,
};
use model_provider_service::{
    auto_detect_provider, chat_completion, test_provider_connection, ChatCompletionInput,
    ChatCompletionResult, ConnectionResult, ModelProviderInput,
};
use performance_service::{
    cleanup_old_backups, performance_metrics, CleanupInput, CleanupResult, PerformanceMetrics,
    PerformanceProjectInput,
};
use permission_service::{
    check_permission, record_approval_decision, ApprovalDecisionInput, PermissionCheckInput,
    PermissionCheckResult,
};
use plan_service::{
    list_plans, plan_summary, save_plan, update_plan_status, PlanRecord, PlanStatusInput,
    PlanSummary, SavePlanInput,
};
use plugin_service::{
    delete_plugin, install_plugin, plugin_state, record_plugin_event, set_plugin_enabled,
    PluginEnabledInput, PluginEventInput, PluginIdInput, PluginInstallInput, PluginProjectInput,
    PluginState,
};
use preview_service::{
    clear_preview_url, detect_preview, get_preview_settings, open_preview_external,
    record_preview_opened, record_preview_refreshed, save_preview_url, PreviewDetectionResult,
    PreviewProjectInput, PreviewSettings, PreviewUrlInput,
};
use project_bootstrap_service::{
    detect_project_initialization, framework_bootstrap_registry, generate_bootstrap_request,
    run_bootstrap, verify_bootstrap_tools, BootstrapCommandPlan, BootstrapInput,
    BootstrapRegistryEntry, BootstrapRunInput, BootstrapRunResult, ProjectInitializationDetection,
    ToolchainStatus,
};
use project_types::ProjectInitializationResult;
use security_guard::{validate_workspace_path, PathValidationInput, PathValidationResult};
use task_execution_service::{
    save_task_execution_log, task_execution_context, TaskExecutionContextFiles,
    TaskExecutionLogInput, TaskExecutionProjectInput,
};
use task_service::{
    delete_task, move_task, save_task, task_state, TaskDeleteInput, TaskInput, TaskMoveInput,
    TaskState,
};
use template_service::{create_project_from_template, TemplateProjectInput, TemplateProjectResult};
use timeline_logger::{
    archive_old_timeline_events, list_timeline_events, record_timeline_event, TimelineArchiveInput,
    TimelineArchiveResult, TimelineEventInput, TimelinePage, TimelinePageInput,
};
use update_service::{
    get_update_settings, open_update_release, save_update_settings, UpdateProjectInput,
    UpdateSettings, UpdateSettingsInput, UpdateUrlInput,
};
use voice_service::{
    get_voice_settings, save_voice_settings, VoiceProjectInput, VoiceSettings, VoiceSettingsInput,
};
use windows_dialog::{pick_any_file, pick_folder, pick_zip_file};
use workspace_service::initialize_project_folder;

#[tauri::command]
fn initialize_project(path: String, mode: String) -> Result<ProjectInitializationResult, String> {
    initialize_project_folder(path, mode).map_err(|error| error.to_string())
}

#[tauri::command]
fn rescan_environment(project_path: String) -> Result<EnvironmentReport, String> {
    analyze_project_environment(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_environment_setup_state(
    input: EnvironmentProjectInput,
) -> Result<EnvironmentSetupState, String> {
    environment_setup_state(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn create_project_env_from_example(
    input: EnvironmentProjectInput,
) -> Result<EnvironmentSetupState, String> {
    create_env_from_example(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_release_info() -> ReleaseInfo {
    release_info()
}

#[tauri::command]
fn get_app_data_status(app: tauri::AppHandle) -> Result<AppDataStatus, String> {
    app_data_status(app).map_err(|error| error.to_string())
}

#[tauri::command]
fn open_skp_app_data_folder(app: tauri::AppHandle) -> Result<(), String> {
    open_app_data_folder(app).map_err(|error| error.to_string())
}

#[tauri::command]
fn export_skp_diagnostics(app: tauri::AppHandle) -> Result<DiagnosticsExport, String> {
    export_diagnostics(app).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_benchmark_state(input: BenchmarkProjectInput) -> Result<BenchmarkState, String> {
    benchmark_state(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_benchmark_run(input: BenchmarkRunInput) -> Result<BenchmarkState, String> {
    save_benchmark_run(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn validate_workspace_target_path(input: PathValidationInput) -> PathValidationResult {
    validate_workspace_path(input)
}

#[tauri::command]
fn get_framework_bootstrap_registry() -> Result<Vec<BootstrapRegistryEntry>, String> {
    Ok(framework_bootstrap_registry())
}

#[tauri::command]
fn detect_framework_project(
    project_path: String,
) -> Result<ProjectInitializationDetection, String> {
    detect_project_initialization(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn verify_project_bootstrap_tools(input: BootstrapInput) -> Result<Vec<ToolchainStatus>, String> {
    verify_bootstrap_tools(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn generate_project_bootstrap_request(
    input: BootstrapInput,
) -> Result<BootstrapCommandPlan, String> {
    generate_bootstrap_request(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn run_project_bootstrap(input: BootstrapRunInput) -> Result<BootstrapRunResult, String> {
    run_bootstrap(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_agent_run_log(input: AgentRunLogInput) -> Result<String, String> {
    save_agent_run_log(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_agent_run_summary(input: AgentRunProjectInput) -> Result<AgentRunSummary, String> {
    agent_run_summary(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn check_controlled_command_policy(
    input: ControlledCommandRequest,
) -> Result<CommandPolicyResult, String> {
    check_command_policy(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn execute_project_command(
    input: ControlledCommandRequest,
) -> Result<ControlledCommandResult, String> {
    execute_controlled_command(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn cancel_project_command(input: CancelCommandInput) -> Result<(), String> {
    cancel_controlled_command(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn rescan_project_toolchains() -> Result<Vec<ResolvedExecutable>, String> {
    Ok(rescan_toolchains())
}

#[tauri::command]
fn get_project_dependency_state(input: CommandProjectInput) -> Result<DependencyState, String> {
    dependency_state(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn install_project_missing_dependencies(
    input: CommandProjectInput,
) -> Result<Vec<ControlledCommandResult>, String> {
    install_missing_dependencies(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn validate_project_with_commands(
    input: CommandProjectInput,
) -> Result<ProjectValidationResult, String> {
    validate_project_commands(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn rescan_environment_optimized(input: EnvironmentScanInput) -> Result<EnvironmentReport, String> {
    analyze_project_environment_with_limits(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_performance_metrics(input: PerformanceProjectInput) -> Result<PerformanceMetrics, String> {
    performance_metrics(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn cleanup_project_backups(input: CleanupInput) -> Result<CleanupResult, String> {
    cleanup_old_backups(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_docker_state(input: DockerProjectInput) -> Result<DockerState, String> {
    docker_state(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_code_review_state(input: CodeReviewProjectInput) -> Result<CodeReviewState, String> {
    code_review_state(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_debug_report_state(input: DebugProjectInput) -> Result<DebugReportState, String> {
    debug_report_state(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_documentation_health(
    input: DocumentationProjectInput,
) -> Result<DocumentationHealth, String> {
    documentation_health(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn generate_project_documentation_update(
    input: DocumentationGenerateInput,
) -> Result<DocumentationDraft, String> {
    generate_documentation_update(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn apply_project_documentation_update(
    input: DocumentationApplyInput,
) -> Result<DocumentationHealth, String> {
    apply_documentation_update(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_debug_report(input: SaveDebugReportInput) -> Result<DebugReport, String> {
    save_debug_report(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn update_project_debug_report_status(
    input: DebugReportStatusInput,
) -> Result<DebugReport, String> {
    update_debug_report_status(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn create_project_code_review(input: CodeReviewInput) -> Result<CodeReviewState, String> {
    create_code_review(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn open_project_code_review(input: CodeReviewActionInput) -> Result<CodeReviewState, String> {
    open_code_review(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn accept_project_code_review(input: CodeReviewActionInput) -> Result<CodeReviewState, String> {
    accept_code_review(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn reject_project_code_review(input: CodeReviewActionInput) -> Result<CodeReviewState, String> {
    reject_code_review(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn restore_project_code_review(input: CodeReviewActionInput) -> Result<CodeReviewState, String> {
    restore_code_review(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_plugin_state(input: PluginProjectInput) -> Result<PluginState, String> {
    plugin_state(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn install_project_plugin(input: PluginInstallInput) -> Result<PluginState, String> {
    install_plugin(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn set_project_plugin_enabled(input: PluginEnabledInput) -> Result<PluginState, String> {
    set_plugin_enabled(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn delete_project_plugin(input: PluginIdInput) -> Result<PluginState, String> {
    delete_plugin(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn record_project_plugin_event(input: PluginEventInput) -> Result<(), String> {
    record_plugin_event(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_project_voice_settings(input: VoiceProjectInput) -> Result<VoiceSettings, String> {
    get_voice_settings(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_project_update_settings(input: UpdateProjectInput) -> Result<UpdateSettings, String> {
    get_update_settings(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_update_settings(input: UpdateSettingsInput) -> Result<UpdateSettings, String> {
    save_update_settings(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn open_project_update_release(input: UpdateUrlInput) -> Result<(), String> {
    open_update_release(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_voice_settings(input: VoiceSettingsInput) -> Result<VoiceSettings, String> {
    save_voice_settings(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_docker_profile(input: DockerProfileInput) -> Result<DockerState, String> {
    save_docker_profile(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn delete_project_docker_profile(input: DockerProfileIdInput) -> Result<DockerState, String> {
    delete_docker_profile(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn set_project_active_docker_profile(input: DockerSettingsInput) -> Result<DockerState, String> {
    set_active_docker_profile(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn record_project_docker_event(
    input: DockerProfileIdInput,
    event_type: String,
) -> Result<(), String> {
    record_docker_event(input, event_type).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_memory_state(project_path: String) -> Result<MemoryState, String> {
    memory_state(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_memory_file(input: MemoryFileInput) -> Result<MemoryFile, String> {
    read_memory_file(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_memory_file(input: SaveMemoryInput) -> Result<MemoryFile, String> {
    save_memory_file(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn search_project_memory(input: SearchMemoryInput) -> Result<Vec<MemorySearchMatch>, String> {
    search_memory(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_project_memory_context(project_path: String) -> Result<String, String> {
    memory_context(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_task_state(project_path: String) -> Result<TaskState, String> {
    task_state(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_task_execution_context(
    input: TaskExecutionProjectInput,
) -> Result<TaskExecutionContextFiles, String> {
    task_execution_context(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_task_execution_log(input: TaskExecutionLogInput) -> Result<String, String> {
    save_task_execution_log(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_agent_state(project_path: String) -> Result<AgentState, String> {
    agent_state(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_agent_settings(input: SaveAgentSettingsInput) -> Result<AgentState, String> {
    save_agent_settings(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_custom_agent(input: CustomAgentInput) -> Result<AgentState, String> {
    save_custom_agent(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn delete_project_custom_agent(input: CustomAgentIdInput) -> Result<AgentState, String> {
    delete_custom_agent(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn set_project_custom_agent_enabled(input: CustomAgentEnabledInput) -> Result<AgentState, String> {
    set_custom_agent_enabled(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn export_project_custom_agent(input: CustomAgentIdInput) -> Result<String, String> {
    export_custom_agent(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn import_project_custom_agent(input: ImportCustomAgentInput) -> Result<AgentState, String> {
    import_custom_agent(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn route_project_agent(input: AgentPromptInput) -> Result<AgentRouteResult, String> {
    route_auto_agent(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn record_project_agent_response(input: AgentActivityInput) -> Result<(), String> {
    record_agent_response(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn check_project_permission(input: PermissionCheckInput) -> Result<PermissionCheckResult, String> {
    check_permission(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn record_project_approval_decision(input: ApprovalDecisionInput) -> Result<(), String> {
    record_approval_decision(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn record_timeline(input: TimelineEventInput) -> Result<(), String> {
    record_timeline_event(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_timeline_page(input: TimelinePageInput) -> Result<TimelinePage, String> {
    list_timeline_events(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn archive_timeline_events(input: TimelineArchiveInput) -> Result<TimelineArchiveResult, String> {
    archive_old_timeline_events(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_plan(input: SavePlanInput) -> Result<PlanRecord, String> {
    save_plan(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn update_project_plan_status(input: PlanStatusInput) -> Result<PlanRecord, String> {
    update_plan_status(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn list_project_plans(project_path: String) -> Result<Vec<PlanRecord>, String> {
    list_plans(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_plan_summary(project_path: String) -> Result<PlanSummary, String> {
    plan_summary(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_project_preview_settings(input: PreviewProjectInput) -> Result<PreviewSettings, String> {
    get_preview_settings(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_preview_url(input: PreviewUrlInput) -> Result<PreviewSettings, String> {
    save_preview_url(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn clear_project_preview_url(input: PreviewProjectInput) -> Result<PreviewSettings, String> {
    clear_preview_url(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn detect_project_preview(input: PreviewProjectInput) -> Result<PreviewDetectionResult, String> {
    detect_preview(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn record_project_preview_opened(input: PreviewUrlInput) -> Result<(), String> {
    record_preview_opened(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn record_project_preview_refreshed(input: PreviewUrlInput) -> Result<(), String> {
    record_preview_refreshed(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn open_project_preview_external(input: PreviewUrlInput) -> Result<(), String> {
    open_preview_external(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_file_operation_summary(project_path: String) -> Result<FileOperationSummary, String> {
    file_operation_summary(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_git_status(input: GitProjectInput) -> Result<GitStatus, String> {
    git_status(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_git_diff(input: GitFileInput) -> Result<GitDiffResult, String> {
    git_diff(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn initialize_git_repo(input: GitProjectInput) -> Result<GitStatus, String> {
    git_init(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn create_git_branch(input: GitBranchInput) -> Result<GitStatus, String> {
    git_create_branch(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn checkout_git_branch(input: GitBranchInput) -> Result<GitStatus, String> {
    git_checkout_branch(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn commit_git_changes(input: GitCommitInput) -> Result<GitStatus, String> {
    git_commit(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn restore_git_file(input: GitFileInput) -> Result<GitStatus, String> {
    git_restore_file(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn file_read(input: FilePathInput) -> Result<FileTextResult, String> {
    read_file(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn file_write(input: FileWriteInput) -> Result<SnapshotMetadata, String> {
    write_file(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn file_edit(input: FileEditInput) -> Result<SnapshotMetadata, String> {
    edit_file(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn file_create(input: FileWriteInput) -> Result<SnapshotMetadata, String> {
    create_file(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn folder_create(input: FolderCreateInput) -> Result<SnapshotMetadata, String> {
    create_folder(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn file_delete(input: FilePathInput) -> Result<SnapshotMetadata, String> {
    delete_file(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn files_list(project_path: String) -> Result<FileListResult, String> {
    list_files(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn files_search(input: FileSearchInput) -> Result<Vec<FileSearchMatch>, String> {
    search_files(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn list_snapshots(project_path: String) -> Result<Vec<SnapshotMetadata>, String> {
    snapshot_list(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn list_backups(project_path: String) -> Result<Vec<BackupMetadata>, String> {
    backup_list(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_snapshot_file(input: SnapshotIdInput) -> Result<FileTextResult, String> {
    snapshot_file(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn restore_project_snapshot(input: SnapshotIdInput) -> Result<SnapshotMetadata, String> {
    restore_snapshot(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn restore_project_backup(input: BackupIdInput) -> Result<BackupMetadata, String> {
    restore_backup(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn delete_project_backup(input: BackupIdInput) -> Result<Vec<BackupMetadata>, String> {
    delete_backup(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn save_project_task(input: TaskInput) -> Result<TaskState, String> {
    save_task(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn move_project_task(input: TaskMoveInput) -> Result<TaskState, String> {
    move_task(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn delete_project_task(input: TaskDeleteInput) -> Result<TaskState, String> {
    delete_task(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn select_project_folder(title: String) -> Result<Option<String>, String> {
    pick_folder(&title).map_err(|error| error.to_string())
}

#[tauri::command]
fn select_template_zip(title: String) -> Result<Option<String>, String> {
    pick_zip_file(&title).map_err(|error| error.to_string())
}

#[tauri::command]
fn select_plugin_zip(title: String) -> Result<Option<String>, String> {
    pick_zip_file(&title).map_err(|error| error.to_string())
}

#[tauri::command]
fn select_vscode_cli(title: String) -> Result<Option<String>, String> {
    pick_any_file(&title).map_err(|error| error.to_string())
}

#[tauri::command]
fn create_template_project(input: TemplateProjectInput) -> Result<TemplateProjectResult, String> {
    create_project_from_template(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_project_file_tree(project_path: String) -> Result<FileExplorerState, String> {
    get_file_explorer_state(project_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_project_folder_node(
    input: ExplorerPathInput,
) -> Result<file_explorer_service::FileNode, String> {
    get_folder_node(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn get_vscode_status(input: Option<VsCodeStatusInput>) -> VsCodeStatus {
    get_vs_code_status(input)
}

#[tauri::command]
fn test_vscode_cli(input: VsCodeStatusInput) -> VsCodeStatus {
    get_vs_code_status(Some(input))
}

#[tauri::command]
fn get_vscode_integration(
    project_path: String,
    vscode_cli_path: Option<String>,
) -> Result<VsCodeIntegrationState, String> {
    get_vs_code_integration_state(project_path, vscode_cli_path).map_err(|error| error.to_string())
}

#[tauri::command]
fn open_project_vscode(input: ExplorerProjectInput) -> Result<(), String> {
    open_project_in_vs_code(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn open_file_vscode(input: ExplorerPathInput) -> Result<(), String> {
    open_file_in_vs_code(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn open_file_line_vscode(input: ExplorerLineInput) -> Result<(), String> {
    open_file_at_line_in_vs_code(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn open_vscode_terminal(input: ExplorerProjectInput) -> Result<(), String> {
    open_vs_code_terminal(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn reveal_in_windows_explorer(input: ExplorerPathInput) -> Result<(), String> {
    reveal_path_in_windows_explorer(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn auto_detect_model_provider() -> Result<ConnectionResult, String> {
    auto_detect_provider().map_err(|error| error.to_string())
}

#[tauri::command]
fn test_model_provider(provider: ModelProviderInput) -> Result<ConnectionResult, String> {
    test_provider_connection(provider).map_err(|error| error.to_string())
}

#[tauri::command]
fn send_model_chat(input: ChatCompletionInput) -> Result<ChatCompletionResult, String> {
    chat_completion(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn record_explorer_action(input: ExplorerActionInput) -> Result<(), String> {
    record_file_explorer_action(input).map_err(|error| error.to_string())
}

#[tauri::command]
fn record_copied_file_path(input: ExplorerPathInput) -> Result<(), String> {
    record_path_copied(input).map_err(|error| error.to_string())
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            if let Err(error) = initialize_app_data(app.handle()) {
                eprintln!("SKP startup initialization warning: {error}");
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            auto_detect_model_provider,
            accept_project_code_review,
            apply_project_documentation_update,
            archive_timeline_events,
            cancel_project_command,
            check_controlled_command_policy,
            check_project_permission,
            cleanup_project_backups,
            create_project_code_review,
            delete_project_backup,
            delete_project_task,
            delete_project_custom_agent,
            delete_project_docker_profile,
            export_project_custom_agent,
            export_skp_diagnostics,
            file_create,
            file_delete,
            file_edit,
            file_read,
            file_write,
            files_list,
            files_search,
            folder_create,
            generate_project_documentation_update,
            generate_project_bootstrap_request,
            get_framework_bootstrap_registry,
            get_agent_state,
            get_agent_run_summary,
            get_app_data_status,
            get_benchmark_state,
            get_code_review_state,
            get_debug_report_state,
            get_documentation_health,
            get_docker_state,
            get_environment_setup_state,
            get_file_operation_summary,
            get_git_diff,
            get_git_status,
            get_plan_summary,
            get_performance_metrics,
            get_plugin_state,
            get_project_preview_settings,
            get_project_update_settings,
            get_project_voice_settings,
            get_project_dependency_state,
            get_project_file_tree,
            get_project_folder_node,
            get_memory_file,
            get_memory_state,
            get_project_memory_context,
            get_snapshot_file,
            get_task_state,
            get_task_execution_context,
            get_timeline_page,
            get_vscode_status,
            get_release_info,
            get_vscode_integration,
            detect_framework_project,
            initialize_project,
            initialize_git_repo,
            list_backups,
            list_project_plans,
            list_snapshots,
            move_project_task,
            open_file_line_vscode,
            open_file_vscode,
            open_project_code_review,
            open_project_update_release,
            open_project_vscode,
            open_skp_app_data_folder,
            open_vscode_terminal,
            create_git_branch,
            create_project_env_from_example,
            create_template_project,
            checkout_git_branch,
            commit_git_changes,
            record_explorer_action,
            record_copied_file_path,
            record_project_approval_decision,
            record_project_agent_response,
            record_project_docker_event,
            record_project_plugin_event,
            record_project_preview_opened,
            record_project_preview_refreshed,
            record_timeline,
            rescan_project_toolchains,
            reveal_in_windows_explorer,
            rescan_environment,
            rescan_environment_optimized,
            restore_project_backup,
            restore_project_code_review,
            restore_project_snapshot,
            restore_git_file,
            reject_project_code_review,
            route_project_agent,
            run_project_bootstrap,
            import_project_custom_agent,
            set_project_custom_agent_enabled,
            set_project_plugin_enabled,
            set_project_active_docker_profile,
            execute_project_command,
            install_project_plugin,
            install_project_missing_dependencies,
            save_project_agent_settings,
            save_project_agent_run_log,
            save_project_benchmark_run,
            save_project_custom_agent,
            save_project_debug_report,
            save_project_docker_profile,
            save_project_memory_file,
            save_project_plan,
            save_project_preview_url,
            save_project_update_settings,
            save_project_voice_settings,
            save_project_task,
            save_project_task_execution_log,
            send_model_chat,
            search_project_memory,
            test_model_provider,
            validate_workspace_target_path,
            verify_project_bootstrap_tools,
            validate_project_with_commands,
            update_project_debug_report_status,
            update_project_plan_status,
            clear_project_preview_url,
            detect_project_preview,
            delete_project_plugin,
            open_project_preview_external,
            select_project_folder,
            select_plugin_zip,
            select_vscode_cli,
            select_template_zip,
            test_vscode_cli
        ])
        .run(tauri::generate_context!())
        .expect("failed to run SKP desktop app");
}
