export type FileTextResult = {
  path: string;
  relativePath: string;
  content: string;
};

export type FileListResult = {
  files: string[];
};

export type FileSearchMatch = {
  path: string;
  lineNumber: number;
  preview: string;
};

export type FileOperationContext = {
  accessMode: string;
  projectPath: string;
  requestApproval?: (request: PendingApproval) => Promise<boolean>;
};
import type { PendingApproval } from "../permissions/permissionTypes";

