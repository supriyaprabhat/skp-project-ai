import { BarChart3, FileText, Loader2, Play, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { testModelProviderConnection } from "../chat/modelProviderClient";
import {
  createBenchmarkRun,
  getBenchmarkState,
  officialBenchmarks,
  saveBenchmarkRun,
} from "../services/benchmarkService";
import { recordTimeline } from "../services/timelineService";
import type { AppSettings } from "../settings/appSettings";
import type { EnvironmentReport } from "../environment/environmentTypes";
import type { TaskState } from "../tasks/taskTypes";
import type { CodeReviewState } from "../types/codeReviewTypes";
import type { DocumentationHealth } from "../types/documentationTypes";
import type { AgentRunSummary } from "../types/orchestrationTypes";
import type {
  BenchmarkId,
  BenchmarkRun,
  BenchmarkState,
} from "../types/benchmarkTypes";
import { emptyBenchmarkState } from "../types/benchmarkTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type BenchmarkCenterPageProps = {
  agentRunSummary: AgentRunSummary;
  codeReviewState: CodeReviewState;
  currentProject: ProjectMetadata | null;
  documentationHealth: DocumentationHealth;
  environmentReport: EnvironmentReport | null;
  releaseVersion: string;
  settings: AppSettings;
  state: BenchmarkState;
  taskState: TaskState;
  onStateChange: (state: BenchmarkState) => void;
};

