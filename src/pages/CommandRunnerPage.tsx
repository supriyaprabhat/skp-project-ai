import { useEffect, useMemo, useState } from "react";
import { Copy, Loader2, Play, RefreshCw, ShieldCheck } from "lucide-react";
import { CommandLogViewer } from "../components/CommandLogViewer/CommandLogViewer";
import { CommandProgressPanel } from "../components/CommandProgressPanel/CommandProgressPanel";
import { RunningProcessesPanel } from "../components/RunningProcessesPanel/RunningProcessesPanel";
import {
  checkProjectPermission,
  recordProjectApprovalDecision,
} from "../permissions/permissionService";
import {
  checkControlledCommandPolicy,
  commandPreview,
  executeProjectCommand,
  getProjectDependencyState,
  installProjectMissingDependencies,
  rescanProjectToolchains,
  validateProjectWithCommands,
} from "../services/commandRunnerService";
import type { AppSettings } from "../settings/appSettings";
import type { PermissionActionType } from "../permissions/permissionTypes";
import type {
  CommandPolicyResult,
  ControlledCommandRequest,
  ControlledCommandResult,
  DependencyState,
  ResolvedExecutable,
} from "../types/commandTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type CommandRunnerPageProps = {
  currentProject: ProjectMetadata | null;
  settings: AppSettings;
};

