import { invoke } from "@tauri-apps/api/core";
import type { UpdateSettings, UpdateState } from "../types/updateTypes";
import { currentAppVersion, emptyUpdateState } from "../types/updateTypes";
import { isNewerVersion, parseUpdateMetadata } from "./updateMetadataParser";

const stateKey = "skp.update-state.v1";

export function getProjectUpdateSettings(projectPath: string) {
  return invoke<UpdateSettings>("get_project_update_settings", {
    input: { projectPath },
  });
}

export function saveProjectUpdateSettings(projectPath: string, settings: UpdateSettings) {
  return invoke<UpdateSettings>("save_project_update_settings", {
    input: { projectPath, settings },
  });
}

export function openProjectUpdateRelease(projectPath: string, url: string) {
  return invoke<void>("open_project_update_release", {
    input: { projectPath, url },
  });
}

export function loadUpdateState(): UpdateState {
  if (typeof window === "undefined") {
    return emptyUpdateState;
  }
  try {
    const saved = window.localStorage.getItem(stateKey);
    return saved ? normalizeState(JSON.parse(saved)) : emptyUpdateState;
  } catch {
    return emptyUpdateState;
  }
}

export function saveUpdateState(state: UpdateState) {
  window.localStorage.setItem(stateKey, JSON.stringify(state));
  return state;
}

export async function checkForUpdates(settings: UpdateSettings, skippedVersions: string[]) {
  const metadata = parseUpdateMetadata(await loadMetadata(settings), settings.channel);
  const newer = isNewerVersion(metadata.latestVersion, currentAppVersion);
  const skipped = skippedVersions.includes(metadata.latestVersion);
  return {
    currentVersion: currentAppVersion,
    latestAvailableVersion: metadata.latestVersion,
    updateAvailable: newer && !skipped,
    lastCheckedAt: timestamp(),
    channel: settings.channel,
    status: newer ? (skipped ? "skipped" : "available") : "current",
    error: null,
    metadata,
    skippedVersions,
  } satisfies UpdateState;
}

export function markVersionSkipped(state: UpdateState) {
  if (!state.latestAvailableVersion) {
    return state;
  }
  const skippedVersions = Array.from(
    new Set([...state.skippedVersions, state.latestAvailableVersion]),
  );
  return saveUpdateState({
    ...state,
    updateAvailable: false,
    status: "skipped",
    skippedVersions,
  });
}

async function loadMetadata(settings: UpdateSettings) {
  if (settings.metadataUrl.trim()) {
    const response = await fetch(settings.metadataUrl.trim(), {
      cache: "no-store",
    });
    if (!response.ok) {
      throw new Error(`Update metadata request failed with HTTP ${response.status}.`);
    }
    return response.text();
  }
  if (settings.manualMetadataJson.trim()) {
    return settings.manualMetadataJson;
  }
  throw new Error("Configure a metadata URL or paste manual update metadata JSON.");
}

function normalizeState(value: unknown): UpdateState {
  if (!value || typeof value !== "object") {
    return emptyUpdateState;
  }
  return {
    ...emptyUpdateState,
    ...(value as Partial<UpdateState>),
    currentVersion: currentAppVersion,
  };
}

function timestamp() {
  return String(Math.floor(Date.now() / 1000));
}