export function BenchmarkCenterPage({
  agentRunSummary,
  codeReviewState,
  currentProject,
  documentationHealth,
  environmentReport,
  releaseVersion,
  settings,
  state,
  taskState,
  onStateChange,
}: BenchmarkCenterPageProps) {
  const [selectedBenchmarkId, setSelectedBenchmarkId] =
    useState<BenchmarkId>("react-notes-app");
  const [isRunning, setIsRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const selectedBenchmark = useMemo(
    () =>
      officialBenchmarks.find((benchmark) => benchmark.id === selectedBenchmarkId) ??
      officialBenchmarks[0],
    [selectedBenchmarkId],
  );

  useEffect(() => {
    if (currentProject) {
      void refresh();
    } else {
      onStateChange(emptyBenchmarkState);
    }
  }, [currentProject?.path]);

  async function refresh() {
    if (!currentProject) {
      return;
    }
    onStateChange(await getBenchmarkState(currentProject.path));
  }

  async function runBenchmark() {
    if (!currentProject) {
      setMessage("Open a project to run benchmarks.");
      return;
    }
    setIsRunning(true);
    setMessage(null);
    try {
      await recordTimeline(
        currentProject.path,
        "benchmark_started",
        selectedBenchmark.name,
      );
      let modelServerAvailable = false;
      try {
        await testModelProviderConnection(settings);
        modelServerAvailable = true;
      } catch {
        modelServerAvailable = false;
      }
      const run = createBenchmarkRun({
        benchmarkId: selectedBenchmark.id,
        settings,
        skpVersion: releaseVersion,
        environmentReport,
        taskState,
        codeReviewState,
        documentationHealth,
        agentRunSummary,
        previousRuns: state.runs,
        modelServerAvailable,
      });
      const nextState = await saveBenchmarkRun(currentProject.path, run);
      onStateChange(nextState);
      setMessage(
        run.status === "blocked"
          ? "Benchmark report generated with blocked items. Resolve failures and rerun."
          : "Benchmark completed and report generated.",
      );
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      setMessage(text);
      if (currentProject) {
        await recordTimeline(currentProject.path, "benchmark_failed", text);
      }
    } finally {
      setIsRunning(false);
    }
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Open a project to use Benchmark Center.
      </section>
    );
  }

  const latestRun = state.runs.length > 0 ? state.runs[state.runs.length - 1] : undefined;

  return (
    <section className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Benchmark Center</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Agent Evaluation and Release Gate
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
            Run repeatable benchmark projects, compare SKP versions, score agent
            behavior, detect regressions, and keep RC status honest before v1.0.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary inline-flex items-center gap-2" type="button" onClick={() => void refresh()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
          <button
            className="btn-primary inline-flex items-center gap-2"
            disabled={isRunning}
            type="button"
            onClick={() => void runBenchmark()}
          >
            {isRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Run Benchmark
          </button>
        </div>
      </div>

      {message ? (
        <div className="rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 text-sm text-cyan-100">
          {message}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Metric label="Latest score" value={formatScore(state.latestScore)} />
        <Metric label="Best score" value={formatScore(state.bestScore)} />
        <Metric label="History" value={`${state.runs.length} run(s)`} />
        <Metric label="Regression" value={state.regressionStatus} />
      </div>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Available Benchmarks</h3>
        <div className="mt-4 grid gap-3 lg:grid-cols-5">
          {officialBenchmarks.map((benchmark) => (
            <button
              key={benchmark.id}
              className={`rounded-lg border p-4 text-left transition ${
                selectedBenchmark.id === benchmark.id
                  ? "border-cyan-400/50 bg-cyan-400/10"
                  : "border-slate-800 bg-slate-950/50 hover:border-slate-700"
              }`}
              type="button"
              onClick={() => setSelectedBenchmarkId(benchmark.id)}
            >
              <p className="text-sm font-semibold text-white">{benchmark.name}</p>
              <p className="mt-1 text-xs text-slate-500">{benchmark.framework}</p>
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/50 p-4">
          <p className="text-sm text-slate-300">{selectedBenchmark.description}</p>
          <p className="mt-3 text-xs uppercase tracking-wide text-slate-500">Features</p>
          <p className="mt-1 text-sm text-slate-300">{selectedBenchmark.features.join(", ")}</p>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Panel title="Run Benchmark">
          <ol className="space-y-2 text-sm text-slate-300">
            {selectedBenchmark.workflow.map((step) => (
              <li key={step} className="rounded-lg border border-slate-800 bg-slate-950/50 px-3 py-2">
                {step}
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title="Release Gate">
          <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
            <p className="text-sm font-semibold text-white">{state.releaseGateStatus}</p>
            <p className="mt-2 text-sm leading-6 text-slate-400">
              Recommended v1.0 thresholds: Planning 80+, Build Success 100,
              Security 90+, Documentation 80+, Overall 85+.
            </p>
          </div>
        </Panel>
      </section>

      {latestRun ? (
        <section className="grid gap-4 xl:grid-cols-3">
          <Panel title="Latest Score Breakdown">
            <ScoreGrid run={latestRun} />
          </Panel>
          <Panel title="Agent Scores">
            <AgentScores run={latestRun} />
          </Panel>
          <Panel title="Model Scores">
            <ModelScores run={latestRun} />
          </Panel>
        </section>
      ) : null}

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-cyan-300" />
          <h3 className="text-lg font-semibold text-white">Benchmark History</h3>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2">Benchmark</th>
                <th className="px-3 py-2">Version</th>
                <th className="px-3 py-2">Model</th>
                <th className="px-3 py-2">Score</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Regression</th>
              </tr>
            </thead>
            <tbody>
              {state.runs.slice().reverse().map((run) => (
                <tr key={run.id} className="border-t border-slate-800 text-slate-300">
                  <td className="px-3 py-2">{run.benchmarkName}</td>
                  <td className="px-3 py-2">{run.skpVersion}</td>
                  <td className="px-3 py-2">{run.modelName}</td>
                  <td className="px-3 py-2">{run.scores.overall.toFixed(1)}</td>
                  <td className="px-3 py-2">{run.status}</td>
                  <td className="px-3 py-2">{run.regressionDetected ? "Regression Detected" : "No"}</td>
                </tr>
              ))}
              {state.runs.length === 0 ? (
                <tr>
                  <td className="px-3 py-6 text-center text-slate-500" colSpan={6}>
                    No benchmark runs yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-cyan-300" />
          <h3 className="text-lg font-semibold text-white">Reports</h3>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Metric label="Latest report" value={state.latestReportPath ?? "No report generated"} />
          <Metric label="Root report" value="BENCHMARK_REPORT.md" />
        </div>
      </section>
    </section>
  );
}

function Panel({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 break-words text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}

function ScoreGrid({ run }: { run: BenchmarkRun }) {
  return (
    <div className="grid gap-2">
      {Object.entries(run.scores).map(([key, value]) => (
        <Metric key={key} label={formatKey(key)} value={value.toFixed(1)} />
      ))}
    </div>
  );
}

function AgentScores({ run }: { run: BenchmarkRun }) {
  return (
    <div className="space-y-2">
      {Object.entries(run.agentScores).map(([agent, score]) => (
        <Metric
          key={agent}
          label={agent}
          value={`${score.tasksCompleted} task(s), ${score.errors} error(s), ${score.toolUsage} tool use`}
        />
      ))}
    </div>
  );
}

function ModelScores({ run }: { run: BenchmarkRun }) {
  return (
    <div className="space-y-2">
      {Object.entries(run.modelScores).map(([model, score]) => (
        <Metric
          key={model}
          label={model}
          value={`planning ${score.planningQuality}, code ${score.codeQuality}, speed ${score.speed}`}
        />
      ))}
    </div>
  );
}

function formatScore(value: number | null) {
  return value === null ? "No score" : value.toFixed(1);
}

function formatKey(value: string) {
  return value.replace(/[A-Z]/g, (match) => ` ${match}`).replace(/^./, (match) => match.toUpperCase());
}
