import { useEffect, useMemo, useState } from "react";
import { Play, RefreshCw, ShieldCheck, Wrench } from "lucide-react";
import {
  detectFrameworkProject,
  generateProjectBootstrapRequest,
  getFrameworkBootstrapRegistry,
  runProjectBootstrap,
  verifyProjectBootstrapTools,
} from "../services/projectBootstrapService";
import type {
  BootstrapCommandPlan,
  BootstrapProjectType,
  BootstrapRegistryEntry,
  ProjectInitializationDetection,
  ToolchainStatus,
} from "../types/projectBootstrapTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type ProjectBootstrapPageProps = {
  currentProject: ProjectMetadata | null;
  onEnvironmentScanRequested: () => void;
};

export function ProjectBootstrapPage({
  currentProject,
  onEnvironmentScanRequested,
}: ProjectBootstrapPageProps) {
  const [registry, setRegistry] = useState<BootstrapRegistryEntry[]>([]);
  const [projectType, setProjectType] = useState<BootstrapProjectType>("react-vite");
  const [projectName, setProjectName] = useState("");
  const [detection, setDetection] = useState<ProjectInitializationDetection | null>(null);
  const [tools, setTools] = useState<ToolchainStatus[]>([]);
  const [plan, setPlan] = useState<BootstrapCommandPlan | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const selected = useMemo(
    () => registry.find((item) => item.id === projectType) ?? null,
    [registry, projectType],
  );

  useEffect(() => {
    void getFrameworkBootstrapRegistry()
      .then(setRegistry)
      .catch((error) => setMessage({ type: "error", text: String(error) }));
  }, []);

  useEffect(() => {
    if (!currentProject) {
      setDetection(null);
      setTools([]);
      setPlan(null);
      return;
    }
    setProjectName(currentProject.name);
    void refreshDetection();
  }, [currentProject?.path]);

  async function refreshDetection() {
    if (!currentProject) {
      return;
    }
    await run("Project detection refreshed.", async () => {
      setDetection(await detectFrameworkProject(currentProject.path));
    });
  }

  async function verifyTools() {
    if (!currentProject) {
      return;
    }
    await run("Toolchain check completed.", async () => {
      setTools(await verifyProjectBootstrapTools(currentProject.path, projectType, projectName));
    });
  }

  async function generatePlan() {
    if (!currentProject) {
      return;
    }
    await run("Bootstrap request generated in .skp/bootstrap/.", async () => {
      const nextPlan = await generateProjectBootstrapRequest(
        currentProject.path,
        projectType,
        projectName,
      );
      setPlan(nextPlan);
    });
  }

  async function executeBootstrap() {
    if (!currentProject) {
      return;
    }
    const confirmed = window.confirm(
      "Run the official framework bootstrap command now? This may install dependencies and can take several minutes.",
    );
    if (!confirmed) {
      return;
    }
    await run("Bootstrap completed and project validated.", async () => {
      const result = await runProjectBootstrap(
        currentProject.path,
        projectType,
        projectName,
        true,
      );
      setPlan(result.plan);
      setDetection(result.validation);
      onEnvironmentScanRequested();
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

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl space-y-5">
        <Header />
        <div className="rounded-lg border border-dashed border-slate-800 bg-slate-900/50 p-8 text-center">
          <p className="text-sm text-slate-400">Open or create a project folder to use Project Bootstrap.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <Header />

      {message ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.type === "success"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
              : "border-rose-400/30 bg-rose-400/10 text-rose-100"
          }`}
          role="status"
        >
          {message.text}
        </div>
      ) : null}

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="grid gap-4 lg:grid-cols-[1fr_1fr_auto]">
          <label className="space-y-2">
            <span className="text-sm font-medium text-slate-200">Project type</span>
            <select
              className="input"
              value={projectType}
              onChange={(event) => setProjectType(event.target.value as BootstrapProjectType)}
            >
              {registry.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-2">
            <span className="text-sm font-medium text-slate-200">Project name</span>
            <input
              className="input"
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
              placeholder={currentProject.name}
            />
          </label>
          <div className="flex items-end">
            <button className="btn-secondary w-full" disabled={isBusy} type="button" onClick={refreshDetection}>
              <RefreshCw aria-hidden="true" className="h-4 w-4" />
              Detect
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <StatusCard detection={detection} projectPath={currentProject.path} />
        <RegistryCard entry={selected} />
      </div>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={verifyTools}>
            <Wrench aria-hidden="true" className="h-4 w-4" />
            Verify Required Tools
          </button>
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={generatePlan}>
            <ShieldCheck aria-hidden="true" className="h-4 w-4" />
            Generate Bootstrap Request
          </button>
          <button className="btn-primary" disabled={isBusy} type="button" onClick={executeBootstrap}>
            <Play aria-hidden="true" className="h-4 w-4" />
            Run Official Bootstrap
          </button>
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-500">
          SKP blocks agent-created framework base folders until this flow validates the official project initializer output.
        </p>
      </section>

      <ToolchainPanel tools={tools} />
      <CommandPlanPanel plan={plan} />
    </section>
  );
}

function Header() {
  return (
    <div>
      <p className="text-sm font-medium text-cyan-300">Phase 33</p>
      <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
        Project Bootstrap
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
        Create a valid framework project with the official CLI before agents generate modules,
        routes, source files, or configuration.
      </p>
    </div>
  );
}

function StatusCard({
  detection,
  projectPath,
}: {
  detection: ProjectInitializationDetection | null;
  projectPath: string;
}) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Initialization Status</h3>
      <p className="mt-3 text-sm text-slate-400">{projectPath}</p>
      <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/60 p-4">
        <p className={detection?.initialized ? "text-emerald-200" : "text-amber-200"}>
          {detection?.message ?? "Detection has not run yet."}
        </p>
        {detection ? (
          <p className="mt-2 text-xs text-slate-500">
            Matched: {detection.matchedFiles.join(", ") || "None"}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function RegistryCard({ entry }: { entry: BootstrapRegistryEntry | null }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Bootstrap Registry</h3>
      {entry ? (
        <div className="mt-4 space-y-3 text-sm">
          <InfoLine label="Strategy" value={entry.bootstrapStrategy} />
          <InfoLine label="Required tools" value={entry.requiredTools.join(", ")} />
          <InfoLine label="Expected files" value={entry.expectedFiles.join(", ")} />
          <InfoLine label="Dev command" value={entry.devCommand ?? "None"} />
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-400">Loading registry...</p>
      )}
    </section>
  );
}

function ToolchainPanel({ tools }: { tools: ToolchainStatus[] }) {
  if (tools.length === 0) {
    return null;
  }
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Toolchain Status</h3>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {tools.map((tool) => (
          <div key={tool.tool} className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
            <p className="font-medium text-slate-100">{tool.tool}</p>
            <p className={tool.available ? "mt-1 text-sm text-emerald-200" : "mt-1 text-sm text-rose-200"}>
              {tool.available ? `Available ${tool.version ?? ""}` : "Missing"}
            </p>
            {!tool.available ? (
              <p className="mt-2 text-xs text-slate-500">{tool.installHint}</p>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

function CommandPlanPanel({ plan }: { plan: BootstrapCommandPlan | null }) {
  if (!plan) {
    return null;
  }
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Bootstrap Command Review</h3>
      <div className="mt-4 space-y-3">
        <CommandBlock label="Create project" value={plan.createCommand} />
        <CommandBlock label="Install dependencies" value={plan.dependencyCommand} />
        {plan.buildCommand ? <CommandBlock label="Build" value={plan.buildCommand} /> : null}
        {plan.testCommand ? <CommandBlock label="Test" value={plan.testCommand} /> : null}
      </div>
      {plan.warnings.length > 0 ? (
        <div className="mt-4 rounded-lg border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
          {plan.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function CommandBlock({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <pre className="mt-2 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm text-cyan-100">
        {value}
      </pre>
    </div>
  );
}

function InfoLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-2 border-b border-slate-800 pb-2 last:border-b-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-right text-slate-200">{value}</span>
    </div>
  );
}
