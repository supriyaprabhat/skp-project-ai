import type { AppSettings } from "../settings/appSettings";
import type { ControlledCommandRequest } from "../types/commandTypes";

export function commandRequiresApproval(
  settings: AppSettings,
  request: ControlledCommandRequest,
) {
  if (settings.accessMode === "Auto Review") {
    return true;
  }
  if (settings.accessMode === "Default Access") {
    return request.category !== "validation" || !settings.commands.allowAutomaticValidationCommands;
  }
  if (request.riskLevel !== "low") {
    return true;
  }
  if (request.category === "dependency_install") {
    return settings.commands.alwaysApproveDependencyInstallation;
  }
  if (request.category === "git") {
    return settings.commands.alwaysApproveGitCommands;
  }
  return !settings.commands.allowAutomaticLowRiskCommands;
}
