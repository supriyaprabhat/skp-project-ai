import { invoke } from "@tauri-apps/api/core";
import type { TemplateMetadata, TemplateSourceType } from "../types/templateTypes";

export function selectTemplateZip() {
  return invoke<string | null>("select_template_zip", {
    title: "Import ZIP Template",
  });
}

export function createTemplateMetadata(
  sourceType: TemplateSourceType,
  sourcePath: string,
  base?: Partial<TemplateMetadata>,
): TemplateMetadata {
  const now = timestamp();
  const name = base?.name?.trim() || templateNameFromPath(sourcePath) || "Custom Template";
  return {
    id: base?.id || `custom-${Date.now()}`,
    name,
    description: base?.description || "Custom local template.",
    category: base?.category || "Custom",
    framework: base?.framework || "Custom",
    language: base?.language || "Mixed",
    version: base?.version || "1.0.0",
    author: base?.author || "Local",
    tags: base?.tags || ["custom"],
    sourceType,
    sourcePath,
    createdAt: base?.createdAt || now,
    updatedAt: now,
  };
}

function templateNameFromPath(path: string) {
  const normalized = path.replace(/\\/g, "/");
  return normalized.split("/").pop()?.replace(/\.(zip|json)$/i, "") ?? "";
}

function timestamp() {
  return String(Math.floor(Date.now() / 1000));
}
