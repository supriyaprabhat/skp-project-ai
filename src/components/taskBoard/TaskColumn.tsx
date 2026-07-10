import { ArrowRight, Pencil } from "lucide-react";
import type { ProjectTask, TaskStatus } from "../../tasks/taskTypes";
import { taskStatuses } from "../../tasks/taskTypes";
import { RunTaskButton } from "../RunTaskButton/RunTaskButton";

type TaskColumnProps = {
  status: TaskStatus;
  tasks: ProjectTask[];
  onEditTask: (task: ProjectTask) => void;
  onMoveTask: (taskId: string, status: TaskStatus) => void;
  onRunTask: (task: ProjectTask) => void;
  runningTaskIds: string[];
};

export function TaskColumn({
  status,
  tasks,
  onEditTask,
  onMoveTask,
  onRunTask,
  runningTaskIds,
}: TaskColumnProps) {
  return (
    <section className="min-h-[24rem] rounded-lg border border-slate-800 bg-slate-950/40">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <h3 className="text-sm font-semibold text-slate-100">{status}</h3>
        <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-300">
          {tasks.length}
        </span>
      </div>

      <div className="space-y-3 p-3">
        {tasks.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
            No tasks here.
          </p>
        ) : (
          tasks.map((task) => (
            <article
              className="rounded-lg border border-slate-800 bg-slate-900/80 p-3 shadow-sm"
              key={task.id}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="break-words text-sm font-semibold text-white">
                    {task.title}
                  </h4>
                  {task.description ? (
                    <p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-400">
                      {task.description}
                    </p>
                  ) : null}
                </div>
                <button
                  className="focus-ring rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                  title="Edit task"
                  type="button"
                  onClick={() => onEditTask(task)}
                >
                  <Pencil aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 space-y-1 text-xs text-slate-500">
                <p>Agent: {task.assignedAgent || "Unassigned"}</p>
                <p>Updated: {formatTimestamp(task.updatedAt)}</p>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {task.status === "Todo" || task.status === "In Progress" ? (
                  <RunTaskButton
                    disabled={runningTaskIds.includes(task.id)}
                    onClick={() => onRunTask(task)}
                  />
                ) : null}
                {taskStatuses
                  .filter((nextStatus) => nextStatus !== task.status)
                  .map((nextStatus) => (
                    <button
                      className="focus-ring inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-800 hover:text-white"
                      key={nextStatus}
                      type="button"
                      onClick={() => onMoveTask(task.id, nextStatus)}
                    >
                      <ArrowRight aria-hidden="true" className="h-3 w-3" />
                      {nextStatus}
                    </button>
                  ))}
              </div>
            </article>
          ))
        )}
      </div>
    </section>
  );
}

function formatTimestamp(value: string) {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "Unknown";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(seconds * 1000));
}
