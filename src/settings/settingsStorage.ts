import { defaultSettings, type AppSettings } from "./appSettings";

const storageKey = "skp.app-settings.v1";

export function loadSettings(): AppSettings {
  if (typeof window === "undefined") {
    return defaultSettings;
  }

  const saved = window.localStorage.getItem(storageKey);

  if (!saved) {
    return defaultSettings;
  }

  try {
    return mergeSettings(JSON.parse(saved));
  } catch {
    return defaultSettings;
  }
}

export function saveSettings(settings: AppSettings) {
  window.localStorage.setItem(storageKey, JSON.stringify(settings));
}

export function resetSettings() {
  window.localStorage.removeItem(storageKey);
  return defaultSettings;
}

function mergeSettings(value: unknown): AppSettings {
  if (!isRecord(value)) {
    return defaultSettings;
  }

  const general = isRecord(value.general) ? value.general : {};
  const modelProvider = isRecord(value.modelProvider) ? value.modelProvider : {};
  const automation = isRecord(value.automation) ? value.automation : {};
  const performance = isRecord(value.performance) ? value.performance : {};
  const orchestration = isRecord(value.orchestration) ? value.orchestration : {};
  const commands = isRecord(value.commands) ? value.commands : {};

  return {
    ...defaultSettings,
    ...value,
    vscodeCliPath:
      typeof value.vscodeCliPath === "string"
        ? value.vscodeCliPath
        : defaultSettings.vscodeCliPath,
    general: {
      ...defaultSettings.general,
      ...general,
      appName: "SKP",
    },
    modelProvider: {
      ...defaultSettings.modelProvider,
      ...modelProvider,
      temperature: toNumber(
        modelProvider.temperature,
        defaultSettings.modelProvider.temperature,
      ),
      maxTokens: toNumber(modelProvider.maxTokens, defaultSettings.modelProvider.maxTokens),
      contextLength: toNumber(
        modelProvider.contextLength,
        defaultSettings.modelProvider.contextLength,
      ),
    },
    automation: {
      ...defaultSettings.automation,
      ...automation,
      autoCommitAfterApprovedTask:
        typeof automation.autoCommitAfterApprovedTask === "boolean"
          ? automation.autoCommitAfterApprovedTask
          : defaultSettings.automation.autoCommitAfterApprovedTask,
      autoUpdateDocumentationAfterSuccessfulTask:
        typeof automation.autoUpdateDocumentationAfterSuccessfulTask === "boolean"
          ? automation.autoUpdateDocumentationAfterSuccessfulTask
          : defaultSettings.automation.autoUpdateDocumentationAfterSuccessfulTask,
    },
    performance: {
      ...defaultSettings.performance,
      ...performance,
      maxScanDepth: toNumber(performance.maxScanDepth, defaultSettings.performance.maxScanDepth),
      maxFilesToScan: toNumber(performance.maxFilesToScan, defaultSettings.performance.maxFilesToScan),
      chatContextLimit: toNumber(
        performance.chatContextLimit,
        defaultSettings.performance.chatContextLimit,
      ),
      timelinePageSize: toNumber(
        performance.timelinePageSize,
        defaultSettings.performance.timelinePageSize,
      ),
      snapshotRetentionDays: toNumber(
        performance.snapshotRetentionDays,
        defaultSettings.performance.snapshotRetentionDays,
      ),
      enableCaching:
        typeof performance.enableCaching === "boolean"
          ? performance.enableCaching
          : defaultSettings.performance.enableCaching,
    },
    orchestration: {
      ...defaultSettings.orchestration,
      ...orchestration,
      maxAgentLoops: toNumber(
        orchestration.maxAgentLoops,
        defaultSettings.orchestration.maxAgentLoops,
      ),
      maxToolCalls: toNumber(
        orchestration.maxToolCalls,
        defaultSettings.orchestration.maxToolCalls,
      ),
      maxFileChanges: toNumber(
        orchestration.maxFileChanges,
        defaultSettings.orchestration.maxFileChanges,
      ),
      timeoutSeconds: toNumber(
        orchestration.timeoutSeconds,
        defaultSettings.orchestration.timeoutSeconds,
      ),
    },
    commands: {
      ...defaultSettings.commands,
      ...commands,
      allowAutomaticValidationCommands:
        typeof commands.allowAutomaticValidationCommands === "boolean"
          ? commands.allowAutomaticValidationCommands
          : defaultSettings.commands.allowAutomaticValidationCommands,
      allowAutomaticLowRiskCommands:
        typeof commands.allowAutomaticLowRiskCommands === "boolean"
          ? commands.allowAutomaticLowRiskCommands
          : defaultSettings.commands.allowAutomaticLowRiskCommands,
      alwaysApproveDependencyInstallation:
        typeof commands.alwaysApproveDependencyInstallation === "boolean"
          ? commands.alwaysApproveDependencyInstallation
          : defaultSettings.commands.alwaysApproveDependencyInstallation,
      alwaysApproveGitCommands:
        typeof commands.alwaysApproveGitCommands === "boolean"
          ? commands.alwaysApproveGitCommands
          : defaultSettings.commands.alwaysApproveGitCommands,
      defaultCommandTimeout: toNumber(
        commands.defaultCommandTimeout,
        defaultSettings.commands.defaultCommandTimeout,
      ),
      maximumConcurrentProcesses: toNumber(
        commands.maximumConcurrentProcesses,
        defaultSettings.commands.maximumConcurrentProcesses,
      ),
      trustedExecutables: isRecord(commands.trustedExecutables)
        ? Object.fromEntries(
            Object.entries(commands.trustedExecutables).filter(
              ([, path]) => typeof path === "string",
            ),
          ) as Record<string, string>
        : defaultSettings.commands.trustedExecutables,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toNumber(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
