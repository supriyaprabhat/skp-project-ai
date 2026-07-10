export type ReleaseInfo = {
  appName: string;
  productName: string;
  description: string;
  publisher: string;
  identifier: string;
  version: string;
  releaseChannel: string;
  releaseName: string;
  buildProfile: string;
  licenseStatus: string;
  copyright: string;
  buildDate: string;
  platform: string;
  architecture: string;
  tauriVersion: string;
  frontendVersion: string;
  rustVersion: string;
};

export type AppDataStatus = {
  appDataDir: string;
  initializedDirs: string[];
  missingResources: string[];
  warnings: string[];
};

export type DiagnosticsExport = {
  exportPath: string;
  generatedAt: string;
};
