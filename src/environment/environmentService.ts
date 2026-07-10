import { invoke } from "@tauri-apps/api/core";
import type { EnvironmentReport } from "./environmentTypes";
import type { AppSettings } from "../settings/appSettings";

export function rescanEnvironment(projectPath: string) {
  return invoke<EnvironmentReport>("rescan_environment", { projectPath });
}

export function rescanEnvironmentOptimized(
  projectPath: string,
  performance: AppSettings["performance"],
) {
  return invoke<EnvironmentReport>("rescan_environment_optimized", {
    input: {
      projectPath,
      maxScanDepth: performance.maxScanDepth,
      maxFilesToScan: performance.maxFilesToScan,
    },
  });
}
