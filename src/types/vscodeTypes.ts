export type VsCodeStatus = {
  isAvailable: boolean;
  cliPath: string | null;
  detectionSource: "Found in PATH" | "Found in default install path" | "Found by manual path" | "Not found" | string;
  version: string | null;
  setupInstructions: string[];
};

export type VsCodeIntegrationState = {
  status: VsCodeStatus;
  projectPath: string;
  recentFiles: string[];
};
