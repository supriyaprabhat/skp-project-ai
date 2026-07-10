import { invoke } from "@tauri-apps/api/core";
import type { TemplateMetadata, TemplateProjectResult } from "../types/templateTypes";

export function createProjectFromTemplate(
  template: TemplateMetadata,
  projectName: string,
  destinationFolder: string,
) {
  return invoke<TemplateProjectResult>("create_template_project", {
    input: {
      template,
      projectName,
      destinationFolder,
    },
  });
}
