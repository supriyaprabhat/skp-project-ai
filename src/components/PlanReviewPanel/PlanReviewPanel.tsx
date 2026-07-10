import type { StructuredPlan } from "../../types/planTypes";
import { PlanTaskEditor } from "../PlanTaskEditor/PlanTaskEditor";

type PlanReviewPanelProps = {
  isBusy: boolean;
  plan: StructuredPlan;
  onApprove: () => void;
  onChange: (plan: StructuredPlan) => void;
  onConvert: () => void;
  onReject: () => void;
};

export function PlanReviewPanel({
  isBusy,
  plan,
  onApprove,
  onChange,
  onConvert,
  onReject,
}: PlanReviewPanelProps) {
  return (
    <section className="rounded-lg border border-cyan-400/30 bg-cyan-400/5 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-cyan-300">Plan Review</p>
          <h3 className="mt-1 text-lg font-semibold text-white">Planner Output</h3>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={onReject}>
            Reject Plan
          </button>
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={onApprove}>
            Approve Plan
          </button>
          <button className="btn-primary" disabled={isBusy} type="button" onClick={onConvert}>
            Convert to Tasks
          </button>
        </div>
      </div>
      <label className="mt-4 block">
        <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Summary
        </span>
        <textarea
          className="field mt-2 min-h-20"
          value={plan.projectSummary}
          onChange={(event) =>
            onChange({
              ...plan,
              projectSummary: event.target.value,
              summary: event.target.value,
            })
          }
        />
      </label>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ListEditor
          label="Assumptions"
          values={plan.assumptions}
          onChange={(assumptions) => onChange({ ...plan, assumptions })}
        />
        <ListEditor
          label="Phases"
          values={plan.phases}
          onChange={(phases) => onChange({ ...plan, phases })}
        />
        <ListEditor
          label="Tech stack"
          values={plan.techStack}
          onChange={(techStack) => onChange({ ...plan, techStack })}
        />
        <ListEditor
          label="Modules"
          values={plan.modules}
          onChange={(modules) => onChange({ ...plan, modules })}
        />
      </div>
      <PlanTaskEditor
        tasks={plan.tasks}
        onChange={(tasks) => onChange({ ...plan, tasks })}
      />
    </section>
  );
}

function ListEditor({
  label,
  onChange,
  values,
}: {
  label: string;
  onChange: (values: string[]) => void;
  values: string[];
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </span>
      <textarea
        className="field mt-2 min-h-24"
        value={values.join("\n")}
        onChange={(event) =>
          onChange(event.target.value.split("\n").map((item) => item.trim()).filter(Boolean))
        }
      />
    </label>
  );
}
