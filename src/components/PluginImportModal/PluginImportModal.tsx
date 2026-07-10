import { useState } from "react";
import type { PluginMetadata, PluginSourceType } from "../../types/pluginTypes";
import { createPluginMetadata } from "../../services/pluginImportService";

type PluginImportModalProps = {
  initialSourcePath: string;
  initialSourceType: PluginSourceType;
  onCancel: () => void;
  onInstall: (sourceType: PluginSourceType, sourcePath: string, metadata: PluginMetadata) => void;
};

export function PluginImportModal({
  initialSourcePath,
  initialSourceType,
  onCancel,
  onInstall,
}: PluginImportModalProps) {
  const [sourcePath, setSourcePath] = useState(initialSourcePath);
  const [sourceType, setSourceType] = useState<PluginSourceType>(initialSourceType);
  const [draft, setDraft] = useState<PluginMetadata>(
    createPluginMetadata(initialSourceType, initialSourcePath),
  );

  function updateField<K extends keyof PluginMetadata>(field: K, value: PluginMetadata[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm">
      <section className="w-full max-w-3xl rounded-lg border border-slate-800 bg-slate-950 p-5 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-cyan-300">Import Local Plugin</p>
            <h3 className="mt-2 text-xl font-semibold text-white">Plugin Metadata</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              SKP stores plugin files and metadata only. Imported plugin code is not executed.
            </p>
          </div>
          <button className="btn-secondary" type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm text-slate-300">
            Source type
            <select
              className="input-field"
              value={sourceType}
              onChange={(event) => setSourceType(event.target.value as PluginSourceType)}
            >
              <option value="folder">Folder</option>
              <option value="zip">ZIP</option>
            </select>
          </label>
          <label className="space-y-2 text-sm text-slate-300">
            Source path
            <input
              className="input-field"
              value={sourcePath}
              onChange={(event) => setSourcePath(event.target.value)}
            />
          </label>
          <Field label="ID" value={draft.id} onChange={(value) => updateField("id", value)} />
          <Field label="Name" value={draft.name} onChange={(value) => updateField("name", value)} />
          <Field
            label="Version"
            value={draft.version}
            onChange={(value) => updateField("version", value)}
          />
          <Field
            label="Author"
            value={draft.author}
            onChange={(value) => updateField("author", value)}
          />
          <Field
            label="Category"
            value={draft.category}
            onChange={(value) => updateField("category", value)}
          />
          <Field
            label="Entry point optional"
            value={draft.entryPoint ?? ""}
            onChange={(value) => updateField("entryPoint", value || null)}
          />
          <Field
            label="Homepage optional"
            value={draft.homepage ?? ""}
            onChange={(value) => updateField("homepage", value || null)}
          />
          <Field
            label="Repository optional"
            value={draft.repository ?? ""}
            onChange={(value) => updateField("repository", value || null)}
          />
        </div>

        <label className="mt-4 block space-y-2 text-sm text-slate-300">
          Description
          <textarea
            className="input-field min-h-24"
            value={draft.description}
            onChange={(event) => updateField("description", event.target.value)}
          />
        </label>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm text-slate-300">
            Permissions
            <textarea
              className="input-field min-h-24"
              value={draft.permissions.join(", ")}
              onChange={(event) => updateField("permissions", splitList(event.target.value))}
              placeholder="read_file, create_task"
            />
          </label>
          <label className="space-y-2 text-sm text-slate-300">
            Tools Provided
            <textarea
              className="input-field min-h-24"
              value={draft.toolsProvided.join(", ")}
              onChange={(event) => updateField("toolsProvided", splitList(event.target.value))}
              placeholder="helper_tool"
            />
          </label>
        </div>

        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button className="btn-secondary" type="button" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="btn-primary"
            disabled={!draft.name.trim() || !sourcePath.trim()}
            type="button"
            onClick={() => onInstall(sourceType, sourcePath, draft)}
          >
            Install Plugin
          </button>
        </div>
      </section>
    </div>
  );
}

function Field({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className="space-y-2 text-sm text-slate-300">
      {label}
      <input
        className="input-field"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function splitList(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}
