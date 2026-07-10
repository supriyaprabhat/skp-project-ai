export const providerTypes = [
  "Ollama",
  "LM Studio",
  "OpenAI Compatible",
  "Custom Endpoint",
] as const;

export const accessModes = ["Full Control", "Default Access", "Auto Review"] as const;
export const runtimeModes = ["Real System", "Docker Sandbox", "Ask Every Time"] as const;
export const appearanceModes = ["Dark", "Light", "System"] as const;

export type ProviderType = (typeof providerTypes)[number];
export type AccessMode = (typeof accessModes)[number];
export type RuntimeMode = (typeof runtimeModes)[number];
export type AppearanceMode = (typeof appearanceModes)[number];

export const providerDefaultBaseUrls: Record<ProviderType, string> = {
  Ollama: "http://localhost:11434/v1",
  "LM Studio": "http://localhost:1234/v1",
  "OpenAI Compatible": "",
  "Custom Endpoint": "",
};

export type AppSettings = {
  general: {
    appName: "SKP";
    defaultProjectLocation: string;
    autoOpenLastProject: boolean;
  };
  modelProvider: {
    providerType: ProviderType;
    baseUrl: string;
    apiKey: string;
    defaultModel: string;
    temperature: number;
    maxTokens: number;
    contextLength: number;
    streamResponse: boolean;
  };
  accessMode: AccessMode;
  runtimeMode: RuntimeMode;
  appearance: AppearanceMode;
  vscodeCliPath: string;
  automation: {
    autoCommitAfterApprovedTask: boolean;
    autoUpdateDocumentationAfterSuccessfulTask: boolean;
  };
  performance: {
    maxScanDepth: number;
    maxFilesToScan: number;
    chatContextLimit: number;
    timelinePageSize: number;
    snapshotRetentionDays: number;
    enableCaching: boolean;
  };
  orchestration: {
    maxAgentLoops: number;
    maxToolCalls: number;
    maxFileChanges: number;
    timeoutSeconds: number;
  };
  commands: {
    allowAutomaticValidationCommands: boolean;
    allowAutomaticLowRiskCommands: boolean;
    alwaysApproveDependencyInstallation: boolean;
    alwaysApproveGitCommands: boolean;
    defaultCommandTimeout: number;
    maximumConcurrentProcesses: number;
    trustedExecutables: Record<string, string>;
  };
};

export type SettingsErrors = Partial<Record<string, string>>;

export const defaultSettings: AppSettings = {
  general: {
    appName: "SKP",
    defaultProjectLocation: "",
    autoOpenLastProject: false,
  },
  modelProvider: {
    providerType: "Ollama",
    baseUrl: providerDefaultBaseUrls.Ollama,
    apiKey: "",
    defaultModel: "",
    temperature: 0.7,
    maxTokens: 2048,
    contextLength: 4096,
    streamResponse: true,
  },
  accessMode: "Default Access",
  runtimeMode: "Real System",
  appearance: "Dark",
  vscodeCliPath: "",
  automation: {
    autoCommitAfterApprovedTask: false,
    autoUpdateDocumentationAfterSuccessfulTask: false,
  },
  performance: {
    maxScanDepth: 8,
    maxFilesToScan: 20000,
    chatContextLimit: 12,
    timelinePageSize: 100,
    snapshotRetentionDays: 30,
    enableCaching: true,
  },
  orchestration: {
    maxAgentLoops: 6,
    maxToolCalls: 20,
    maxFileChanges: 12,
    timeoutSeconds: 180,
  },
  commands: {
    allowAutomaticValidationCommands: true,
    allowAutomaticLowRiskCommands: false,
    alwaysApproveDependencyInstallation: true,
    alwaysApproveGitCommands: true,
    defaultCommandTimeout: 900,
    maximumConcurrentProcesses: 2,
    trustedExecutables: {},
  },
};

export function validateSettings(settings: AppSettings): SettingsErrors {
  const errors: SettingsErrors = {};
  const baseUrl = settings.modelProvider.baseUrl.trim();

  if (!baseUrl) {
    errors.baseUrl = "Base URL is required.";
  }

  if (
    !Number.isFinite(settings.modelProvider.temperature) ||
    settings.modelProvider.temperature < 0 ||
    settings.modelProvider.temperature > 2
  ) {
    errors.temperature = "Temperature must be between 0 and 2.";
  }

  if (
    !Number.isFinite(settings.modelProvider.maxTokens) ||
    settings.modelProvider.maxTokens <= 0
  ) {
    errors.maxTokens = "Max tokens must be positive.";
  }

  if (
    !Number.isFinite(settings.modelProvider.contextLength) ||
    settings.modelProvider.contextLength <= 0
  ) {
    errors.contextLength = "Context length must be positive.";
  }

  if (!Number.isFinite(settings.performance.maxScanDepth) || settings.performance.maxScanDepth <= 0) {
    errors.maxScanDepth = "Max scan depth must be positive.";
  }
  if (
    !Number.isFinite(settings.performance.maxFilesToScan) ||
    settings.performance.maxFilesToScan <= 0
  ) {
    errors.maxFilesToScan = "Max files to scan must be positive.";
  }
  if (
    !Number.isFinite(settings.performance.chatContextLimit) ||
    settings.performance.chatContextLimit <= 0
  ) {
    errors.chatContextLimit = "Chat context limit must be positive.";
  }
  if (
    !Number.isFinite(settings.performance.timelinePageSize) ||
    settings.performance.timelinePageSize <= 0
  ) {
    errors.timelinePageSize = "Timeline page size must be positive.";
  }
  if (
    !Number.isFinite(settings.performance.snapshotRetentionDays) ||
    settings.performance.snapshotRetentionDays <= 0
  ) {
    errors.snapshotRetentionDays = "Snapshot retention days must be positive.";
  }

  if (!Number.isFinite(settings.orchestration.maxAgentLoops) || settings.orchestration.maxAgentLoops <= 0) {
    errors.maxAgentLoops = "Max agent loops must be positive.";
  }
  if (!Number.isFinite(settings.orchestration.maxToolCalls) || settings.orchestration.maxToolCalls <= 0) {
    errors.maxToolCalls = "Max tool calls must be positive.";
  }
  if (!Number.isFinite(settings.orchestration.maxFileChanges) || settings.orchestration.maxFileChanges <= 0) {
    errors.maxFileChanges = "Max file changes must be positive.";
  }
  if (!Number.isFinite(settings.orchestration.timeoutSeconds) || settings.orchestration.timeoutSeconds <= 0) {
    errors.timeoutSeconds = "Workflow timeout must be positive.";
  }
  if (!Number.isFinite(settings.commands.defaultCommandTimeout) || settings.commands.defaultCommandTimeout <= 0) {
    errors.defaultCommandTimeout = "Default command timeout must be positive.";
  }
  if (!Number.isFinite(settings.commands.maximumConcurrentProcesses) || settings.commands.maximumConcurrentProcesses <= 0) {
    errors.maximumConcurrentProcesses = "Maximum concurrent processes must be positive.";
  }

  return errors;
}

export function hasSettingsErrors(errors: SettingsErrors) {
  return Object.keys(errors).length > 0;
}
