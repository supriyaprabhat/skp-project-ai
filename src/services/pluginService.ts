import { invoke } from "@tauri-apps/api/core";
import type { PluginMetadata, PluginSourceType, PluginState } from "../types/pluginTypes";

export function getPluginState(projectPath: string) {
  return invoke<PluginState>("get_plugin_state", {
    input: { projectPath },
  });
}

export function installPlugin(
  projectPath: string,
  sourceType: PluginSourceType,
  sourcePath: string,
  metadata: PluginMetadata,
) {
  return invoke<PluginState>("install_project_plugin", {
    input: { projectPath, sourceType, sourcePath, metadata },
  });
}

export function setPluginEnabled(
  projectPath: string,
  pluginId: string,
  enabled: boolean,
) {
  return invoke<PluginState>("set_project_plugin_enabled", {
    input: { projectPath, pluginId, enabled },
  });
}

export function deletePlugin(projectPath: string, pluginId: string) {
  return invoke<PluginState>("delete_project_plugin", {
    input: { projectPath, pluginId },
  });
}

export function recordPluginEvent(
  projectPath: string,
  eventType: string,
  summary: string,
) {
  return invoke<void>("record_project_plugin_event", {
    input: { projectPath, eventType, summary },
  });
}
