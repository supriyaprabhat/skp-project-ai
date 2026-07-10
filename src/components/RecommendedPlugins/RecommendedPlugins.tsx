import type { RecommendedPlugin } from "../../types/pluginTypes";

type RecommendedPluginsProps = {
  plugins: RecommendedPlugin[];
  onSelect: (plugin: RecommendedPlugin) => void;
};

export function RecommendedPlugins({ plugins, onSelect }: RecommendedPluginsProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-white">Recommended Free Plugins</h3>
          <p className="mt-1 text-sm text-slate-400">
            Static local recommendations for now. Paid plugins and remote marketplace sync are not enabled.
          </p>
        </div>
        <span className="rounded-full border border-slate-700 px-3 py-1 text-xs font-medium text-slate-300">
          {plugins.length} free
        </span>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {plugins.map((plugin) => (
          <button
            className="rounded-lg border border-slate-800 bg-slate-950/50 p-4 text-left transition hover:border-cyan-400/40 hover:bg-cyan-400/10"
            key={plugin.id}
            type="button"
            onClick={() => onSelect(plugin)}
          >
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-semibold text-white">{plugin.name}</h4>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
                {plugin.category}
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-400">{plugin.description}</p>
            <p className="mt-3 text-xs text-slate-500">
              Tools: {plugin.toolsProvided.length > 0 ? plugin.toolsProvided.join(", ") : "None"}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}
