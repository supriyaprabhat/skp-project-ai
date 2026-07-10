import { X } from "lucide-react";
import type { CustomAgentDraft } from "../../agents/agentTypes";

type CustomAgentFormProps = {
  draft: CustomAgentDraft;
  isSaving: boolean;
  onChange: (draft: CustomAgentDraft) => void;
  onClose: () => void;
  onDelete: () => void;
  onSave: () => void;
};

export function CustomAgentForm({
  draft,
  isSaving,
  onChange,
  onClose,
  onDelete,
  onSave,
}: CustomAgentFormProps) {
  return (
    <div className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm">
      <aside className="ml-auto flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-cyan-300">Custom Agent</p>
            <h3 className="mt-1 text-lg font-semibold text-white">
              {draft.id ? "Edit custom agent" : "Create custom agent"}
            </h3>
          </div>
          <button
            className="focus-ring rounded-md p-2 text-slate-400 transition hover:bg-slate-900 hover:text-white"
            title="Close"
            type="button"
            onClick={onClose}
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          <Field label="Name">
            <input
              className="field"
              value={draft.name}
              onChange={(event) => onChange({ ...draft, name: event.target.value })}
            />
          </Field>
          <Field label="Description">
            <textarea
              className="field min-h-24 resize-y"
              value={draft.description}
              onChange={(event) =>
                onChange({ ...draft, description: event.target.value })
              }
            />
          </Field>
          <Field label="System prompt">
            <textarea
              className="field min-h-40 resize-y"
              value={draft.systemPrompt}
              onChange={(event) =>
                onChange({ ...draft, systemPrompt: event.target.value })
              }
            />
          </Field>
          <Field label="Allowed tools">
            <textarea
              className="field min-h-20 resize-y"
              placeholder="One capability label per line. No execution tools are enabled yet."
              value={draft.allowedTools.join("\n")}
              onChange={(event) =>
                onChange({
                  ...draft,
                  allowedTools: event.target.value
                    .split("\n")
                    .map((tool) => tool.trim())
                    .filter(Boolean),
                })
              }
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Preferred model">
              <input
                className="field"
                placeholder="Optional"
                value={draft.preferredModel}
                onChange={(event) =>
                  onChange({ ...draft, preferredModel: event.target.value })
                }
              />
            </Field>
            <Field label="Access mode">
              <select
                className="field"
                value={draft.accessMode}
                onChange={(event) =>
                  onChange({ ...draft, accessMode: event.target.value })
                }
              >
                <option>Default Access</option>
                <option>Full Control</option>
                <option>Auto Review</option>
              </select>
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              checked={draft.enabled}
              className="h-4 w-4 accent-cyan-400"
              type="checkbox"
              onChange={(event) => onChange({ ...draft, enabled: event.target.checked })}
            />
            Enabled
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-5 py-4">
          <button
            className="focus-ring rounded-lg border border-rose-400/30 px-4 py-2 text-sm font-medium text-rose-200 transition hover:bg-rose-400/10 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!draft.id || isSaving}
            type="button"
            onClick={onDelete}
          >
            Delete
          </button>
          <div className="flex gap-3">
            <button
              className="focus-ring rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900"
              type="button"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              className="focus-ring rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving}
              type="button"
              onClick={onSave}
            >
              {isSaving ? "Saving..." : "Save Agent"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function Field({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <label className="block">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </span>
      <div className="mt-2">{children}</div>
    </label>
  );
}
