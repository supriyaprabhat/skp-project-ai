import { invoke } from "@tauri-apps/api/core";
import type { VoiceSettings } from "../types/voiceTypes";

export function getVoiceSettings(projectPath: string) {
  return invoke<VoiceSettings>("get_project_voice_settings", {
    input: { projectPath },
  });
}

export function saveVoiceSettings(projectPath: string, settings: VoiceSettings) {
  return invoke<VoiceSettings>("save_project_voice_settings", {
    input: { projectPath, settings },
  });
}
