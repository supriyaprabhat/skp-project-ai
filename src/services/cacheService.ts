import type { EnvironmentReport } from "../environment/environmentTypes";

const environmentCachePrefix = "skp.cache.environment.v1:";

export type EnvironmentCacheEntry = {
  report: EnvironmentReport;
  settingsHash: string;
  savedAt: number;
};

export function loadEnvironmentCache(projectPath: string, settingsHash: string) {
  try {
    const raw = window.localStorage.getItem(environmentCachePrefix + projectPath);
    if (!raw) {
      return null;
    }
    const entry = JSON.parse(raw) as EnvironmentCacheEntry;
    return entry.settingsHash === settingsHash ? entry.report : null;
  } catch {
    return null;
  }
}

export function saveEnvironmentCache(
  projectPath: string,
  settingsHash: string,
  report: EnvironmentReport,
) {
  window.localStorage.setItem(
    environmentCachePrefix + projectPath,
    JSON.stringify({ report, settingsHash, savedAt: Date.now() } satisfies EnvironmentCacheEntry),
  );
}

export function performanceSettingsHash(settings: {
  maxScanDepth: number;
  maxFilesToScan: number;
}) {
  return `${settings.maxScanDepth}:${settings.maxFilesToScan}`;
}
