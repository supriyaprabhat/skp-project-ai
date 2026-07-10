export type BootstrapProjectType =
  | "laravel"
  | "node"
  | "react-vite"
  | "flutter"
  | "html"
  | "tailwind"
  | "laravel-saas"
  | "react-dashboard"
  | "crm"
  | "portfolio";

export type BootstrapRegistryEntry = {
  id: BootstrapProjectType;
  label: string;
  requiredTools: string[];
  recommendedTools: string[];
  bootstrapStrategy: string;
  expectedFiles: string[];
  bootstrapCommand: string[];
  dependencyCommand: string[];
  devCommand: string | null;
  buildCommand: string | null;
  testCommand: string | null;
  defaultIgnoredFolders: string[];
};

export type ProjectInitializationDetection = {
  initialized: boolean;
  detectedProjectType: string | null;
  matchedFiles: string[];
  missingFiles: string[];
  message: string;
};

export type ToolchainStatus = {
  tool: string;
  available: boolean;
  version: string | null;
  installHint: string;
};

export type BootstrapCommandPlan = {
  id: string;
  projectType: BootstrapProjectType;
  projectName: string;
  projectPath: string;
  bootstrapStrategy: string;
  createCommand: string;
  dependencyCommand: string;
  validationFiles: string[];
  devCommand: string | null;
  buildCommand: string | null;
  testCommand: string | null;
  warnings: string[];
};

export type BootstrapRunResult = {
  success: boolean;
  plan: BootstrapCommandPlan;
  createOutput: string;
  dependencyOutput: string;
  validation: ProjectInitializationDetection;
};
