import { invoke } from "@tauri-apps/api/core";
import type { PreviewDetectionResult, PreviewSettings } from "../types/previewTypes";

export function getPreviewSettings(projectPath: string) {
  return invoke<PreviewSettings>("get_project_preview_settings", {
    input: { projectPath },
  });
}

export function savePreviewUrl(projectPath: string, url: string) {
  return invoke<PreviewSettings>("save_project_preview_url", {
    input: { projectPath, url },
  });
}

export function clearPreviewUrl(projectPath: string) {
  return invoke<PreviewSettings>("clear_project_preview_url", {
    input: { projectPath },
  });
}

export function detectPreview(projectPath: string) {
  return invoke<PreviewDetectionResult>("detect_project_preview", {
    input: { projectPath },
  });
}

export function recordPreviewOpened(projectPath: string, url: string) {
  return invoke<void>("record_project_preview_opened", {
    input: { projectPath, url },
  });
}

export function recordPreviewRefreshed(projectPath: string, url: string) {
  return invoke<void>("record_project_preview_refreshed", {
    input: { projectPath, url },
  });
}

export function openPreviewExternal(projectPath: string, url: string) {
  return invoke<void>("open_project_preview_external", {
    input: { projectPath, url },
  });
}
