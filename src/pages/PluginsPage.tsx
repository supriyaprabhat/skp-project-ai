import { invoke } from "@tauri-apps/api/core";
import { useEffect, useMemo, useState } from "react";
import { PluginDetailsPanel } from "../components/PluginDetailsPanel/PluginDetailsPanel";
import { PluginImportModal } from "../components/PluginImportModal/PluginImportModal";
import { PluginList } from "../components/PluginList/PluginList";
import { RecommendedPlugins } from "../components/RecommendedPlugins/RecommendedPlugins";
import { createPluginMetadata, selectPluginZip } from "../services/pluginImportService";
import { recommendedFreePlugins } from "../services/pluginRecommendationService";
import {
  deletePlugin,
  getPluginState,
  installPlugin,
  recordPluginEvent,
  setPluginEnabled,
} from "../services/pluginService";
import type {
  PluginMetadata,
  PluginSourceType,
  PluginState,
  RecommendedPlugin,
} from "../types/pluginTypes";
import { emptyPluginState } from "../types/pluginTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type PluginsPageProps = {
  currentProject: ProjectMetadata | null;
  pluginState: PluginState;
  onPluginStateChange: (state: PluginState) => void;
};

type ImportDraft = {
  sourcePath: string;
  sourceType: PluginSourceType;
};

