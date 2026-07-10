import type { TaskExecutionPlan } from "../../types/taskExecutionTypes";

export function ExecutionPlanPanel({ plan }: { plan: TaskExecutionPlan }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <p className="text-xs uppercase tracking-wide text-cyan-300">Execution Plan</p>
      <h3 className="mt-1 text-lg font-semibold text-white">{plan.task.title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-400">{plan.task.description}</p>
      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        <Info label="Selected agent" value={plan.selectedAgentLabel} />
        <Info label="Affected files" value={plan.affectedFiles.join(", ") || "Agent will detect"} />
        <Info label="Required approvals" value={String(plan.requiredApprovals.length)} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Planned steps" items={plan.steps.map((step) => `${step.title}: ${step.description}`)} />
        <Panel title="Required approvals" items={plan.requiredApprovals} />
      </div>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-200">{value}</p>
    </div>
  );
}

function Panel({ items, title }: { items: string[]; title: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
      <p className="text-sm font-semibold text-slate-200">{title}</p>
      <ul className="mt-3 space-y-2 text-sm text-slate-400">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
