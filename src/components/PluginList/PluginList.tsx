import type { PluginMetadata } from "../../types/pluginTypes";

type PluginListProps = {
  plugins: PluginMetadata[];
  selectedPluginId: string | null;
  onDelete: (plugin: PluginMetadata) => void;
  onSelect: (plugin: PluginMetadata) => void;
  onToggleEnabled: (plugin: PluginMetadata, enabled: boolean) => void;
  onViewPermissions: (plugin: PluginMetadata) => void;
};

export function PluginList({
  plugins,
  selectedPluginId,
  onDelete,
  onSelect,
  onToggleEnabled,
  onViewPermissions,
}: PluginListProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-white">Installed Plugins</h3>
          <p className="mt-1 text-sm text-slate-400">
            Installed plugins are managed as local files only. SKP does not execute plugin code yet.
          </p>
        </div>
        <span className="rounded-full border border-slate-700 px-3 py-1 text-xs font-medium text-slate-300">
          {plugins.length} installed
        </span>
      </div>

      {plugins.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-slate-800 bg-slate-950/40 p-6 text-center text-sm text-slate-500">
          No plugins installed yet.
        </div>
      ) : (
        <div className="mt-5 grid gap-3">
          {plugins.map((plugin) => (
            <article
              className={`rounded-lg border p-4 transition ${
                selectedPluginId === plugin.id
                  ? "border-cyan-400/50 bg-cyan-400/10"
                  : "border-slate-800 bg-slate-950/50"
              }`}
              key={plugin.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <button
                  className="min-w-0 flex-1 text-left"
                  type="button"
                  onClick={() => onSelect(plugin)}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="break-words text-sm font-semibold text-white">{plugin.name}</h4>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        plugin.enabled
                          ? "bg-emerald-400/10 text-emerald-200"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {plugin.enabled ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-slate-400">
                    {plugin.description}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    {plugin.category} / v{plugin.version} / {plugin.author}
                  </p>
                </button>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    className="btn-secondary"
                    type="button"
                    onClick={() => onViewPermissions(plugin)}
                  >
                    Permissions
                  </button>
                  <button
                    className={plugin.enabled ? "btn-secondary" : "btn-primary"}
                    type="button"
                    onClick={() => onToggleEnabled(plugin, !plugin.enabled)}
                  >
                    {plugin.enabled ? "Disable" : "Enable"}
                  </button>
                  <button
                    className="rounded-lg border border-rose-500/40 px-3 py-2 text-sm font-medium text-rose-200 transition hover:bg-rose-500/10"
                    type="button"
                    onClick={() => onDelete(plugin)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
