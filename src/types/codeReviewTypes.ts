export type CodeReviewStatus = "pending" | "accepted" | "rejected" | "restored";

export type CodeReviewRecord = {
  id: string;
  timestamp: string;
  status: CodeReviewStatus;
  actionType: string;
  filePath: string;
  beforeHash: string;
  afterHash: string;
  beforePreview: string;
  afterPreview: string;
  snapshotId: string | null;
  backupId: string | null;
  taskId: string | null;
  chatId: string | null;
  agentId: string | null;
  beforeContent: string;
  afterContent: string;
};

export type CodeReviewState = {
  reviews: CodeReviewRecord[];
  pendingCount: number;
  acceptedCount: number;
  rejectedCount: number;
};

export type CodeReviewDraft = {
  actionType: string;
  filePath: string;
  beforeContent: string;
  afterContent: string;
  snapshotId?: string | null;
  backupId?: string | null;
  taskId?: string | null;
  chatId?: string | null;
  agentId?: string | null;
  status?: CodeReviewStatus;
};

export const emptyCodeReviewState: CodeReviewState = {
  reviews: [],
  pendingCount: 0,
  acceptedCount: 0,
  rejectedCount: 0,
};
