import { invoke } from "@tauri-apps/api/core";
import type { DocumentationDraft, DocumentationHealth } from "../types/documentationTypes";

export function getDocumentationHealth(projectPath: string) {
  return invoke<DocumentationHealth>("get_documentation_health", {
    input: { projectPath },
  });
}

export function generateDocumentationUpdate(projectPath: string, targetPath: string) {
  return invoke<DocumentationDraft>("generate_project_documentation_update", {
    input: { projectPath, targetPath },
  });
}

export function applyDocumentationUpdate(
  projectPath: string,
  targetPath: string,
  content: string,
) {
  return invoke<DocumentationHealth>("apply_project_documentation_update", {
    input: { projectPath, targetPath, content },
  });
}
