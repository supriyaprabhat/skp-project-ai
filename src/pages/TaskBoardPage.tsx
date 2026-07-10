import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Search } from "lucide-react";
import { TaskColumn } from "../components/taskBoard/TaskColumn";
import { TaskEditorDrawer } from "../components/taskBoard/TaskEditorDrawer";
import { TaskExecutionModal } from "../components/TaskExecutionModal/TaskExecutionModal";
import type { AgentState } from "../agents/agentTypes";
import type { AppSettings } from "../settings/appSettings";
import type { GitStatus } from "../types/gitTypes";
import { recordTimeline } from "../services/timelineService";
import {
  createEmptyTaskDraft,
  emptyTaskState,
  taskStatuses,
  type ProjectTask,
  type TaskDraft,
  type TaskState,
  type TaskStatus,
} from "../tasks/taskTypes";
import {
  deleteProjectTask,
  getTaskState,
  moveProjectTask,
  saveProjectTask,
} from "../tasks/taskService";
import type { ProjectMetadata } from "../workspace/projectTypes";

type TaskBoardPageProps = {
  currentProject: ProjectMetadata | null;
  agentState: AgentState;
  gitStatus: GitStatus;
  settings: AppSettings;
  taskState: TaskState;
  onTaskStateChange: (taskState: TaskState) => void;
  onOpenGit: () => void;
  onOpenHelp: () => void;
  onOpenSnapshots: () => void;
  onDocumentationChanged: () => void;
  onReviewsChanged: () => void;
  useProjectMemory: boolean;
};

