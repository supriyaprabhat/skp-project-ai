import { invoke } from "@tauri-apps/api/core";
import type { PluginMetadata, PluginSourceType } from "../types/pluginTypes";

export function selectPluginZip() {
  return invoke<string | null>("select_plugin_zip", {
    title: "Import ZIP Plugin",
  });
}

export function createPluginMetadata(
  sourceType: PluginSourceType,
  sourcePath: string,
  base?: Partial<PluginMetadata>,
): PluginMetadata {
  const name = base?.name?.trim() || pluginNameFromPath(sourcePath) || "Local Plugin";
  const now = String(Math.floor(Date.now() / 1000));

  return {
    id: slugify(base?.id || name),
    name,
    version: base?.version?.trim() || "0.1.0",
    author: base?.author?.trim() || "Local",
    description: base?.description?.trim() || `Imported ${sourceType} plugin.`,
    category: base?.category?.trim() || "Local",
    permissions: base?.permissions ?? [],
    toolsProvided: base?.toolsProvided ?? [],
    entryPoint: base?.entryPoint ?? null,
    homepage: base?.homepage ?? null,
    repository: base?.repository ?? null,
    installedAt: now,
    enabled: false,
  };
}

function pluginNameFromPath(sourcePath: string) {
  const normalized = sourcePath.replace(/\\/g, "/");
  const name = normalized.split("/").filter(Boolean).pop() ?? "";
  return name.replace(/\.(zip|json)$/i, "").replace(/[-_]+/g, " ").trim();
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
