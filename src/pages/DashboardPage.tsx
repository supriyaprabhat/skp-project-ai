import { Loader2, RefreshCw } from "lucide-react";
import { DashboardCard } from "../components/DashboardCard/DashboardCard";
import { PerformanceDashboard } from "../components/PerformanceDashboard/PerformanceDashboard";
import type { EnvironmentReport } from "../environment/environmentTypes";
import type { MemoryState } from "../memory/memoryTypes";
import type { TaskState } from "../tasks/taskTypes";
import type { PlanSummary } from "../types/planTypes";
import type { FileOperationSummary } from "../types/snapshotTypes";
import type { GitStatus } from "../types/gitTypes";
import type { PreviewSettings } from "../types/previewTypes";
import type { TemplateState } from "../types/templateTypes";
import type { DockerState } from "../types/dockerTypes";
import type { PluginState } from "../types/pluginTypes";
import type { CodeReviewState } from "../types/codeReviewTypes";
import type { DebugReportState } from "../types/debugTypes";
import type { DocumentationHealth } from "../types/documentationTypes";
import type { UpdateState } from "../types/updateTypes";
import type { HelpSectionId } from "../types/helpTypes";
import type { PerformanceMetrics } from "../types/performanceTypes";
import type { AgentRunSummary } from "../types/orchestrationTypes";
import type { BenchmarkState } from "../types/benchmarkTypes";
import type { RuntimeMode } from "../settings/appSettings";
import type { ProjectMetadata } from "../workspace/projectTypes";

type DashboardPageProps = {
  currentProject: ProjectMetadata | null;
  environmentError: string | null;
  environmentReport: EnvironmentReport | null;
  isEnvironmentLoading: boolean;
  fileOperationSummary: FileOperationSummary;
  gitStatus: GitStatus;
  previewSettings: PreviewSettings;
  dockerState: DockerState;
  runtimeMode: RuntimeMode;
  templateState: TemplateState;
  pluginState: PluginState;
  codeReviewState: CodeReviewState;
  debugReportState: DebugReportState;
  documentationHealth: DocumentationHealth;
  updateState: UpdateState;
  performanceMetrics: PerformanceMetrics;
  agentRunSummary: AgentRunSummary;
  benchmarkState: BenchmarkState;
  activeAgentCount: number;
  queuedAgentCount: number;
  recommendedPluginCount: number;
  memoryEnabled: boolean;
  memoryState: MemoryState | null;
  planSummary: PlanSummary;
  taskState: TaskState;
  settingsProvider: string;
  settingsModel: string;
  accessMode: string;
  recentHelpGuides: HelpSectionId[];
  onCancelEnvironmentScan: () => void;
  onOpenHelp: () => void;
  onRescanEnvironment: () => void;
};

