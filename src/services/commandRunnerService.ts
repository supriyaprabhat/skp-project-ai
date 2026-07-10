import { invoke } from "@tauri-apps/api/core";
import type {
  CommandPolicyResult,
  ControlledCommandRequest,
  ControlledCommandResult,
  DependencyState,
  ProjectValidationResult,
  ResolvedExecutable,
} from "../types/commandTypes";

export function checkControlledCommandPolicy(request: ControlledCommandRequest) {
  return invoke<CommandPolicyResult>("check_controlled_command_policy", { input: request });
}

export function executeProjectCommand(request: ControlledCommandRequest) {
  return invoke<ControlledCommandResult>("execute_project_command", { input: request });
}

export function cancelProjectCommand(commandId: string) {
  return invoke<void>("cancel_project_command", { input: { commandId } });
}

export function rescanProjectToolchains() {
  return invoke<ResolvedExecutable[]>("rescan_project_toolchains");
}

export function getProjectDependencyState(projectPath: string) {
  return invoke<DependencyState>("get_project_dependency_state", {
    input: { projectPath },
  });
}

export function installProjectMissingDependencies(projectPath: string) {
  return invoke<ControlledCommandResult[]>("install_project_missing_dependencies", {
    input: { projectPath },
  });
}

export function validateProjectWithCommands(projectPath: string) {
  return invoke<ProjectValidationResult>("validate_project_with_commands", {
    input: { projectPath },
  });
}

export function commandPreview(request: ControlledCommandRequest) {
  return [request.executable, ...request.arguments]
    .map((part) => (part.includes(" ") ? `"${part}"` : part))
    .join(" ");
}
