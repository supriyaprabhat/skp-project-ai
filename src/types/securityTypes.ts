export type SecuritySeverity = "info" | "low" | "medium" | "high" | "critical";
export type SecurityAuditStatus = "passed" | "warning" | "failed";

export type PathValidationResult = {
  allowed: boolean;
  reason: string;
  canonicalPath?: string;
  workspaceRoot?: string;
};

export type SecurityAuditFinding = {
  id: string;
  severity: SecuritySeverity;
  title: string;
  description: string;
  source: string;
  status: SecurityAuditStatus;
};

export type SecurityAuditResult = {
  status: SecurityAuditStatus;
  generatedAt: string;
  findings: SecurityAuditFinding[];
};