export function DashboardPage({
  currentProject,
  environmentError,
  environmentReport,
  fileOperationSummary,
  gitStatus,
  previewSettings,
  dockerState,
  runtimeMode,
  templateState,
  pluginState,
  codeReviewState,
  debugReportState,
  documentationHealth,
  updateState,
  performanceMetrics,
  agentRunSummary,
  benchmarkState,
  activeAgentCount,
  queuedAgentCount,
  recommendedPluginCount,
  isEnvironmentLoading,
  memoryEnabled,
  memoryState,
  planSummary,
  taskState,
  settingsProvider,
  settingsModel,
  accessMode,
  recentHelpGuides,
  onCancelEnvironmentScan,
  onOpenHelp,
  onRescanEnvironment,
}: DashboardPageProps) {
  const taskCounts = countTasks(taskState);

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Dashboard</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Project Environment
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            SKP scans the opened project before coding work so the environment is
            understood first.
          </p>
        </div>
        <button
          className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={!currentProject || isEnvironmentLoading}
          type="button"
          onClick={onRescanEnvironment}
        >
          {isEnvironmentLoading ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
          )}
          Rescan Environment
        </button>
        <button
          className="focus-ring inline-flex items-center gap-2 rounded-lg border border-rose-400/30 px-4 py-2 text-sm font-medium text-rose-100 transition hover:bg-rose-400/10 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={!isEnvironmentLoading}
          type="button"
          onClick={onCancelEnvironmentScan}
        >
          Cancel Scan
        </button>
      </div>

      {!currentProject ? (
        <EmptyState text="Open or create a project to run the environment analyzer." />
      ) : environmentError ? (
        <Message type="error" text={environmentError} />
      ) : isEnvironmentLoading && !environmentReport ? (
        <EmptyState text="Scanning project environment..." />
      ) : environmentReport ? (
        <EnvironmentReportCard report={environmentReport} />
      ) : (
        <EmptyState text="No environment report loaded yet." />
      )}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <DashboardCard
          label="Current Project"
          value={currentProject?.name ?? "None"}
          detail={currentProject?.path ?? "Open a project to activate workspace features."}
        />
        <DashboardCard
          label="Model Provider"
          value={settingsProvider}
          detail={settingsModel || "No model selected"}
        />
        <DashboardCard label="Access Mode" value={accessMode} />
        <DashboardCard label="Runtime Mode" value={runtimeMode} />
      </div>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Project Memory</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile label="Memory in chat" value={memoryEnabled ? "Enabled" : "Disabled"} />
          <InfoTile label="Memory files" value={String(memoryState?.files.length ?? 0)} />
          <InfoTile
            label="Last memory update"
            value={formatTimestamp(memoryState?.lastUpdatedAt)}
          />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Task Board</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-5">
          <InfoTile label="Total tasks" value={String(taskCounts.total)} />
          <InfoTile label="Todo" value={String(taskCounts.todo)} />
          <InfoTile label="In Progress" value={String(taskCounts.inProgress)} />
          <InfoTile label="Done" value={String(taskCounts.done)} />
          <InfoTile label="Failed" value={String(taskCounts.failed)} />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Planning</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile
            label="Latest plan"
            value={planSummary.latestPlan?.summary ?? "No plan created"}
          />
          <InfoTile
            label="Approved plans"
            value={String(planSummary.approvedCount)}
          />
          <InfoTile
            label="Pending plans"
            value={String(planSummary.pendingCount)}
          />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Git</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-4">
          <InfoTile
            label="Repo status"
            value={gitStatus.isRepo ? "Initialized" : "Missing"}
          />
          <InfoTile label="Current branch" value={gitStatus.currentBranch ?? "None"} />
          <InfoTile
            label="Changed files"
            value={String(gitStatus.changedFiles.length)}
          />
          <InfoTile label="Last commit" value={gitStatus.lastCommit ?? "None"} />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Browser Preview</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile
            label="Preview URL"
            value={previewSettings.previewUrl ?? "Not configured"}
          />
          <InfoTile label="Preview status" value={previewSettings.status} />
          <InfoTile
            label="Detected dev command"
            value={environmentReport?.devCommand ?? "Not detected"}
          />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Docker Sandbox</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile label="Runtime mode" value={runtimeMode} />
          <InfoTile
            label="Docker status"
            value={
              dockerState.status.dockerInstalled
                ? dockerState.status.dockerRunning
                  ? "Running"
                  : "Installed, not running"
                : "Not installed"
            }
          />
          <InfoTile
            label="Active Docker profile"
            value={
              dockerState.profiles.find((profile) => profile.id === dockerState.activeProfileId)
                ?.name ?? "None"
            }
          />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Templates</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile
            label="Available templates"
            value={String(
              templateState.builtInTemplates.length + templateState.customTemplates.length,
            )}
          />
          <InfoTile
            label="Recent template used"
            value={templateState.recentTemplateUsed ?? "None"}
          />
          <InfoTile
            label="Recently created project"
            value={templateState.recentlyCreatedProject ?? "None"}
          />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Plugins</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile
            label="Installed plugins"
            value={String(pluginState.installedPlugins.length)}
          />
          <InfoTile
            label="Enabled plugins"
            value={String(
              pluginState.installedPlugins.filter((plugin) => plugin.enabled).length,
            )}
          />
          <InfoTile
            label="Recommended free plugins"
            value={String(recommendedPluginCount)}
          />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Snapshots and Backups</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile
            label="Total snapshots"
            value={String(fileOperationSummary.totalSnapshots)}
          />
          <InfoTile
            label="Pending backups"
            value={String(fileOperationSummary.pendingBackups)}
          />
          <InfoTile
            label="Last modification"
            value={formatTimestamp(fileOperationSummary.lastModification)}
          />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Code Reviews</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile label="Pending reviews" value={String(codeReviewState.pendingCount)} />
          <InfoTile label="Accepted reviews" value={String(codeReviewState.acceptedCount)} />
          <InfoTile label="Rejected reviews" value={String(codeReviewState.rejectedCount)} />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Debugger</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile
            label="Recent debug reports"
            value={String(debugReportState.recentReports.length)}
          />
          <InfoTile
            label="Unresolved debug reports"
            value={String(debugReportState.unresolvedCount)}
          />
          <InfoTile label="Last debug status" value={debugReportState.lastStatus ?? "None"} />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Agent Orchestration</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile label="Active agents" value={String(activeAgentCount)} />
          <InfoTile label="Queued tasks" value={String(queuedAgentCount)} />
          <InfoTile
            label="Completed agent runs"
            value={String(agentRunSummary.completedRuns)}
          />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Benchmark Center</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-4">
          <InfoTile
            label="Latest benchmark score"
            value={formatScore(benchmarkState.latestScore)}
          />
          <InfoTile
            label="Best benchmark score"
            value={formatScore(benchmarkState.bestScore)}
          />
          <InfoTile
            label="Benchmark history"
            value={`${benchmarkState.runs.length} run(s)`}
          />
          <InfoTile label="Regression status" value={benchmarkState.regressionStatus} />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Documentation</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile label="Documentation health" value={documentationHealth.documentationHealth} />
          <InfoTile
            label="Missing docs"
            value={String(documentationHealth.missingDocs.length)}
          />
          <InfoTile
            label="Last documentation update"
            value={formatTimestamp(documentationHealth.lastUpdatedAt)}
          />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Updates</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile label="Current version" value={updateState.currentVersion} />
          <InfoTile
            label="Update status"
            value={updateState.updateAvailable ? "Update available" : updateState.status}
          />
          <InfoTile
            label="Last checked"
            value={formatTimestamp(updateState.lastCheckedAt)}
          />
        </div>
      </section>

      <PerformanceDashboard
        environmentReport={environmentReport}
        metrics={performanceMetrics}
      />

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-white">Help Center</h3>
          <button
            className="focus-ring rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/20"
            onClick={onOpenHelp}
            type="button"
          >
            Open Quick Start
          </button>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <InfoTile label="Quick Start" value="9 guided steps" />
          <InfoTile
            label="Recently viewed guides"
            value={
              recentHelpGuides.length
                ? recentHelpGuides.map(formatGuideName).join(", ")
                : "None"
            }
          />
          <InfoTile
            label="Troubleshooting"
            value="Model, VS Code, Docker, Git, and Preview help"
          />
        </div>
      </section>
    </section>
  );
}

