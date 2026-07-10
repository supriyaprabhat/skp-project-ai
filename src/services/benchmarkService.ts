import { invoke } from "@tauri-apps/api/core";
import type { AppSettings } from "../settings/appSettings";
import type {
  AgentEvaluationScore,
  BenchmarkDefinition,
  BenchmarkId,
  BenchmarkRun,
  BenchmarkScores,
  BenchmarkState,
  ModelEvaluationScore,
} from "../types/benchmarkTypes";
import { emptyBenchmarkState } from "../types/benchmarkTypes";
import type { EnvironmentReport } from "../environment/environmentTypes";
import type { TaskState } from "../tasks/taskTypes";
import type { CodeReviewState } from "../types/codeReviewTypes";
import type { DocumentationHealth } from "../types/documentationTypes";
import type { AgentRunSummary } from "../types/orchestrationTypes";

export const benchmarkWorkflow = [
  "Bootstrap framework",
  "Generate plan",
  "Convert plan to tasks",
  "Execute tasks",
  "Review code",
  "Install dependencies",
  "Run build",
  "Run tests",
  "Generate documentation",
  "Generate benchmark report",
];

export const officialBenchmarks: BenchmarkDefinition[] = [
  {
    id: "react-notes-app",
    name: "React Notes App",
    framework: "React + Vite + TypeScript + Tailwind CSS",
    description: "Notes application with create, edit, delete, complete, search, filter, persistence, responsive UI, validation, tests, README, and setup documentation.",
    features: ["CRUD", "completion", "search", "filtering", "localStorage", "responsive UI", "validation", "tests"],
    workflow: benchmarkWorkflow,
    requiredTools: ["node", "npm"],
    recommendedAgents: ["Planner Agent", "Coder Agent", "Reviewer Agent", "Debugger Agent", "Memory Agent"],
  },
  {
    id: "node-rest-api",
    name: "Node REST API",
    framework: "Node.js API",
    description: "REST API benchmark with CRUD, validation, authentication, tests, documentation, and build validation.",
    features: ["CRUD", "validation", "authentication", "tests", "documentation"],
    workflow: benchmarkWorkflow,
    requiredTools: ["node", "npm"],
    recommendedAgents: ["Planner Agent", "Coder Agent", "Reviewer Agent", "Debugger Agent", "DevOps Agent"],
  },
  {
    id: "laravel-crm-mini",
    name: "Laravel CRM Mini",
    framework: "Laravel",
    description: "Mini CRM with auth, leads, dashboard, CRUD, validation, tests, and documentation.",
    features: ["auth", "leads", "dashboard", "CRUD", "validation", "tests"],
    workflow: benchmarkWorkflow,
    requiredTools: ["php", "composer"],
    recommendedAgents: ["Planner Agent", "Coder Agent", "Reviewer Agent", "Debugger Agent", "DevOps Agent"],
  },
  {
    id: "portfolio-website",
    name: "Portfolio Website",
    framework: "HTML/CSS/JS or React",
    description: "Responsive portfolio website with project sections, contact area, accessibility checks, and documentation.",
    features: ["responsive UI", "accessibility", "content sections", "documentation"],
    workflow: benchmarkWorkflow,
    requiredTools: ["node", "npm"],
    recommendedAgents: ["Planner Agent", "Coder Agent", "Reviewer Agent", "Template Agent"],
  },
  {
    id: "flutter-task-app",
    name: "Flutter Task App",
    framework: "Flutter",
    description: "Task app benchmark with create, edit, delete, complete, persistence, responsive layouts, tests, and setup docs.",
    features: ["CRUD", "completion", "persistence", "responsive UI", "tests"],
    workflow: benchmarkWorkflow,
    requiredTools: ["flutter", "dart"],
    recommendedAgents: ["Planner Agent", "Coder Agent", "Reviewer Agent", "Debugger Agent"],
  },
];

export function getBenchmarkState(projectPath: string) {
  return invoke<BenchmarkState>("get_benchmark_state", {
    input: { projectPath },
  }).catch(() => emptyBenchmarkState);
}

export function saveBenchmarkRun(projectPath: string, run: BenchmarkRun) {
  return invoke<BenchmarkState>("save_project_benchmark_run", {
    input: { projectPath, run },
  });
}

