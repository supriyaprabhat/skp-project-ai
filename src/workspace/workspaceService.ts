import { invoke } from "@tauri-apps/api/core";
import type { ProjectInitializationResult } from "./projectTypes";

type WorkspaceMode = "open" | "create";

export async function openExistingProject() {
  const selectedPath = await selectProjectFolder("Open Existing Project");

  if (!selectedPath) {
    return null;
  }

  return initializeProject(selectedPath, "open");
}

export async function createNewProject() {
  const selectedPath = await selectProjectFolder("Create or Select New Project Folder");

  if (!selectedPath) {
    return null;
  }

  return initializeProject(selectedPath, "create");
}

export async function reopenProject(path: string) {
  return initializeProject(path, "open");
}

async function selectProjectFolder(title: string) {
  return invoke<string | null>("select_project_folder", { title });
}

async function initializeProject(path: string, mode: WorkspaceMode) {
  return invoke<ProjectInitializationResult>("initialize_project", { path, mode });
}
