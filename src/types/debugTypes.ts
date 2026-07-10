export type DebugRiskLevel = "Low" | "Medium" | "High";

export type DebugReportStatus =
  | "analyzed"
  | "pending_review"
  | "applied"
  | "rejected"
  | "task_created"
  | "failed";

export type DebugProposedFileChange = {
  path: string;
  actionType: "create_file" | "write_file" | "edit_file" | "delete_file";
  beforeContent?: string;
  afterContent?: string;
  explanation: string;
};

export type DebugAnalysis = {
  errorText: string;
  summary: string;
  likelyCause: string;
  relatedFiles: string[];
  proposedFix: string;
  proposedFixSteps: string[];
  proposedFileChanges: DebugProposedFileChange[];
  riskLevel: DebugRiskLevel;
  confidence: number;
  needsMoreInfo: boolean;
};

export type DebugReport = {
  id: string;
  timestamp: string;
  errorText: string;
  summary: string;
  likelyCause: string;
  relatedFiles: string[];
  proposedFix: string;
  status: DebugReportStatus;
  taskId: string | null;
  chatId: string | null;
  agentId: string;
};

export type DebugReportState = {
  reports: DebugReport[];
  recentReports: DebugReport[];
  unresolvedCount: number;
  lastStatus: string | null;
};

export const emptyDebugReportState: DebugReportState = {
  reports: [],
  recentReports: [],
  unresolvedCount: 0,
  lastStatus: null,
};
