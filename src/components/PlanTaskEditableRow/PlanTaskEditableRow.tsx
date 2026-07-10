import type { PlanPriority, PlanTask } from "../../types/planTypes";

type PlanTaskEditableRowProps = {
  task: PlanTask;
  onChange: (task: PlanTask) => void;
  onEdited: () => void;
  onSelected: () => void;
};

export function PlanTaskEditableRow({
  onChange,
  onEdited,
  onSelected,
  task,
}: PlanTaskEditableRowProps) {
  function update(nextTask: PlanTask) {
    onChange(nextTask);
    onEdited();
  }

  return (
    <article className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
      <div className="grid gap-3 lg:grid-cols-[auto_1fr_9rem_11rem]">
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input
            checked={task.selected}
            className="h-4 w-4 accent-cyan-400"
            type="checkbox"
            onChange={(event) => {
              onChange({ ...task, selected: event.target.checked });
              onSelected();
            }}
          />
          Add
        </label>
        <input
          className="field"
          value={task.title}
          onChange={(event) => update({ ...task, title: event.target.value })}
        />
        <select
          className="field"
          value={task.priority}
          onChange={(event) =>
            update({ ...task, priority: event.target.value as PlanPriority })
          }
        >
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <select
          className="field"
          value={task.assignedAgent}
          onChange={(event) => update({ ...task, assignedAgent: event.target.value })}
        >
          <option value="Planner Agent">Planner Agent</option>
          <option value="Coder Agent">Coder Agent</option>
          <option value="Debugger Agent">Debugger Agent</option>
          <option value="Reviewer Agent">Reviewer Agent</option>
          <option value="DevOps Agent">DevOps Agent</option>
        </select>
      </div>
      <textarea
        className="field mt-3 min-h-20"
        value={task.description}
        onChange={(event) => update({ ...task, description: event.target.value })}
      />
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <input
          className="field"
          placeholder="Phase"
          value={task.phase}
          onChange={(event) => update({ ...task, phase: event.target.value })}
        />
        <input
          className="field"
          placeholder="Related files, comma separated"
          value={task.relatedFiles.join(", ")}
          onChange={(event) =>
            update({
              ...task,
              relatedFiles: splitList(event.target.value),
            })
          }
        />
      </div>
    </article>
  );
}

function splitList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
