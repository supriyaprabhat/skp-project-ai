export const taskStatuses = [
  "Todo",
  "In Progress",
  "Done",
  "Blocked",
  "Failed",
] as const;

export type TaskStatus = (typeof taskStatuses)[number];

export type ProjectTask = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  assignedAgent: string | null;
  relatedChatId: string | null;
  relatedFiles: string[];
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
};

export type TaskState = {
  tasks: ProjectTask[];
};

export type TaskDraft = {
  id?: string;
  title: string;
  description: string;
  status: TaskStatus;
  assignedAgent: string;
  relatedChatId: string;
  relatedFiles: string[];
};

export const emptyTaskState: TaskState = {
  tasks: [],
};

export function createEmptyTaskDraft(): TaskDraft {
  return {
    title: "",
    description: "",
    status: "Todo",
    assignedAgent: "",
    relatedChatId: "",
    relatedFiles: [],
  };
}

