import type { FileOperationContext } from "../types/fileOperationTypes";
import type { SnapshotMetadata } from "../types/snapshotTypes";
import { readFile, listBackups, getSnapshotFile } from "./fileOperationService";
import { createCodeReview } from "./reviewStorageService";

type ProposedReviewInput = {
  actionType: string;
  afterContent: string;
  agentId?: string | null;
  filePath: string;
  taskId?: string | null;
  chatId?: string | null;
};

export async function createPendingReview(
  context: FileOperationContext,
  input: ProposedReviewInput,
) {
  const beforeContent = await readExistingContent(context, input.filePath);
  return createCodeReview(context.projectPath, {
    actionType: normalizeAction(input.actionType),
    filePath: input.filePath,
    beforeContent,
    afterContent: input.afterContent,
    taskId: input.taskId ?? null,
    chatId: input.chatId ?? null,
    agentId: input.agentId ?? null,
    status: "pending",
  });
}

export async function createReviewFromSnapshot(
  context: FileOperationContext,
  snapshot: SnapshotMetadata,
  agentId?: string | null,
  taskId?: string | null,
  chatId?: string | null,
) {
  const beforeContent = await getSnapshotFile(context.projectPath, snapshot.id)
    .then((result) => result.content)
    .catch(() => "");
  const afterContent = snapshot.action === "delete_file"
    ? ""
    : await readExistingContent(context, snapshot.filePath);
  const backups = await listBackups(context.projectPath).catch(() => []);
  const backup = [...backups]
    .reverse()
    .find((item) => item.filePath === snapshot.filePath && item.action === snapshot.action);

  return createCodeReview(context.projectPath, {
    actionType: normalizeAction(snapshot.action),
    filePath: snapshot.filePath,
    beforeContent,
    afterContent,
    snapshotId: snapshot.id,
    backupId: backup?.id ?? null,
    taskId: snapshot.relatedTaskId ?? taskId ?? null,
    chatId: snapshot.relatedChatId ?? chatId ?? null,
    agentId: agentId ?? null,
    status: "accepted",
  });
}

async function readExistingContent(context: FileOperationContext, filePath: string) {
  return readFile(context, filePath)
    .then((result) => result.content)
    .catch(() => "");
}

function normalizeAction(action: string) {
  if (action === "create_file") {
    return "created";
  }
  if (action === "delete_file") {
    return "deleted";
  }
  if (action === "edit_file" || action === "write_file") {
    return "edited";
  }
  return action;
}
