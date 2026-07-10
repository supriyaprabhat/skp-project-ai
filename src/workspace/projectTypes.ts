export type ProjectMetadata = {
  name: string;
  path: string;
  createdAt: string;
  openedAt: string;
  lastOpenedAt: string;
};

export type ProjectInitializationResult = {
  project: ProjectMetadata;
  alreadyInitialized: boolean;
  message: string;
};

export type WorkspaceState = {
  currentProject: ProjectMetadata | null;
  recentProjects: ProjectMetadata[];
};
