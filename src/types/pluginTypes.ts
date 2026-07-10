export type PluginSourceType = "folder" | "zip";

export type PluginMetadata = {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  category: string;
  permissions: string[];
  toolsProvided: string[];
  entryPoint?: string | null;
  homepage?: string | null;
  repository?: string | null;
  installedAt: string;
  enabled: boolean;
};

export type PluginState = {
  installedPlugins: PluginMetadata[];
};

export type RecommendedPlugin = {
  id: string;
  name: string;
  description: string;
  category: string;
  permissions: string[];
  toolsProvided: string[];
};

export const emptyPluginState: PluginState = {
  installedPlugins: [],
};
