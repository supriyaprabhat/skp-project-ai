import {
  getProjectDependencyState,
  installProjectMissingDependencies,
  validateProjectWithCommands,
} from "./commandRunnerService";

export function detectProjectDependencies(projectPath: string) {
  return getProjectDependencyState(projectPath);
}

export function installMissingDependencies(projectPath: string) {
  return installProjectMissingDependencies(projectPath);
}

export function runProjectValidation(projectPath: string) {
  return validateProjectWithCommands(projectPath);
}
