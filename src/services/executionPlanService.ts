import type { AgentDefinition } from "../agents/agentTypes";
import type { ProjectTask } from "../tasks/taskTypes";
import type { TaskExecutionPlan } from "../types/taskExecutionTypes";

export function createExecutionPlan(
  task: ProjectTask,
  selectedAgent: AgentDefinition | null,
  selectedAgentLabel: string,
): TaskExecutionPlan {
  const affectedFiles = [...new Set(task.relatedFiles.filter(Boolean))];
  const requiresCoding = codingIntent(task);
  const steps = [
    {
      id: "context",
      title: "Read project context",
      description: "Review project summary, environment report, task details, and memory context.",
      status: "pending" as const,
    },
    {
      id: "plan",
      title: "Create execution approach",
      description: "Let the selected agent break the task into safe tool-backed actions.",
      status: "pending" as const,
    },
    {
      id: "tools",
      title: requiresCoding ? "Execute approved file tools" : "Execute approved SKP tools",
      description: requiresCoding
        ? "Use file operation tools only; backups and snapshots are created by the file engine."
        : "Use allowed read/task/memory/VS Code tools. No shell commands are available.",
      status: "pending" as const,
    },
    {
      id: "status",
      title: "Update task status",
      description: "Mark the task Done, Failed, or Blocked based on the result.",
      status: "pending" as const,
    },
  ];

  return {
    id: `exec-${Date.now()}`,
    task,
    selectedAgent,
    selectedAgentLabel,
    steps,
    affectedFiles,
    requiredApprovals: [
      "User approval before execution starts",
      "Permission approval for any protected tool call",
      requiresCoding ? "Backup and snapshot before file modifications" : "",
    ].filter(Boolean),
  };
}

function codingIntent(task: ProjectTask) {
  const text = `${task.title} ${task.description}`.toLowerCase();
  return /\b(code|file|edit|create|write|implement|fix|component|page|service)\b/.test(text);
}
