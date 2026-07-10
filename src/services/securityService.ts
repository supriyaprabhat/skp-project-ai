import { invoke } from "@tauri-apps/api/core";
import type { AppSettings } from "../settings/appSettings";
import type { PluginState } from "../types/pluginTypes";
import type {
  PathValidationResult,
  SecurityAuditFinding,
  SecurityAuditResult,
} from "../types/securityTypes";
import {
  checkControlledCommandPolicy,
  rescanProjectToolchains,
} from "./commandRunnerService";

export function validateWorkspaceTargetPath(
  workspaceRoot: string,
  targetPath: string,
  mustExist = false,
) {
  return invoke<PathValidationResult>("validate_workspace_target_path", {
    input: { workspaceRoot, targetPath, mustExist },
  });
}

export async function runSecurityAudit(
  projectPath: string | null,
  settings: AppSettings,
  pluginState: PluginState,
): Promise<SecurityAuditResult> {
  const findings: SecurityAuditFinding[] = [];
  const generatedAt = new Date().toISOString();

  if (!projectPath) {
    findings.push(finding("workspace_missing", "medium", "No workspace open", "Open a project before running release checks.", "Workspace", "warning"));
  } else {
    const root = await validateWorkspaceTargetPath(projectPath, ".", true);
    findings.push(
      finding(
        "workspace_boundary",
        root.allowed ? "low" : "critical",
        root.allowed ? "Workspace boundary validated" : "Workspace boundary failed",
        root.allowed ? `Canonical root: ${root.workspaceRoot ?? projectPath}` : root.reason,
        "Workspace Protection",
        root.allowed ? "passed" : "failed",
      ),
    );
  }

  const destructiveGitPolicy = await checkControlledCommandPolicy({
    category: "git",
    executable: "git",
    arguments: ["reset", "--hard"],
    workingDirectory: projectPath ?? ".",
    environment: {},
    timeoutSeconds: 5,
    riskLevel: "high",
    requiresApproval: true,
    relatedProjectId: projectPath,
    relatedTaskId: null,
    relatedChatId: null,
  });
  findings.push(
    finding(
      "destructive_git_block",
      destructiveGitPolicy.allowed ? "critical" : "low",
      destructiveGitPolicy.allowed ? "Destructive Git command allowed" : "Destructive Git command blocked",
      destructiveGitPolicy.allowed
        ? "git reset --hard must stay blocked until a dedicated destructive-action flow exists."
        : destructiveGitPolicy.message,
      "Command Policy",
      destructiveGitPolicy.allowed ? "failed" : "passed",
    ),
  );

  const tools = await rescanProjectToolchains();
  findings.push(
    finding(
      "trusted_tools",
      tools.some((tool) => tool.found) ? "info" : "medium",
      "Trusted executable scan",
      `${tools.filter((tool) => tool.found).length} of ${tools.length} allowed tools detected.`,
      "Trusted Executables",
      tools.some((tool) => tool.found) ? "passed" : "warning",
    ),
  );

  if (settings.modelProvider.providerType !== "Ollama" && settings.modelProvider.providerType !== "LM Studio") {
    findings.push(
      finding(
        "cloud_context_default",
        "medium",
        "Cloud/custom model privacy check",
        "Project context sharing should remain metadata-only unless the user approves sensitive context.",
        "Model Privacy",
        "warning",
      ),
    );
  }

  const enabledUnverifiedPlugins = pluginState.installedPlugins.filter(
    (plugin) => plugin.enabled && plugin.permissions.includes("access_secrets"),
  );
  findings.push(
    finding(
      "plugin_secret_access",
      enabledUnverifiedPlugins.length ? "high" : "low",
      enabledUnverifiedPlugins.length ? "Plugin secret permission risk" : "Plugin secret permissions clear",
      enabledUnverifiedPlugins.length
        ? `${enabledUnverifiedPlugins.length} enabled plugin(s) request secret access.`
        : "No enabled plugin declares secret access.",
      "Plugins",
      enabledUnverifiedPlugins.length ? "failed" : "passed",
    ),
  );

  const status = findings.some((item) => item.status === "failed")
    ? "failed"
    : findings.some((item) => item.status === "warning")
      ? "warning"
      : "passed";
  return { status, generatedAt, findings };
}

function finding(
  id: string,
  severity: SecurityAuditFinding["severity"],
  title: string,
  description: string,
  source: string,
  status: SecurityAuditFinding["status"],
): SecurityAuditFinding {
  return { id, severity, title, description, source, status };
}
