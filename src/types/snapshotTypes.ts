export type SnapshotMetadata = {
  id: string;
  timestamp: string;
  action: string;
  filePath: string;
  originalContentHash: string;
  newContentHash: string;
  relatedTaskId: string | null;
  relatedChatId: string | null;
};

export type BackupMetadata = {
  id: string;
  timestamp: string;
  action: string;
  filePath: string;
  backupPath: string;
  contentHash: string;
};

export type FileOperationSummary = {
  totalSnapshots: number;
  pendingBackups: number;
  lastModification: string | null;
};

export const emptyFileOperationSummary: FileOperationSummary = {
  totalSnapshots: 0,
  pendingBackups: 0,
  lastModification: null,
};

