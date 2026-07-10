import type { PluginMetadata, RecommendedPlugin } from "../../types/pluginTypes";

type PluginDetailsPanelProps = {
  plugin: PluginMetadata | RecommendedPlugin | null;
  title?: string;
  onClose?: () => void;
  onViewPermissions?: () => void;
};

export function PluginDetailsPanel({
  plugin,
  title = "Plugin Details",
  onClose,
  onViewPermissions,
}: PluginDetailsPanelProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        {onClose ? (
          <button className="btn-secondary" type="button" onClick={onClose}>
            Close
          </button>
        ) : null}
      </div>

      {!plugin ? (
        <div className="mt-5 rounded-lg border border-dashed border-slate-800 bg-slate-950/40 p-6 text-center text-sm text-slate-500">
          Select a plugin to view metadata and permissions.
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <div>
            <p className="text-sm font-semibold text-white">{plugin.name}</p>
            <p className="mt-1 text-sm leading-6 text-slate-400">{plugin.description}</p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <Info label="ID" value={plugin.id} />
            <Info label="Category" value={plugin.category} />
            {"version" in plugin ? <Info label="Version" value={plugin.version} /> : null}
            {"author" in plugin ? <Info label="Author" value={plugin.author} /> : null}
            {"entryPoint" in plugin ? (
              <Info label="Entry point" value={plugin.entryPoint || "None"} />
            ) : null}
            {"installedAt" in plugin ? (
              <Info label="Installed" value={formatTimestamp(plugin.installedAt)} />
            ) : null}
          </div>

          {"homepage" in plugin && plugin.homepage ? (
            <Info label="Homepage" value={plugin.homepage} />
          ) : null}
          {"repository" in plugin && plugin.repository ? (
            <Info label="Repository" value={plugin.repository} />
          ) : null}

          <Panel title="Permissions" items={plugin.permissions} empty="No permissions requested." />
          <Panel title="Tools Provided" items={plugin.toolsProvided} empty="No tools declared." />

          {onViewPermissions ? (
            <button className="btn-secondary" type="button" onClick={onViewPermissions}>
              Record Permission View
            </button>
          ) : null}
        </div>
      )}
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-200">{value}</p>
    </div>
  );
}

function Panel({
  empty,
  items,
  title,
}: {
  empty: string;
  items: string[];
  title: string;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <p className="text-sm font-semibold text-slate-200">{title}</p>
      {items.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {items.map((item) => (
            <span
              className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300"
              key={item}
            >
              {item}
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-500">{empty}</p>
      )}
    </div>
  );
}

function formatTimestamp(value: string | null | undefined) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "Unknown";
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(seconds * 1000));
}
