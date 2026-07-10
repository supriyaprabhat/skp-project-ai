import type { PlanPriority, PlanTask } from "../../types/planTypes";

type PlanTaskEditorProps = {
  onChange: (tasks: PlanTask[]) => void;
  tasks: PlanTask[];
};

export function PlanTaskEditor({ onChange, tasks }: PlanTaskEditorProps) {
  function updateTask(index: number, nextTask: PlanTask) {
    onChange(tasks.map((task, taskIndex) => (taskIndex === index ? nextTask : task)));
  }

  return (
    <div className="mt-4 space-y-3">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        Tasks
      </p>
      {tasks.map((task, index) => (
        <article
          className="rounded-lg border border-slate-800 bg-slate-950/60 p-3"
          key={`${task.title}-${index}`}
        >
          <div className="grid gap-3 lg:grid-cols-[auto_1fr_9rem_11rem]">
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input
                checked={task.selected}
                className="h-4 w-4 accent-cyan-400"
                type="checkbox"
                onChange={(event) =>
                  updateTask(index, { ...task, selected: event.target.checked })
                }
              />
              Add
            </label>
            <input
              className="field"
              value={task.title}
              onChange={(event) => updateTask(index, { ...task, title: event.target.value })}
            />
            <select
              className="field"
              value={task.priority}
              onChange={(event) =>
                updateTask(index, { ...task, priority: event.target.value as PlanPriority })
              }
            >
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
            <input
              className="field"
              value={task.assignedAgent}
              onChange={(event) =>
                updateTask(index, { ...task, assignedAgent: event.target.value })
              }
            />
          </div>
          <textarea
            className="field mt-3 min-h-20"
            value={task.description}
            onChange={(event) =>
              updateTask(index, { ...task, description: event.target.value })
            }
          />
          <input
            className="field mt-3"
            placeholder="Dependencies, comma separated"
            value={task.dependencies.join(", ")}
            onChange={(event) =>
              updateTask(index, {
                ...task,
                dependencies: event.target.value
                  .split(",")
                  .map((item) => item.trim())
                  .filter(Boolean),
              })
            }
          />
        </article>
      ))}
    </div>
  );
}
