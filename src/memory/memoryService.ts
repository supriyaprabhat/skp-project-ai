import { invoke } from "@tauri-apps/api/core";
import type { MemoryFile, MemorySearchMatch, MemoryState } from "./memoryTypes";

export function getMemoryState(projectPath: string) {
  return invoke<MemoryState>("get_memory_state", { projectPath });
}

export function getMemoryFile(projectPath: string, fileName: string) {
  return invoke<MemoryFile>("get_memory_file", {
    input: {
      fileName,
      projectPath,
    },
  });
}

export function saveProjectMemoryFile(
  projectPath: string,
  fileName: string,
  content: string,
) {
  return invoke<MemoryFile>("save_project_memory_file", {
    input: {
      content,
      fileName,
      projectPath,
    },
  });
}

export function searchProjectMemory(projectPath: string, query: string) {
  return invoke<MemorySearchMatch[]>("search_project_memory", {
    input: {
      projectPath,
      query,
    },
  });
}

export function getProjectMemoryContext(projectPath: string) {
  return invoke<string>("get_project_memory_context", { projectPath });
}
