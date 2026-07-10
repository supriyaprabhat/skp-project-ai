import { invoke } from "@tauri-apps/api/core";
import type { EnvironmentSetupState, ReadinessBlock } from "../types/projectReadinessTypes";

export function getEnvironmentSetupState(projectPath: string) {
  return invoke<EnvironmentSetupState>("get_environment_setup_state", {
    input: { projectPath },
  });
}

export function createEnvFromExample(projectPath: string) {
  return invoke<EnvironmentSetupState>("create_project_env_from_example", {
    input: { projectPath },
  });
}

export async function assertProjectReadyForModuleDevelopment(projectPath: string) {
  const state = await getEnvironmentSetupState(projectPath);
  if (state.readiness.status === "Ready" || state.readiness.status === "Ready with Warnings") {
    return state;
  }
  const block: ReadinessBlock = {
    status: "blocked",
    reason: "project_not_ready",
    blockers: state.readiness.blockers,
    recommendedAction: "open_environment_setup",
  };
  throw new Error(
    [
      "Project Readiness check failed.",
      JSON.stringify(block),
      "Open Project Setup to resolve bootstrap, dependency, environment, database, and validation blockers before module development.",
    ].join(" "),
  );
}
