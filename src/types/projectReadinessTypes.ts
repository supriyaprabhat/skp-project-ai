export type EnvFileStatus = {
  path: string;
  exists: boolean;
  readable: boolean;
  writable: boolean;
  lastModified: string | null;
  variableCount: number;
  missingComparedWithExample: string[];
  extraVariables: string[];
  validationStatus: string;
};

export type EnvironmentVariableStatus = {
  key: string;
  source: string;
  required: boolean;
  sensitive: boolean;
  category: string;
  description: string;
  defaultValue: string | null;
  validationType: string;
  status: "missing" | "valid" | "invalid" | "placeholder";
  maskedValue: string;
};

export type DatabaseConfigStatus = {
  detectedDriver: string | null;
  hostConfigured: boolean;
  portConfigured: boolean;
  databaseConfigured: boolean;
  credentialsConfigured: boolean;
  connectionStatus: string;
  migrationStatus: string;
  readinessStatus: string;
};

export type ProjectReadiness = {
  status:
    | "Not Initialized"
    | "Needs Configuration"
    | "Missing Dependencies"
    | "Database Setup Required"
    | "Validation Required"
    | "Ready"
    | "Ready with Warnings"
    | "Failed";
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  checkedAt: string;
};

export type EnvironmentSetupState = {
  envFiles: EnvFileStatus[];
  variables: EnvironmentVariableStatus[];
  database: DatabaseConfigStatus;
  readiness: ProjectReadiness;
};

export type ReadinessBlock = {
  status: "blocked";
  reason: "project_not_ready";
  blockers: string[];
  recommendedAction: "open_environment_setup";
};