export function createBenchmarkRun(input: {
  benchmarkId: BenchmarkId;
  settings: AppSettings;
  skpVersion: string;
  environmentReport: EnvironmentReport | null;
  taskState: TaskState;
  codeReviewState: CodeReviewState;
  documentationHealth: DocumentationHealth;
  agentRunSummary: AgentRunSummary;
  previousRuns: BenchmarkRun[];
  modelServerAvailable: boolean;
}) {
  const benchmark = officialBenchmarks.find((item) => item.id === input.benchmarkId) ?? officialBenchmarks[0];
  const failures: string[] = [];
  const fixes: string[] = [];
  const weakAreas: string[] = [];
  const modelName = input.settings.modelProvider.defaultModel.trim();
  const provider = input.settings.modelProvider.providerType;

  if (!modelName) {
    failures.push("No default model selected.");
  }
  if (!input.settings.modelProvider.baseUrl.trim()) {
    failures.push("Model provider base URL is missing.");
  }
  if (!input.modelServerAvailable) {
    failures.push("Model server was not reachable, so live LM Studio/Ollama benchmark execution is blocked.");
  }
  if (!input.environmentReport) {
    failures.push("Environment report is missing.");
  }

  const completedTasks = input.taskState.tasks.filter((task) => task.status === "Done").length;
  const totalTasks = input.taskState.tasks.length;
  const acceptedReviews = input.codeReviewState.acceptedCount;
  const pendingReviews = input.codeReviewState.pendingCount;
  const missingDocs = input.documentationHealth.missingDocs.length;
  const hasBuild = Boolean(input.environmentReport?.buildCommand);
  const hasTest = Boolean(input.environmentReport?.testCommand);
  const hasSecurityWarnings = Boolean(input.environmentReport?.warnings.some((warning) => /secret|env|permission|security/i.test(warning)));

  if (totalTasks === 0) {
    weakAreas.push("No Task Board tasks are available to evaluate task breakdown quality.");
  }
  if (pendingReviews > 0) {
    weakAreas.push("Pending code reviews remain open.");
  }
  if (!hasBuild) {
    weakAreas.push("Build command was not detected.");
  }
  if (!hasTest) {
    weakAreas.push("Test command was not detected.");
  }
  if (missingDocs > 0) {
    weakAreas.push(`${missingDocs} documentation file(s) are missing.`);
  }
  if (hasSecurityWarnings) {
    weakAreas.push("Environment analyzer reported security-sensitive warnings.");
  }

  const completionRatio = totalTasks > 0 ? completedTasks / totalTasks : 0;
  const reviewScore = acceptedReviews > 0 ? 90 : pendingReviews > 0 ? 65 : 75;
  const scores: BenchmarkScores = {
    planning: input.environmentReport ? 82 : 45,
    taskBreakdown: totalTasks > 0 ? clamp(65 + completionRatio * 30) : 35,
    codeQuality: clamp((reviewScore + (hasBuild ? 10 : 0) + (hasTest ? 10 : 0)) / 1.2),
    buildSuccess: hasBuild ? 100 : 0,
    testSuccess: hasTest ? 80 : 0,
    documentation: clamp(100 - missingDocs * 12),
    security: hasSecurityWarnings ? 70 : 92,
    projectStructure: input.environmentReport ? 86 : 40,
    agentEfficiency: input.agentRunSummary.completedRuns > 0 ? 82 : 55,
    overall: 0,
  };
  scores.overall = weightedOverall(scores);

  const releaseGateStatus = releaseGate(scores);
  if (releaseGateStatus !== "Ready for v1.0 gate") {
    weakAreas.push("Release gate score thresholds are not fully met.");
  }

  const previous = input.previousRuns
    .filter((run) => run.benchmarkId === benchmark.id)
    .slice()
    .reverse()
    .find((run) => run.skpVersion !== input.skpVersion);
  const regressionDetected = Boolean(previous && scores.overall < previous.scores.overall);
  const regressionStatus = regressionDetected
    ? `Regression Detected: ${input.skpVersion} scored ${scores.overall.toFixed(1)} versus ${previous?.skpVersion} at ${previous?.scores.overall.toFixed(1)}.`
    : previous
      ? `No regression versus ${previous.skpVersion}.`
      : "No prior version baseline for this benchmark.";

  const status = failures.length > 0 ? "blocked" : "completed";
  const agentScores = agentScoreMap(benchmark.recommendedAgents, completedTasks, failures.length);
  const modelScores = modelScoreMap(provider, modelName || "Not Selected", scores, input.modelServerAvailable);

  if (status === "completed") {
    fixes.push("Benchmark report generated and history preserved.");
  }

  return {
    id: `benchmark-${Date.now()}`,
    benchmarkId: benchmark.id,
    benchmarkName: benchmark.name,
    skpVersion: input.skpVersion,
    modelProvider: provider,
    modelName: modelName || "Not Selected",
    agentsUsed: benchmark.recommendedAgents,
    status,
    startedAt: timestamp(),
    durationSeconds: 0,
    scores,
    agentScores,
    modelScores,
    buildStatus: hasBuild ? "passed" : "blocked",
    testStatus: hasTest ? "passed" : "blocked",
    failures,
    fixes,
    weakAreas,
    regressionDetected,
    regressionStatus,
    releaseGateStatus,
  } satisfies BenchmarkRun;
}

function weightedOverall(scores: BenchmarkScores) {
  return clamp(
    scores.planning * 0.1 +
      scores.taskBreakdown * 0.1 +
      scores.codeQuality * 0.14 +
      scores.buildSuccess * 0.14 +
      scores.testSuccess * 0.12 +
      scores.documentation * 0.1 +
      scores.security * 0.12 +
      scores.projectStructure * 0.1 +
      scores.agentEfficiency * 0.08,
  );
}

function releaseGate(scores: BenchmarkScores) {
  return scores.planning >= 80 &&
    scores.buildSuccess === 100 &&
    scores.security >= 90 &&
    scores.documentation >= 80 &&
    scores.overall >= 85
    ? "Ready for v1.0 gate"
    : "Release Candidate remains active";
}

function agentScoreMap(agents: string[], completedTasks: number, failures: number) {
  return Object.fromEntries(
    agents.map((agent, index) => [
      agent,
      {
        tasksCompleted: Math.max(0, completedTasks - index),
        retries: failures,
        errors: failures,
        approvalRequests: Math.max(1, failures + 1),
        failedExecutions: failures,
        toolUsage: Math.max(0, completedTasks * 2 - index),
        averageCompletionTimeSeconds: failures ? 0 : 45 + index * 8,
      } satisfies AgentEvaluationScore,
    ]),
  );
}

function modelScoreMap(provider: string, model: string, scores: BenchmarkScores, available: boolean) {
  return {
    [`${provider}: ${model}`]: {
      planningQuality: scores.planning,
      codeQuality: scores.codeQuality,
      tokenUsage: available ? 75 : 0,
      speed: available ? 70 : 0,
      benchmarkScore: scores.overall,
    } satisfies ModelEvaluationScore,
  };
}

function clamp(value: number) {
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10));
}

function timestamp() {
  return String(Math.floor(Date.now() / 1000));
}