export function CommandRunnerPage({ currentProject, settings }: CommandRunnerPageProps) {
  const [toolchains, setToolchains] = useState<ResolvedExecutable[]>([]);
  const [dependencyState, setDependencyState] = useState<DependencyState | null>(null);
  const [request, setRequest] = useState<ControlledCommandRequest>(() =>
    createVersionRequest(currentProject?.path ?? "", settings.commands.defaultCommandTimeout),
  );
  const [policy, setPolicy] = useState<CommandPolicyResult | null>(null);
  const [results, setResults] = useState<ControlledCommandResult[]>([]);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const latest = results[0] ?? null;
  const preview = useMemo(() => commandPreview(request), [request]);

  useEffect(() => {
    const projectPath = currentProject?.path ?? "";
    setRequest(createVersionRequest(projectPath, settings.commands.defaultCommandTimeout));
    if (projectPath) {
      void refreshDependencyState(projectPath);
    } else {
      setDependencyState(null);
    }
    void refreshToolchains();
  }, [currentProject?.path, settings.commands.defaultCommandTimeout]);

  async function refreshToolchains() {
    await run("Toolchains scanned.", async () => {
      setToolchains(await rescanProjectToolchains());
    });
  }

  async function refreshDependencyState(projectPath = currentProject?.path) {
    if (!projectPath) {
      return;
    }
    await run("Dependency state refreshed.", async () => {
      setDependencyState(await getProjectDependencyState(projectPath));
    });
  }

  async function reviewCommand() {
    await run("Command policy checked.", async () => {
      setPolicy(await checkControlledCommandPolicy(request));
    });
  }

  async function executeCommand() {
    const checked = policy ?? (await checkControlledCommandPolicy(request));
    setPolicy(checked);
    if (!checked.allowed) {
      setMessage({ type: "error", text: checked.message });
      return;
    }
    const approved = await ensureCommandPermission(request, preview);
    if (!approved) {
      return;
    }
    await run("Command completed.", async () => {
      const optimistic = {
        id: request.id ?? `command-${Date.now()}`,
        status: "running" as const,
        startedAt: new Date().toISOString(),
        completedAt: null,
        exitCode: null,
        stdout: [],
        stderr: [],
        errorMessage: null,
        logPath: null,
      };
      setResults((current) => [optimistic, ...current].slice(0, 20));
      const result = await executeProjectCommand({ ...request, id: optimistic.id });
      setResults((current) =>
        [result, ...current.filter((item) => item.id !== optimistic.id)].slice(0, 20),
      );
    });
  }

  async function installDependencies() {
    if (!currentProject) {
      return;
    }
    if (!window.confirm("Install missing dependencies with approved structured commands?")) {
      return;
    }
    const approved = await ensurePermission(
      "install_package",
      "Install missing dependencies through the Controlled Command Runner.",
      "medium",
    );
    if (!approved) {
      return;
    }
    await run("Dependency installation completed.", async () => {
      const next = await installProjectMissingDependencies(currentProject.path);
      setResults((current) => [...next.reverse(), ...current].slice(0, 20));
      await refreshDependencyState(currentProject.path);
    });
  }

  async function validateProject() {
    if (!currentProject) {
      return;
    }
    const approved = await ensurePermission(
      "run_command",
      "Run project validation commands through the Controlled Command Runner.",
      "low",
    );
    if (!approved) {
      return;
    }
    await run("Project validation completed.", async () => {
      const validation = await validateProjectWithCommands(currentProject.path);
      setResults((current) => [...validation.commands.reverse(), ...current].slice(0, 20));
    });
  }

  async function ensureCommandPermission(
    commandRequest: ControlledCommandRequest,
    description: string,
  ) {
    const actionType: PermissionActionType =
      commandRequest.category === "dependency_install"
        ? "install_package"
        : commandRequest.category === "git"
          ? "git_action"
          : "run_command";
    return ensurePermission(actionType, description, commandRequest.riskLevel);
  }

  async function ensurePermission(
    actionType: PermissionActionType,
    description: string,
    riskLevel: "low" | "medium" | "high",
  ) {
    if (!currentProject) {
      setMessage({ type: "error", text: "Open a project first." });
      return false;
    }
    const permission = await checkProjectPermission(
      currentProject.path,
      settings.accessMode,
      actionType,
      description,
    );
    if (permission.decision === "denied") {
      setMessage({ type: "error", text: permission.message });
      return false;
    }
    if (
      permission.decision === "requiresApproval" ||
      actionType === "install_package" ||
      actionType === "run_command"
    ) {
      const approved = window.confirm(`Approve command action?\n\n${description}`);
      await recordProjectApprovalDecision(
        currentProject.path,
        actionType,
        description,
        approved,
      );
      if (!approved) {
        setMessage({ type: "error", text: "Command rejected." });
        return false;
      }
    }
    void riskLevel;
    return true;
  }

  async function run(success: string, action: () => Promise<void>) {
    setIsBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ type: "success", text: success });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) });
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Phase 34</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Controlled Command Runner
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
            Execute only structured, allowlisted commands through the Tauri backend. VS Code remains
            the primary manual terminal.
          </p>
        </div>
        <button className="btn-secondary" disabled={isBusy} type="button" onClick={refreshToolchains}>
          <RefreshCw aria-hidden="true" className="h-4 w-4" />
          Rescan Toolchains
        </button>
      </div>

      {message ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.type === "success"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
              : "border-rose-400/30 bg-rose-400/10 text-rose-100"
          }`}
        >
          {message.text}
        </div>
      ) : null}

      {!currentProject ? (
        <div className="rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-8 text-center">
          <p className="text-sm text-slate-400">Open a project to run validation or dependency workflows.</p>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-2">
        <ToolchainCard toolchains={toolchains} />
        <DependencyCard
          dependencyState={dependencyState}
          disabled={!currentProject || isBusy}
          onInstall={installDependencies}
          onRefresh={() => void refreshDependencyState()}
          onValidate={validateProject}
        />
      </div>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-white">Command Review</h3>
          <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-300">
            {request.riskLevel} risk
          </span>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <TextInput
            label="Executable"
            value={request.executable}
            onChange={(executable) => setRequest({ ...request, executable })}
          />
          <TextInput
            label="Arguments"
            value={request.arguments.join(" ")}
            onChange={(value) =>
              setRequest({
                ...request,
                arguments: value.split(" ").map((item) => item.trim()).filter(Boolean),
              })
            }
          />
          <TextInput
            label="Working directory"
            value={request.workingDirectory}
            onChange={(workingDirectory) => setRequest({ ...request, workingDirectory })}
          />
          <TextInput
            label="Timeout seconds"
            value={String(request.timeoutSeconds ?? settings.commands.defaultCommandTimeout)}
            onChange={(value) => setRequest({ ...request, timeoutSeconds: Number(value) || 1 })}
          />
        </div>
        <pre className="mt-4 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm text-cyan-100">
          {preview}
        </pre>
        {policy ? (
          <div
            className={`mt-4 rounded-lg border px-4 py-3 text-sm ${
              policy.allowed
                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
                : "border-rose-400/30 bg-rose-400/10 text-rose-100"
            }`}
          >
            {policy.message}
            {policy.executablePath ? <p className="mt-1 text-xs">{policy.executablePath}</p> : null}
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={reviewCommand}>
            <ShieldCheck aria-hidden="true" className="h-4 w-4" />
            Check Policy
          </button>
          <button className="btn-primary" disabled={isBusy} type="button" onClick={executeCommand}>
            {isBusy ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Play aria-hidden="true" className="h-4 w-4" />}
            Approve and Run
          </button>
          <button
            className="btn-secondary"
            type="button"
            onClick={() => void navigator.clipboard.writeText(preview)}
          >
            <Copy aria-hidden="true" className="h-4 w-4" />
            Copy Command
          </button>
        </div>
      </section>

      <CommandProgressPanel isRunning={isBusy} result={latest} />
      <CommandLogViewer result={latest} />
      <RunningProcessesPanel processes={results} />
    </section>
  );
}

function createVersionRequest(projectPath: string, timeoutSeconds: number): ControlledCommandRequest {
  return {
    id: `command-${Date.now()}`,
    category: "validation",
    executable: "node",
    arguments: ["--version"],
    workingDirectory: projectPath || "D:\\Projects\\SKP-Project",
    environment: {},
    timeoutSeconds,
    riskLevel: "low",
    requiresApproval: true,
  };
}

function ToolchainCard({ toolchains }: { toolchains: ResolvedExecutable[] }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Toolchains</h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {toolchains.map((tool) => (
          <div key={tool.executable} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <p className="font-medium text-slate-100">{tool.executable}</p>
            <p className={tool.found ? "mt-1 text-xs text-emerald-200" : "mt-1 text-xs text-rose-200"}>
              {tool.found ? tool.version || "Found" : "Not found"}
            </p>
            {tool.path ? <p className="mt-1 truncate text-xs text-slate-500">{tool.path}</p> : null}
          </div>
        ))}
      </div>
    </section>
  );
}

function DependencyCard({
  dependencyState,
  disabled,
  onInstall,
  onRefresh,
  onValidate,
}: {
  dependencyState: DependencyState | null;
  disabled: boolean;
  onInstall: () => void;
  onRefresh: () => void;
  onValidate: () => void;
}) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Dependencies</h3>
      <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-sm">
        <p className="font-medium text-slate-100">{dependencyState?.status ?? "Unknown"}</p>
        <p className="mt-2 text-slate-400">Project: {dependencyState?.projectType ?? "None"}</p>
        <p className="text-slate-400">Package manager: {dependencyState?.packageManager ?? "Unknown"}</p>
        <p className="mt-2 text-slate-500">
          Missing: {dependencyState?.missingDependencies.join(", ") || "None"}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-secondary" disabled={disabled} type="button" onClick={onRefresh}>
          Refresh
        </button>
        <button className="btn-secondary" disabled={disabled} type="button" onClick={onValidate}>
          Revalidate Project
        </button>
        <button className="btn-primary" disabled={disabled} type="button" onClick={onInstall}>
          Install Missing Dependencies
        </button>
      </div>
      {dependencyState?.warnings.length ? (
        <div className="mt-4 rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
          {dependencyState.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function TextInput({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-300">{label}</span>
      <input className="input mt-2" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
