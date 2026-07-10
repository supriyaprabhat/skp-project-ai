import type { ProjectMetadata, WorkspaceState } from "./projectTypes";

const storageKey = "skp.workspace-state.v1";
const maxRecentProjects = 8;

const emptyWorkspaceState: WorkspaceState = {
  currentProject: null,
  recentProjects: [],
};

export function loadWorkspaceState(): WorkspaceState {
  if (typeof window === "undefined") {
    return emptyWorkspaceState;
  }

  const saved = window.localStorage.getItem(storageKey);

  if (!saved) {
    return emptyWorkspaceState;
  }

  try {
    return normalizeWorkspaceState(JSON.parse(saved));
  } catch {
    return emptyWorkspaceState;
  }
}

export function saveOpenedProject(project: ProjectMetadata): WorkspaceState {
  const current = loadWorkspaceState();
  const recentProjects = [
    project,
    ...current.recentProjects.filter((item) => item.path !== project.path),
  ].slice(0, maxRecentProjects);
  const nextState = { currentProject: project, recentProjects };

  window.localStorage.setItem(storageKey, JSON.stringify(nextState));
  return nextState;
}

function normalizeWorkspaceState(value: unknown): WorkspaceState {
  if (!isRecord(value)) {
    return emptyWorkspaceState;
  }

  const recentProjects = Array.isArray(value.recentProjects)
    ? value.recentProjects.filter(isProjectMetadata)
    : [];
  const currentProject = isProjectMetadata(value.currentProject)
    ? value.currentProject
    : null;

  return { currentProject, recentProjects };
}

function isProjectMetadata(value: unknown): value is ProjectMetadata {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.path === "string" &&
    typeof value.createdAt === "string" &&
    typeof value.openedAt === "string" &&
    typeof value.lastOpenedAt === "string"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