export function PluginsPage({
  currentProject,
  pluginState,
  onPluginStateChange,
}: PluginsPageProps) {
  const [selectedPluginId, setSelectedPluginId] = useState<string | null>(null);
  const [selectedRecommendation, setSelectedRecommendation] =
    useState<RecommendedPlugin | null>(null);
  const [importDraft, setImportDraft] = useState<ImportDraft | null>(null);
  const [enableWarning, setEnableWarning] = useState<PluginMetadata | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const selectedPlugin = useMemo(
    () =>
      pluginState.installedPlugins.find((plugin) => plugin.id === selectedPluginId) ??
      pluginState.installedPlugins[0] ??
      null,
    [pluginState.installedPlugins, selectedPluginId],
  );

  useEffect(() => {
    if (!currentProject) {
      onPluginStateChange(emptyPluginState);
      return;
    }
    void refresh();
  }, [currentProject?.path]);

  async function refresh() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    try {
      onPluginStateChange(await getPluginState(currentProject.path));
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function importFolder() {
    const selected = await invoke<string | null>("select_project_folder", {
      title: "Import Local Plugin Folder",
    });
    if (selected) {
      setImportDraft({ sourcePath: selected, sourceType: "folder" });
    }
  }

  async function importZip() {
    const selected = await selectPluginZip();
    if (selected) {
      setImportDraft({ sourcePath: selected, sourceType: "zip" });
    }
  }

  async function installDraft(
    sourceType: PluginSourceType,
    sourcePath: string,
    metadata: PluginMetadata,
  ) {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      const state = await installPlugin(
        currentProject.path,
        sourceType,
        sourcePath,
        createPluginMetadata(sourceType, sourcePath, metadata),
      );
      onPluginStateChange(state);
      setSelectedPluginId(state.installedPlugins.find((plugin) => plugin.name === metadata.name)?.id ?? null);
      setImportDraft(null);
      setMessage({ type: "success", text: "Plugin installed. It is disabled until you enable it." });
    } catch (error) {
      if (currentProject) {
        await recordPluginEvent(
          currentProject.path,
          "plugin_import_failed",
          error instanceof Error ? error.message : String(error),
        ).catch(() => undefined);
      }
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function togglePlugin(plugin: PluginMetadata, enabled: boolean) {
    if (!currentProject) {
      return;
    }
    if (enabled) {
      setEnableWarning(plugin);
      return;
    }
    await saveEnabled(plugin, false);
  }

  async function saveEnabled(plugin: PluginMetadata, enabled: boolean) {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    try {
      const state = await setPluginEnabled(currentProject.path, plugin.id, enabled);
      onPluginStateChange(state);
      setSelectedPluginId(plugin.id);
      setEnableWarning(null);
      setMessage({ type: "success", text: `Plugin ${enabled ? "enabled" : "disabled"}.` });
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function removePlugin(plugin: PluginMetadata) {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    try {
      const state = await deletePlugin(currentProject.path, plugin.id);
      onPluginStateChange(state);
      setSelectedPluginId(state.installedPlugins[0]?.id ?? null);
      setMessage({ type: "success", text: "Plugin deleted." });
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function viewPluginPermissions(plugin: PluginMetadata) {
    setSelectedPluginId(plugin.id);
    setSelectedRecommendation(null);
    if (currentProject) {
      await recordPluginEvent(
        currentProject.path,
        "plugin_permission_viewed",
        plugin.name,
      ).catch(() => undefined);
    }
  }

  async function viewRecommendedPlugin(plugin: RecommendedPlugin) {
    setSelectedRecommendation(plugin);
    if (currentProject) {
      await recordPluginEvent(
        currentProject.path,
        "free_plugin_recommended",
        plugin.name,
      ).catch(() => undefined);
    }
  }

  function showError(error: unknown) {
    setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) });
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Open a project to manage Plugins.
      </section>
    );
  }

  const detailTarget = selectedRecommendation ?? selectedPlugin;

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Plugins</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Plugin and Marketplace Foundation
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Install local plugins from ZIP or folder, review metadata, and enable or disable them.
            SKP does not execute plugin code in this phase.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={() => void refresh()}>
            Refresh
          </button>
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={() => void importFolder()}>
            Import Folder
          </button>
          <button className="btn-primary" disabled={isBusy} type="button" onClick={() => void importZip()}>
            Import ZIP
          </button>
        </div>
      </div>

      {message ? <Message type={message.type} text={message.text} /> : null}

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <PluginList
            plugins={pluginState.installedPlugins}
            selectedPluginId={selectedPlugin?.id ?? null}
            onDelete={(plugin) => void removePlugin(plugin)}
            onSelect={(plugin) => {
              setSelectedPluginId(plugin.id);
              setSelectedRecommendation(null);
            }}
            onToggleEnabled={(plugin, enabled) => void togglePlugin(plugin, enabled)}
            onViewPermissions={(plugin) => void viewPluginPermissions(plugin)}
          />

          <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="text-lg font-semibold text-white">Import Local Plugin</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Local imports copy plugin files into <span className="font-mono text-slate-300">.skp/plugins/installed/</span>{" "}
              and save metadata in <span className="font-mono text-slate-300">.skp/plugins/plugins.json</span>.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-secondary" type="button" onClick={() => void importFolder()}>
                Install from Folder
              </button>
              <button className="btn-secondary" type="button" onClick={() => void importZip()}>
                Install from ZIP
              </button>
            </div>
          </section>

          <RecommendedPlugins
            plugins={recommendedFreePlugins}
            onSelect={(plugin) => void viewRecommendedPlugin(plugin)}
          />
        </div>

        <div className="space-y-5">
          <PluginDetailsPanel
            plugin={detailTarget}
            title={selectedRecommendation ? "Recommended Plugin" : "Plugin Details"}
            onViewPermissions={
              !selectedRecommendation && selectedPlugin
                ? () => void viewPluginPermissions(selectedPlugin)
                : undefined
            }
          />

          <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="text-lg font-semibold text-white">Plugin Permissions</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Permissions are metadata warnings only in this phase. Future tool execution will use
              SKP permission checks before plugin-provided actions can run.
            </p>
          </section>
        </div>
      </section>

      {importDraft ? (
        <PluginImportModal
          initialSourcePath={importDraft.sourcePath}
          initialSourceType={importDraft.sourceType}
          onCancel={() => setImportDraft(null)}
          onInstall={(sourceType, sourcePath, metadata) =>
            void installDraft(sourceType, sourcePath, metadata)
          }
        />
      ) : null}

      {enableWarning ? (
        <EnableWarningModal
          isBusy={isBusy}
          plugin={enableWarning}
          onCancel={() => setEnableWarning(null)}
          onConfirm={() => void saveEnabled(enableWarning, true)}
        />
      ) : null}
    </section>
  );
}

function EnableWarningModal({
  isBusy,
  onCancel,
  onConfirm,
  plugin,
}: {
  isBusy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  plugin: PluginMetadata;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <section className="w-full max-w-lg rounded-lg border border-slate-800 bg-slate-950 p-5 shadow-2xl">
        <p className="text-sm font-medium text-amber-300">Permission Warning</p>
        <h3 className="mt-2 text-xl font-semibold text-white">Enable {plugin.name}?</h3>
        <p className="mt-3 text-sm leading-6 text-slate-300">
          This only marks the plugin as enabled. SKP will not execute plugin code yet, but future
          features may use these declared permissions.
        </p>
        <div className="mt-4 rounded-lg border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Declared permissions</p>
          <p className="mt-2 text-sm text-slate-300">
            {plugin.permissions.length > 0 ? plugin.permissions.join(", ") : "No permissions declared."}
          </p>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn-primary" disabled={isBusy} type="button" onClick={onConfirm}>
            Enable Plugin
          </button>
        </div>
      </section>
    </div>
  );
}

function Message({ text, type }: { text: string; type: "success" | "error" }) {
  return (
    <div
      className={`rounded-lg border px-4 py-3 text-sm ${
        type === "success"
          ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
          : "border-rose-400/30 bg-rose-400/10 text-rose-100"
      }`}
    >
      {text}
    </div>
  );
}
