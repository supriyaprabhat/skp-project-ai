import { validateSettings, type AppSettings } from "../settings/appSettings";
import type { UpdateSettings } from "../types/updateTypes";
import type { VoiceSettings } from "../types/voiceTypes";
import type { SettingsExportBundle, SettingsImportPreview } from "../types/settingsTransferTypes";

export function exportSettingsBundle(
  appSettings: AppSettings,
  voiceSettings: VoiceSettings,
  updateSettings: UpdateSettings,
  includeApiKeys = false,
) {
  const sanitizedSettings = {
    ...appSettings,
    modelProvider: {
      ...appSettings.modelProvider,
      apiKey: includeApiKeys ? appSettings.modelProvider.apiKey : "",
    },
  };
  const bundle: SettingsExportBundle = {
    version: 1,
    exportedAt: String(Math.floor(Date.now() / 1000)),
    appSettings: sanitizedSettings,
    voiceSettings,
    updateSettings,
    apiKeysIncluded: includeApiKeys,
  };
  return JSON.stringify(bundle, null, 2);
}

export function parseSettingsBundle(rawJson: string): SettingsImportPreview {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error("Settings import JSON is invalid.");
  }
  if (!isBundle(parsed)) {
    throw new Error("Settings import JSON does not match SKP settings format.");
  }

  const errors = validateSettings(parsed.appSettings);
  const warnings = Object.values(errors).filter(Boolean) as string[];
  if (!parsed.apiKeysIncluded) {
    warnings.push("API keys are not included in this export.");
  }
  return { bundle: parsed, warnings };
}

export function applySettingsBundle(
  current: AppSettings,
  preview: SettingsImportPreview,
  overwriteApiKeys: boolean,
) {
  return {
    ...preview.bundle.appSettings,
    modelProvider: {
      ...preview.bundle.appSettings.modelProvider,
      apiKey: overwriteApiKeys
        ? preview.bundle.appSettings.modelProvider.apiKey
        : current.modelProvider.apiKey,
    },
  };
}

function isBundle(value: unknown): value is SettingsExportBundle {
  if (!value || typeof value !== "object") {
    return false;
  }
  const record = value as Record<string, unknown>;
  return record.version === 1 && Boolean(record.appSettings) && Boolean(record.voiceSettings);
}
