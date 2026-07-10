import { invoke } from "@tauri-apps/api/core";
import type {
  BootstrapCommandPlan,
  BootstrapProjectType,
  BootstrapRegistryEntry,
  BootstrapRunResult,
  ProjectInitializationDetection,
  ToolchainStatus,
} from "../types/projectBootstrapTypes";
import { getProjectDependencyState } from "./commandRunnerService";
import { getEnvironmentSetupState } from "./environmentConfigService";

const protectedFrameworkRoots = [
  "app",
  "api",
  "components",
  "config",
  "controllers",
  "database",
  "lib",
  "models",
  "pages",
  "public",
  "resources",
  "routes",
  "server",
  "src",
  "views",
];

export function getFrameworkBootstrapRegistry() {
  return invoke<BootstrapRegistryEntry[]>("get_framework_bootstrap_registry");
}

export function detectFrameworkProject(projectPath: string) {
  return invoke<ProjectInitializationDetection>("detect_framework_project", {
    projectPath,
  });
}

export function verifyProjectBootstrapTools(
  projectPath: string,
  projectType: BootstrapProjectType,
  projectName?: string,
) {
  return invoke<ToolchainStatus[]>("verify_project_bootstrap_tools", {
    input: { projectPath, projectType, projectName },
  });
}

export function generateProjectBootstrapRequest(
  projectPath: string,
  projectType: BootstrapProjectType,
  projectName?: string,
) {
  return invoke<BootstrapCommandPlan>("generate_project_bootstrap_request", {
    input: { projectPath, projectType, projectName },
  });
}

export function runProjectBootstrap(
  projectPath: string,
  projectType: BootstrapProjectType,
  projectName: string | undefined,
  installDependencies: boolean,
) {
  return invoke<BootstrapRunResult>("run_project_bootstrap", {
    input: { projectPath, projectType, projectName, installDependencies },
  });
}

export async function assertFrameworkReadyForGeneratedPath(
  projectPath: string,
  targetPath: string,
) {
  const normalized = targetPath.replace(/\\/g, "/").replace(/^\/+/, "");
  const firstSegment = normalized.split("/")[0];
  if (!protectedFrameworkRoots.includes(firstSegment)) {
    return;
  }

  const detection = await detectFrameworkProject(projectPath);
  if (!detection.initialized) {
    throw new Error(
      [
        "This workspace is not a valid initialized framework project yet.",
        `SKP blocked creation under "${firstSegment}/" because agents must not imitate framework base folders.`,
        "Generate a project bootstrap request, verify required tools, run the official framework initializer, install dependencies through the Controlled Command Runner, validate the project, and run the environment analyzer first.",
      ].join(" "),
    );
  }

  const dependencyState = await getProjectDependencyState(projectPath);
  if (dependencyState.status === "Dependencies Missing") {
    throw new Error(
      [
        "This framework project is initialized, but dependencies are missing.",
        "SKP blocked framework-dependent file generation until dependencies are installed and the project is validated.",
        `Missing: ${dependencyState.missingDependencies.join(", ") || "unknown"}.`,
        "Request the structured install_dependencies tool or request_command with category dependency_install through the Controlled Command Runner. Do not use raw shell strings or silently install packages.",
      ].join(" "),
    );
  }

  const readiness = await getEnvironmentSetupState(projectPath);
  if (
    readiness.readiness.status !== "Ready" &&
    readiness.readiness.status !== "Ready with Warnings"
  ) {
    throw new Error(
      [
        "Project Readiness check failed.",
        JSON.stringify({
          status: "blocked",
          reason: "project_not_ready",
          blockers: readiness.readiness.blockers,
          recommendedAction: "open_environment_setup",
        }),
        "Resolve Project Setup before creating framework-dependent application files.",
      ].join(" "),
    );
  }
}
