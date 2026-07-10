import type { AppSettings } from "../settings/appSettings";
import type { UpdateSettings } from "./updateTypes";
import type { VoiceSettings } from "./voiceTypes";

export type SettingsExportBundle = {
  version: 1;
  exportedAt: string;
  appSettings: AppSettings;
  voiceSettings: VoiceSettings;
  updateSettings: UpdateSettings;
  apiKeysIncluded: boolean;
};

export type SettingsImportPreview = {
  bundle: SettingsExportBundle;
  warnings: string[];
};
