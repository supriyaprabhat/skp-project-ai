export type BenchmarkId =
  | "react-notes-app"
  | "node-rest-api"
  | "laravel-crm-mini"
  | "portfolio-website"
  | "flutter-task-app";

export type BenchmarkStatus = "completed" | "failed" | "blocked";

export type BenchmarkScoreKey =
  | "planning"
  | "taskBreakdown"
  | "codeQuality"
  | "buildSuccess"
  | "testSuccess"
  | "documentation"
  | "security"
  | "projectStructure"
  | "agentEfficiency"
  | "overall";

export type BenchmarkScores = Record<BenchmarkScoreKey, number>;

export type AgentEvaluationScore = {
  tasksCompleted: number;
  retries: number;
  errors: number;
  approvalRequests: number;
  failedExecutions: number;
  toolUsage: number;
  averageCompletionTimeSeconds: number;
};

export type ModelEvaluationScore = {
  planningQuality: number;
  codeQuality: number;
  tokenUsage: number;
  speed: number;
  benchmarkScore: number;
};

export type BenchmarkDefinition = {
  id: BenchmarkId;
  name: string;
  framework: string;
  description: string;
  features: string[];
  workflow: string[];
  requiredTools: string[];
  recommendedAgents: string[];
};

export type BenchmarkRun = {
  id: string;
  benchmarkId: BenchmarkId;
  benchmarkName: string;
  skpVersion: string;
  modelProvider: string;
  modelName: string;
  agentsUsed: string[];
  status: BenchmarkStatus;
  startedAt: string;
  completedAt?: string;
  durationSeconds: number;
  scores: BenchmarkScores;
  agentScores: Record<string, AgentEvaluationScore>;
  modelScores: Record<string, ModelEvaluationScore>;
  buildStatus: "passed" | "failed" | "not_run" | "blocked";
  testStatus: "passed" | "failed" | "not_run" | "blocked";
  failures: string[];
  fixes: string[];
  weakAreas: string[];
  regressionDetected: boolean;
  regressionStatus: string;
  releaseGateStatus: string;
  reportPath?: string;
};

export type BenchmarkState = {
  runs: BenchmarkRun[];
  latestScore: number | null;
  bestScore: number | null;
  regressionStatus: string;
  releaseGateStatus: string;
  latestReportPath: string | null;
};

export const emptyBenchmarkState: BenchmarkState = {
  runs: [],
  latestScore: null,
  bestScore: null,
  regressionStatus: "No benchmark runs yet",
  releaseGateStatus: "Not evaluated",
  latestReportPath: null,
};
