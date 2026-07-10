import { useState } from "react";
import { parseManualPlanJson } from "../../services/structuredPlanParser";
import type { StructuredPlan } from "../../types/planTypes";
import { PlanTaskEditableRow } from "../PlanTaskEditableRow/PlanTaskEditableRow";

type PlanReviewModalProps = {
  initialManualText?: string;
  isBusy: boolean;
  plan: StructuredPlan | null;
  onApprove: (plan: StructuredPlan) => void;
  onCancel: () => void;
  onEdited: (summary: string) => void;
  onSelected: (summary: string) => void;
};

export function PlanReviewModal({
  initialManualText = "",
  isBusy,
  onApprove,
  onCancel,
  onEdited,
  onSelected,
  plan,
}: PlanReviewModalProps) {
  const [draft, setDraft] = useState<StructuredPlan | null>(plan);
  const [manualText, setManualText] = useState(initialManualText);
  const [manualError, setManualError] = useState<string | null>(null);

  function updateTask(index: number, task: StructuredPlan["tasks"][number]) {
    if (!draft) {
      return;
    }
    setDraft({
      ...draft,
      tasks: draft.tasks.map((item, taskIndex) => (taskIndex === index ? task : item)),
    });
  }

  function parseManual() {
    const result = parseManualPlanJson(manualText);
    setManualError(result.error);
    if (result.plan) {
      setDraft(result.plan);
    }
  }

  const selectedCount = draft?.tasks.filter((task) => task.selected).length ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm">
      <section className="w-full max-w-5xl rounded-lg border border-slate-800 bg-slate-950 p-5 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-cyan-300">Plan Review</p>
            <h3 className="mt-2 text-xl font-semibold text-white">
              Approve Tasks Before Creating
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Review, select, and edit tasks. SKP will only create approved Todo tasks.
            </p>
          </div>
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>

        {draft ? (
          <div className="mt-5 space-y-4">
            <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">Summary</p>
              <p className="mt-2 text-sm leading-6 text-slate-200">{draft.projectSummary}</p>
            </section>
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Phases" items={draft.phases} />
              <Panel title="Assumptions" items={draft.assumptions} />
            </div>
            <div className="max-h-[45vh] space-y-3 overflow-auto pr-1">
              {draft.tasks.map((task, index) => (
                <PlanTaskEditableRow
                  key={`${task.title}-${index}`}
                  task={task}
                  onChange={(nextTask) => updateTask(index, nextTask)}
                  onEdited={() => onEdited(task.title)}
                  onSelected={() => onSelected(task.title)}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-400">{selectedCount} task(s) selected.</p>
              <button
                className="btn-primary"
                disabled={isBusy || selectedCount === 0}
                type="button"
                onClick={() => onApprove(draft)}
              >
                Approve Selected Tasks
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-lg border border-amber-400/30 bg-amber-400/10 p-4">
            <p className="text-sm font-semibold text-amber-100">
              Planner response was not valid structured JSON.
            </p>
            <p className="mt-2 text-sm text-amber-100/80">
              Convert manually by pasting or editing the plan JSON below.
            </p>
          </div>
        )}

        {!draft ? (
          <div className="mt-4">
            <textarea
              className="field min-h-64 font-mono text-xs"
              value={manualText}
              onChange={(event) => setManualText(event.target.value)}
            />
            {manualError ? <p className="mt-2 text-sm text-rose-200">{manualError}</p> : null}
            <div className="mt-3 flex justify-end gap-2">
              <button className="btn-secondary" type="button" onClick={onCancel}>
                Cancel
              </button>
              <button className="btn-primary" type="button" onClick={parseManual}>
                Parse Manual JSON
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function Panel({ items, title }: { items: string[]; title: string }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{title}</p>
      {items.length > 0 ? (
        <ul className="mt-2 space-y-1 text-sm text-slate-300">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-slate-500">None listed.</p>
      )}
    </section>
  );
}
