import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import { createEnvFromExample, getEnvironmentSetupState } from "../services/environmentConfigService";
import { installProjectMissingDependencies, validateProjectWithCommands } from "../services/commandRunnerService";
import type { AppSettings } from "../settings/appSettings";
import type { EnvironmentSetupState } from "../types/projectReadinessTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type ProjectSetupPageProps = {
  currentProject: ProjectMetadata | null;
  settings: AppSettings;
  onOpenCommands: () => void;
  onRescanEnvironment: () => void;
};

const tabs = ["Readiness", "Environment", "Database", "Dependencies", "Validation", "Logs"] as const;

export function ProjectSetupPage({
  currentProject,
  onOpenCommands,
  onRescanEnvironment,
}: ProjectSetupPageProps) {
  const [state, setState] = useState<EnvironmentSetupState | null>(null);
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>("Readiness");
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const missingRequired = useMemo(
    () => state?.variables.filter((item) => item.required && item.status !== "valid") ?? [],
    [state],
  );

  useEffect(() => {
    if (!currentProject) {
      setState(null);
      return;
    }
    void refresh();
  }, [currentProject?.path]);

  async function refresh() {
    if (!currentProject) {
      return;
    }
    await run("Project setup state refreshed.", async () => {
      setState(await getEnvironmentSetupState(currentProject.path));
    });
  }

  async function createEnv() {
    if (!currentProject) {
      return;
    }
    if (!window.confirm("Create .env from .env.example? Secret placeholders will be left empty.")) {
      return;
    }
    await run(".env created from .env.example.", async () => {
      setState(await createEnvFromExample(currentProject.path));
    });
  }

  async function installDependencies() {
    if (!currentProject) {
      return;
    }
    if (!window.confirm("Install missing dependencies through the Controlled Command Runner?")) {
      return;
    }
    await run("Dependency workflow completed.", async () => {
      await installProjectMissingDependencies(currentProject.path);
      setState(await getEnvironmentSetupState(currentProject.path));
    });
  }

  async function validateProject() {
    if (!currentProject) {
      return;
    }
    await run("Validation workflow completed.", async () => {
      await validateProjectWithCommands(currentProject.path);
      onRescanEnvironment();
      setState(await getEnvironmentSetupState(currentProject.path));
    });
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
          <p className="text-sm font-medium text-cyan-300">Phase 35</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">Project Setup</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
            Verify readiness before project-specific coding. Secret environment values stay masked
            and are never sent to AI context.
          </p>
        </div>
        <button className="btn-secondary" disabled={!currentProject || isBusy} type="button" onClick={refresh}>
          {isBusy ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <RefreshCw aria-hidden="true" className="h-4 w-4" />}
          Refresh
        </button>
      </div>

      {!currentProject ? (
        <div className="rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-8 text-center">
          <p className="text-sm text-slate-400">Open a project to use Project Setup.</p>
        </div>
      ) : null}

      {message ? (
        <div className={`rounded-lg border px-4 py-3 text-sm ${message.type === "success" ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100" : "border-rose-400/30 bg-rose-400/10 text-rose-100"}`}>
          {message.text}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            className={`rounded-lg px-3 py-2 text-sm ${activeTab === tab ? "bg-cyan-400 text-slate-950" : "border border-slate-700 text-slate-300 hover:bg-slate-900"}`}
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {state ? (
        <>
          {activeTab === "Readiness" ? (
            <ReadinessPanel state={state} onOpenCommands={onOpenCommands} />
          ) : activeTab === "Environment" ? (
            <EnvironmentPanel state={state} onCreateEnv={createEnv} />
          ) : activeTab === "Database" ? (
            <DatabasePanel state={state} />
          ) : activeTab === "Dependencies" ? (
            <DependencyPanel state={state} onInstall={installDependencies} onOpenCommands={onOpenCommands} />
          ) : activeTab === "Validation" ? (
            <ValidationPanel state={state} onValidate={validateProject} />
          ) : (
            <LogsPanel />
          )}
        </>
      ) : currentProject ? (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-8 text-center text-sm text-slate-400">
          Project setup state has not loaded yet.
        </div>
      ) : null}

      {missingRequired.length > 0 ? (
        <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
          Missing required variables: {missingRequired.map((item) => item.key).join(", ")}
        </div>
      ) : null}
    </section>
  );
}

function ReadinessPanel({
  onOpenCommands,
  state,
}: {
  onOpenCommands: () => void;
  state: EnvironmentSetupState;
}) {
  const ready = state.readiness.status === "Ready" || state.readiness.status === "Ready with Warnings";
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <div className="flex items-center gap-3">
        {ready ? <CheckCircle2 className="h-5 w-5 text-emerald-300" /> : <ShieldAlert className="h-5 w-5 text-amber-300" />}
        <h3 className="text-lg font-semibold text-white">Project Readiness: {state.readiness.status}</h3>
      </div>
      <ListBlock title="Blockers" items={state.readiness.blockers} />
      <ListBlock title="Warnings" items={state.readiness.warnings} />
      {!ready ? (
        <button className="btn-primary mt-4" type="button" onClick={onOpenCommands}>
          Open Command Runner
        </button>
      ) : null}
    </section>
  );
}

function EnvironmentPanel({
  onCreateEnv,
  state,
}: {
  onCreateEnv: () => void;
  state: EnvironmentSetupState;
}) {
  return (
    <section className="space-y-5">
      <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-white">Environment Files</h3>
          <button className="btn-secondary" type="button" onClick={onCreateEnv}>
            Create .env from .env.example
          </button>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {state.envFiles.map((file) => (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4" key={file.path}>
              <p className="font-medium text-slate-100">{file.path}</p>
              <p className="mt-1 text-sm text-slate-400">{file.exists ? "Exists" : "Missing"} · {file.variableCount} variables</p>
              <p className="mt-1 text-xs text-slate-500">Missing vs example: {file.missingComparedWithExample.join(", ") || "None"}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Variables</h3>
        <div className="mt-4 max-h-[32rem] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Key</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {state.variables.map((variable) => (
                <tr key={`${variable.source}-${variable.key}`}>
                  <td className="py-2 pr-3 font-medium text-slate-200">{variable.key}{variable.required ? " *" : ""}</td>
                  <td className="py-2 pr-3 text-slate-400">{variable.category}</td>
                  <td className="py-2 pr-3 text-slate-400">{variable.status}</td>
                  <td className="py-2 pr-3 text-slate-500">{variable.maskedValue || "not set"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function DatabasePanel({ state }: { state: EnvironmentSetupState }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Database</h3>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <InfoTile label="Driver" value={state.database.detectedDriver ?? "Not detected"} />
        <InfoTile label="Readiness" value={state.database.readinessStatus} />
        <InfoTile label="Connection" value={state.database.connectionStatus} />
        <InfoTile label="Migrations" value={state.database.migrationStatus} />
      </div>
      <p className="mt-4 text-sm text-slate-500">
        Credentials are never displayed. Migration commands are higher risk and must go through the Controlled Command Runner.
      </p>
    </section>
  );
}

function DependencyPanel({
  onInstall,
  onOpenCommands,
  state,
}: {
  onInstall: () => void;
  onOpenCommands: () => void;
  state: EnvironmentSetupState;
}) {
  const dependencyBlockers = state.readiness.blockers.filter((item) => item.toLowerCase().includes("dependencies"));
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Dependencies</h3>
      <ListBlock title="Dependency blockers" items={dependencyBlockers} />
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="btn-primary" type="button" onClick={onInstall}>
          Install Missing Dependencies
        </button>
        <button className="btn-secondary" type="button" onClick={onOpenCommands}>
          View Command Runner
        </button>
      </div>
    </section>
  );
}

function ValidationPanel({
  onValidate,
  state,
}: {
  onValidate: () => void;
  state: EnvironmentSetupState;
}) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Validation</h3>
      <ListBlock title="Validation blockers" items={state.readiness.blockers.filter((item) => item.toLowerCase().includes("validation") || item.toLowerCase().includes("environment report"))} />
      <button className="btn-primary mt-4" type="button" onClick={onValidate}>
        Run Validation Checks
      </button>
    </section>
  );
}

function LogsPanel() {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Logs</h3>
      <p className="mt-3 text-sm text-slate-400">
        Configuration reports are written to `.skp/reports/project-readiness.md`. Command logs are written to `.skp/logs/commands/`.
      </p>
    </section>
  );
}

function ListBlock({ items, title }: { items: string[]; title: string }) {
  return (
    <div className="mt-4">
      <p className="text-sm font-medium text-slate-300">{title}</p>
      {items.length > 0 ? (
        <ul className="mt-2 space-y-1 text-sm text-slate-400">
          {items.map((item) => (
            <li key={item}>- {item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-slate-500">None</p>
      )}
    </div>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-sm font-medium text-slate-100">{value}</p>
    </div>
  );
}
