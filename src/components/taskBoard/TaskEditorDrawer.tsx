import { X } from "lucide-react";
import type { ReactNode } from "react";
import type { TaskDraft, TaskStatus } from "../../tasks/taskTypes";
import { taskStatuses } from "../../tasks/taskTypes";

type TaskEditorDrawerProps = {
  draft: TaskDraft;
  isSaving: boolean;
  onChange: (draft: TaskDraft) => void;
  onClose: () => void;
  onDelete: () => void;
  onSave: () => void;
};

export function TaskEditorDrawer({
  draft,
  isSaving,
  onChange,
  onClose,
  onDelete,
  onSave,
}: TaskEditorDrawerProps) {
  return (
    <div className="fixed inset-0 z-40 bg-slate-950/70 backdrop-blur-sm">
      <aside className="ml-auto flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-cyan-300">
              Task Details
            </p>
            <h3 className="mt-1 text-lg font-semibold text-white">
              {draft.id ? "Edit task" : "Create task"}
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
          <Field label="Title">
            <input
              className="field"
              value={draft.title}
              onChange={(event) => onChange({ ...draft, title: event.target.value })}
            />
          </Field>

          <Field label="Description">
            <textarea
              className="field min-h-32 resize-y"
              value={draft.description}
              onChange={(event) =>
                onChange({ ...draft, description: event.target.value })
              }
            />
          </Field>

          <Field label="Status">
            <select
              className="field"
              value={draft.status}
              onChange={(event) =>
                onChange({ ...draft, status: event.target.value as TaskStatus })
              }
            >
              {taskStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Assigned agent">
            <input
              className="field"
              placeholder="Optional"
              value={draft.assignedAgent}
              onChange={(event) =>
                onChange({ ...draft, assignedAgent: event.target.value })
              }
            />
          </Field>

          <Field label="Related chat ID">
            <input
              className="field"
              placeholder="Optional"
              value={draft.relatedChatId}
              onChange={(event) =>
                onChange({ ...draft, relatedChatId: event.target.value })
              }
            />
          </Field>

          <Field label="Related files">
            <textarea
              className="field min-h-24 resize-y"
              placeholder="One project-relative path per line"
              value={draft.relatedFiles.join("\n")}
              onChange={(event) =>
                onChange({
                  ...draft,
                  relatedFiles: event.target.value
                    .split("\n")
                    .map((file) => file.trim())
                    .filter(Boolean),
                })
              }
            />
          </Field>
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
              disabled={isSaving || !draft.title.trim()}
              type="button"
              onClick={onSave}
            >
              {isSaving ? "Saving..." : "Save Task"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function Field({
  children,
  label,
}: {
  children: ReactNode;
  label: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </span>
      <div className="mt-2">{children}</div>
    </label>
  );
}
