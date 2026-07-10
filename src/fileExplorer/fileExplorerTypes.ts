export type FileNode = {
  name: string;
  path: string;
  relativePath: string;
  isDirectory: boolean;
  children: FileNode[];
  childrenLoaded: boolean;
};

export type VsCodeStatus = {
  isAvailable: boolean;
  cliPath: string | null;
  detectionSource: string;
  version: string | null;
  setupInstructions: string[];
};

export type FileExplorerState = {
  root: FileNode;
  ignoredDirectories: string[];
  vsCode: VsCodeStatus;
};