function EnvironmentReportCard({ report }: { report: EnvironmentReport }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <div className="grid gap-4 lg:grid-cols-3">
        <InfoTile label="Detected project type" value={report.projectType} />
        <InfoTile label="Frameworks" value={listOrNone(report.frameworks)} />
        <InfoTile label="Package managers" value={listOrNone(report.packageManagers)} />
        <InfoTile label="Dev command" value={report.devCommand ?? "Not detected"} />
        <InfoTile label="Build command" value={report.buildCommand ?? "Not detected"} />
        <InfoTile label="Test command" value={report.testCommand ?? "Not detected"} />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Panel title="Warnings" items={report.warnings} empty="No warnings detected." />
        <Panel
          title="Missing recommended files"
          items={report.missingRecommendedFiles}
          empty="No missing recommended files."
        />
      </div>

      <div className="mt-5 rounded-lg border border-slate-800 bg-slate-950/50 p-4 text-sm text-slate-400">
        Last scanned: {formatTimestamp(report.lastScannedAt)} · Files scanned:{" "}
        {report.fileCount} · Scan time: {report.scanDurationMs} ms
        {report.scanTruncated ? " · Scan limit reached" : ""}
      </div>
    </section>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 break-words text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}

function Panel({
  empty,
  items,
  title,
}: {
  empty: string;
  items: string[];
  title: string;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      {items.length > 0 ? (
        <ul className="mt-3 space-y-2 text-sm text-slate-400">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-slate-500">{empty}</p>
      )}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
      {text}
    </div>
  );
}

function Message({ text, type }: { text: string; type: "error" }) {
  return (
    <div
      className={`rounded-lg border px-4 py-3 text-sm ${
        type === "error"
          ? "border-rose-400/30 bg-rose-400/10 text-rose-100"
          : "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
      }`}
    >
      {text}
    </div>
  );
}

function listOrNone(values: string[]) {
  return values.length > 0 ? values.join(", ") : "None detected";
}

function countTasks(taskState: TaskState) {
  return {
    total: taskState.tasks.length,
    todo: taskState.tasks.filter((task) => task.status === "Todo").length,
    inProgress: taskState.tasks.filter((task) => task.status === "In Progress").length,
    done: taskState.tasks.filter((task) => task.status === "Done").length,
    failed: taskState.tasks.filter((task) => task.status === "Failed").length,
  };
}

function formatTimestamp(value: string | null | undefined) {
  const seconds = Number(value);

  if (!Number.isFinite(seconds) || seconds <= 0) {
    return "Unknown";
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(seconds * 1000));
}

function formatScore(value: number | null) {
  return value === null ? "No score" : value.toFixed(1);
}

function formatGuideName(value: string) {
  return value
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