export function TaskBoardPage({
  agentState,
  currentProject,
  gitStatus,
  onOpenGit,
  onOpenHelp,
  onOpenSnapshots,
  onDocumentationChanged,
  onReviewsChanged,
  settings,
  taskState,
  onTaskStateChange,
  useProjectMemory,
}: TaskBoardPageProps) {
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<MessageState | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [draft, setDraft] = useState<TaskDraft | null>(null);
  const [executionTask, setExecutionTask] = useState<ProjectTask | null>(null);
  const [runningTaskIds, setRunningTaskIds] = useState<string[]>([]);

  useEffect(() => {
    if (!currentProject) {
      onTaskStateChange(emptyTaskState);
      return;
    }

    setIsLoading(true);
    setMessage(null);
    getTaskState(currentProject.path)
      .then(onTaskStateChange)
      .catch((error) =>
        setMessage({
          type: "error",
          text: error instanceof Error ? error.message : String(error),
        }),
      )
      .finally(() => setIsLoading(false));
  }, [currentProject?.path]);

  const filteredTasks = useMemo(
    () => filterTasks(taskState.tasks, query),
    [taskState.tasks, query],
  );

  async function handleSaveTask() {
    if (!currentProject || !draft) {
      return;
    }

    setIsSaving(true);
    setMessage(null);

    try {
      const nextState = await saveProjectTask(currentProject.path, draft);
      onTaskStateChange(nextState);
      setDraft(null);
      setMessage({ type: "success", text: "Task saved." });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleMoveTask(taskId: string, status: TaskStatus) {
    if (!currentProject) {
      return;
    }

    setMessage(null);
    try {
      const nextState = await moveProjectTask(currentProject.path, taskId, status);
      onTaskStateChange(nextState);
      setMessage({ type: "success", text: `Task moved to ${status}.` });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async function refreshTasks() {
    if (!currentProject) {
      return;
    }
    try {
      onTaskStateChange(await getTaskState(currentProject.path));
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    }
  }

  function handleRunTask(task: ProjectTask) {
    if (!currentProject) {
      return;
    }
    if (runningTaskIds.includes(task.id)) {
      setMessage({ type: "error", text: "This task is already running." });
      return;
    }
    setRunningTaskIds((current) => [...current, task.id]);
    setExecutionTask(task);
    void recordTimeline(currentProject.path, "task_execution_requested", task.title);
    void recordTimeline(currentProject.path, "task_execution_plan_created", task.title);
  }

  function closeExecutionModal() {
    if (executionTask) {
      setRunningTaskIds((current) => current.filter((taskId) => taskId !== executionTask.id));
    }
    setExecutionTask(null);
  }

  async function handleDeleteTask() {
    if (!currentProject || !draft?.id) {
      return;
    }

    setIsSaving(true);
    setMessage(null);

    try {
      const nextState = await deleteProjectTask(currentProject.path, draft.id);
      onTaskStateChange(nextState);
      setDraft(null);
      setMessage({ type: "success", text: "Task deleted." });
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setIsSaving(false);
    }
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl">
        <EmptyState text="Open a project to use Task Board." />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Task Board</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Project Planning
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Track planning tasks and future agent workflow state for{" "}
            {currentProject.name}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" type="button" onClick={onOpenHelp}>
            [?] How Tasks Work
          </button>
          <button
            className="focus-ring inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
            type="button"
            onClick={() => setDraft(createEmptyTaskDraft())}
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            New Task
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          />
          <input
            className="field pl-9"
            placeholder="Search tasks, agents, files, or chat IDs"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        {isLoading ? (
          <span className="inline-flex items-center gap-2 text-sm text-slate-400">
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            Loading tasks
          </span>
        ) : null}
      </div>

      {message ? <Message message={message} /> : null}

      {taskState.tasks.length === 0 && !isLoading ? (
        <EmptyState text="No tasks yet. Create a task to start planning." />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-5 lg:grid-cols-2">
        {taskStatuses.map((status) => (
          <TaskColumn
            key={status}
            status={status}
            tasks={filteredTasks.filter((task) => task.status === status)}
            onEditTask={(task) => setDraft(taskToDraft(task))}
            onMoveTask={handleMoveTask}
            onRunTask={handleRunTask}
            runningTaskIds={runningTaskIds}
          />
        ))}
      </div>

      {draft ? (
        <TaskEditorDrawer
          draft={draft}
          isSaving={isSaving}
          onChange={setDraft}
          onClose={() => setDraft(null)}
          onDelete={handleDeleteTask}
          onSave={handleSaveTask}
        />
      ) : null}
      {executionTask ? (
        <TaskExecutionModal
          agentState={agentState}
          currentProject={currentProject}
          gitEnabled={gitStatus.isRepo}
          isTaskRunning={runningTaskIds.filter((taskId) => taskId === executionTask.id).length > 1}
          settings={settings}
          task={executionTask}
          useProjectMemory={useProjectMemory}
          onClose={closeExecutionModal}
          onOpenGit={onOpenGit}
          onOpenSnapshots={onOpenSnapshots}
          onDocumentationChanged={onDocumentationChanged}
          onReviewsChanged={onReviewsChanged}
          onTaskStateChanged={() => void refreshTasks()}
        />
      ) : null}
    </section>
  );
}

type MessageState = {
  type: "success" | "error";
  text: string;
};

function filterTasks(tasks: ProjectTask[], query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return tasks;
  }

  return tasks.filter((task) =>
    [
      task.title,
      task.description,
      task.assignedAgent ?? "",
      task.relatedChatId ?? "",
      ...task.relatedFiles,
    ]
      .join(" ")
      .toLowerCase()
      .includes(normalizedQuery),
  );
}

function taskToDraft(task: ProjectTask): TaskDraft {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    assignedAgent: task.assignedAgent ?? "",
    relatedChatId: task.relatedChatId ?? "",
    relatedFiles: task.relatedFiles,
  };
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
      {text}
    </div>
  );
}

function Message({ message }: { message: MessageState }) {
  return (
    <div
      className={`rounded-lg border px-4 py-3 text-sm ${
        message.type === "error"
          ? "border-rose-400/30 bg-rose-400/10 text-rose-100"
          : "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
      }`}
    >
      {message.text}
    </div>
  );
}
