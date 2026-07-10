import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "./components/layout/AppShell";
import { AppLogsPanel } from "./components/AppLogsPanel/AppLogsPanel";
import { CommandPalette } from "./components/CommandPalette/CommandPalette";
import { InteractiveTour } from "./components/InteractiveTour/InteractiveTour";
import { OnboardingWizard } from "./components/OnboardingWizard/OnboardingWizard";
import { ReleaseCandidateBanner } from "./components/ReleaseCandidateBanner";
import { ToastHost, type ToastMessage } from "./components/ToastHost/ToastHost";
import { AboutPage } from "./pages/AboutPage";
import { AgentsPage } from "./pages/AgentsPage";
import { BackupRecoveryPage } from "./pages/BackupRecoveryPage";
import { BenchmarkCenterPage } from "./pages/BenchmarkCenterPage";
import { ChatPage } from "./pages/ChatPage";
import { CommandRunnerPage } from "./pages/CommandRunnerPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DockerPage } from "./pages/DockerPage";
import { DocumentationPage } from "./pages/DocumentationPage";
import { FileExplorerPage } from "./pages/FileExplorerPage";
import { GitPage } from "./pages/GitPage";
import { HelpCenterPage } from "./pages/HelpCenterPage";
import { MemoryPage } from "./pages/MemoryPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { PreviewPage } from "./pages/PreviewPage";
import { ProjectBootstrapPage } from "./pages/ProjectBootstrapPage";
import { ProjectSetupPage } from "./pages/ProjectSetupPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { PluginsPage } from "./pages/PluginsPage";
import { ReviewHistoryPage } from "./pages/ReviewHistoryPage";
import { SecurityPage } from "./pages/SecurityPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SnapshotManagerPage } from "./pages/SnapshotManagerPage";
import { TaskBoardPage } from "./pages/TaskBoardPage";
import { TemplatesPage } from "./pages/TemplatesPage";
import { UpdateManagerPage } from "./pages/UpdateManagerPage";
import { VSCodePage } from "./pages/VSCodePage";
import { VoicePage } from "./pages/VoicePage";
import {
  defaultSettings,
  hasSettingsErrors,
  validateSettings,
  type AppSettings,
  type SettingsErrors,
} from "./settings/appSettings";
import { loadSettings, resetSettings, saveSettings } from "./settings/settingsStorage";
import { createChatSession, loadChatStore, saveChatStore } from "./chat/chatStorage";
import { testModelProviderConnection } from "./chat/modelProviderClient";
import type {
  ProjectInitializationResult,
  ProjectMetadata,
  WorkspaceState,
} from "./workspace/projectTypes";
import { loadWorkspaceState, saveOpenedProject } from "./workspace/workspaceStorage";
import {
  createNewProject,
  openExistingProject,
  reopenProject,
} from "./workspace/workspaceService";
import type { NavigationItem } from "./components/layout/navigation";
import type { EnvironmentReport } from "./environment/environmentTypes";
import { rescanEnvironmentOptimized } from "./environment/environmentService";
import type { MemoryState } from "./memory/memoryTypes";
import { getMemoryState } from "./memory/memoryService";
import {
  defaultMemoryPreferences,
  loadMemoryPreferences,
  saveMemoryPreferences,
} from "./memory/memoryPreferences";
import { emptyTaskState, type TaskState } from "./tasks/taskTypes";
import { getTaskState } from "./tasks/taskService";
import { emptyAgentState, type AgentState } from "./agents/agentTypes";
import { getAgentState } from "./agents/agentService";
import {
  emptyFileOperationSummary,
  type FileOperationSummary,
} from "./types/snapshotTypes";
import { getFileOperationSummary } from "./services/fileOperationService";
import { getPlanSummary } from "./services/planStorageService";
import { emptyPlanSummary, type PlanSummary } from "./types/planTypes";
import { getGitStatus } from "./services/gitService";
import { emptyGitStatus, type GitStatus } from "./types/gitTypes";
import { emptyTemplateState, type TemplateState } from "./types/templateTypes";
import { loadTemplateState } from "./services/templateService";
import { getPreviewSettings } from "./services/previewService";
import { emptyPreviewSettings, type PreviewSettings } from "./types/previewTypes";
import { getDockerState } from "./services/dockerService";
import { emptyDockerState, type DockerState } from "./types/dockerTypes";
import { getVoiceSettings, saveVoiceSettings } from "./services/voiceService";
import { emptyVoiceSettings, type VoiceSettings } from "./types/voiceTypes";
import { getPluginState } from "./services/pluginService";
import { recommendedFreePlugins } from "./services/pluginRecommendationService";
import { emptyPluginState, type PluginState } from "./types/pluginTypes";
import { getCodeReviewState } from "./services/reviewStorageService";
import { emptyCodeReviewState, type CodeReviewState } from "./types/codeReviewTypes";
import { getDebugReportState } from "./services/debugReportService";
import { emptyDebugReportState, type DebugReportState } from "./types/debugTypes";
import { getDocumentationHealth } from "./services/documentationService";
import {
  emptyDocumentationHealth,
  type DocumentationHealth,
} from "./types/documentationTypes";
import {
  checkForUpdates,
  getProjectUpdateSettings,
  loadUpdateState,
  saveProjectUpdateSettings,
  saveUpdateState,
} from "./services/updateService";
import {
  emptyUpdateSettings,
  emptyUpdateState,
  type UpdateSettings,
  type UpdateState,
} from "./types/updateTypes";
import {
  emptyPerformanceMetrics,
  type PerformanceMetrics,
} from "./types/performanceTypes";
import {
  emptyAgentRunSummary,
  type AgentRunSummary,
  type AgentWorkflowRun,
} from "./types/orchestrationTypes";
import {
  completeOnboarding,
  loadOnboardingState,
  resetOnboarding,
} from "./services/onboardingService";
import { clearAppLogs, createAppLog, loadAppLogs } from "./services/appLogService";
import type { AppLogEntry } from "./types/appLogTypes";
import {
  applySettingsBundle,
  exportSettingsBundle,
  parseSettingsBundle,
} from "./services/settingsImportExportService";
import type { CommandPaletteCommand } from "./types/commandPaletteTypes";
import { openProjectInVsCode } from "./services/vscodeService";
import { recordTimeline } from "./services/timelineService";
import type { HelpSectionId } from "./types/helpTypes";
import { loadRecentHelpGuides, saveRecentHelpGuide } from "./services/helpService";
import { loadWalkthroughState, saveWalkthroughState } from "./services/walkthroughService";
import {
  loadEnvironmentCache,
  performanceSettingsHash,
  saveEnvironmentCache,
} from "./services/cacheService";
import { getPerformanceMetrics } from "./services/performanceService";
import { getAgentRunSummary } from "./services/orchestratorService";
import { getReleaseInfo } from "./services/releaseService";
import type { ReleaseInfo } from "./types/releaseTypes";
import {
  emptyBenchmarkState,
  type BenchmarkState,
} from "./types/benchmarkTypes";
import { getBenchmarkState } from "./services/benchmarkService";

export default function App() {
  const [activePage, setActivePage] = useState<NavigationItem>("Dashboard");
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [workspaceState, setWorkspaceState] = useState<WorkspaceState>({
    currentProject: null,
    recentProjects: [],
  });
  const [settingsErrors, setSettingsErrors] = useState<SettingsErrors>({});
  const [settingsMessage, setSettingsMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [workspaceMessage, setWorkspaceMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isWorkspaceBusy, setIsWorkspaceBusy] = useState(false);
  const [environmentReport, setEnvironmentReport] = useState<EnvironmentReport | null>(
    null,
  );
  const [environmentError, setEnvironmentError] = useState<string | null>(null);
  const [isEnvironmentLoading, setIsEnvironmentLoading] = useState(false);
  const [memoryState, setMemoryState] = useState<MemoryState | null>(null);
  const [memoryPreferences, setMemoryPreferences] = useState(defaultMemoryPreferences);
  const [taskState, setTaskState] = useState<TaskState>(emptyTaskState);
  const [agentState, setAgentState] = useState<AgentState>(emptyAgentState);
  const [fileOperationSummary, setFileOperationSummary] =
    useState<FileOperationSummary>(emptyFileOperationSummary);
  const [planSummary, setPlanSummary] = useState<PlanSummary>(emptyPlanSummary);
  const [gitStatus, setGitStatus] = useState<GitStatus>(emptyGitStatus);
  const [templateState, setTemplateState] = useState<TemplateState>(emptyTemplateState);
  const [previewSettings, setPreviewSettings] =
    useState<PreviewSettings>(emptyPreviewSettings);
  const [dockerState, setDockerState] = useState<DockerState>(emptyDockerState);
  const [voiceSettings, setVoiceSettings] =
    useState<VoiceSettings>(emptyVoiceSettings);
  const [pluginState, setPluginState] = useState<PluginState>(emptyPluginState);
  const [codeReviewState, setCodeReviewState] =
    useState<CodeReviewState>(emptyCodeReviewState);
  const [debugReportState, setDebugReportState] =
    useState<DebugReportState>(emptyDebugReportState);
  const [documentationHealth, setDocumentationHealth] =
    useState<DocumentationHealth>(emptyDocumentationHealth);
  const [updateSettings, setUpdateSettings] =
    useState<UpdateSettings>(emptyUpdateSettings);
  const [updateState, setUpdateState] = useState<UpdateState>(emptyUpdateState);
  const [performanceMetrics, setPerformanceMetrics] =
    useState<PerformanceMetrics>(emptyPerformanceMetrics);
  const [agentRunSummary, setAgentRunSummary] =
    useState<AgentRunSummary>(emptyAgentRunSummary);
  const [activeWorkflowRun, setActiveWorkflowRun] =
    useState<AgentWorkflowRun | null>(null);
  const [releaseInfo, setReleaseInfo] = useState<ReleaseInfo | null>(null);
  const [benchmarkState, setBenchmarkState] =
    useState<BenchmarkState>(emptyBenchmarkState);
  const [isRcBannerDismissed, setIsRcBannerDismissed] = useState(false);
  const scanRunIdRef = useRef(0);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [appLogs, setAppLogs] = useState<AppLogEntry[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [settingsExportText, setSettingsExportText] = useState<string | null>(null);
  const [settingsImportText, setSettingsImportText] = useState("");
  const [selectedHelpArticle, setSelectedHelpArticle] =
    useState<HelpSectionId>("getting-started");
  const [recentHelpGuides, setRecentHelpGuides] = useState<HelpSectionId[]>([]);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);

  useEffect(() => {
    const loadedSettings = loadSettings();
    setSettings(loadedSettings);
    void getReleaseInfo().then(setReleaseInfo).catch(() => undefined);
    setAppLogs(loadAppLogs());
    setRecentHelpGuides(loadRecentHelpGuides());
    logAppEvent("app_startup", "SKP started.", "info");
    const onboarding = loadOnboardingState();
    if (!onboarding.completed) {
      setShowOnboarding(true);
      logAppEvent("onboarding_started", "First-run onboarding opened.", "info");
    } else {
      const tourState = loadWalkthroughState();
      if (!tourState.completed && !tourState.skipped) {
        setIsTourOpen(true);
        logAppEvent("help_tour_started", "Interactive tour started.", "info");
      }
    }
    const loadedWorkspaceState = loadWorkspaceState();
    setWorkspaceState(loadedWorkspaceState);
    setMemoryPreferences(loadMemoryPreferences());
    setTemplateState(loadTemplateState());
    if (loadedWorkspaceState.currentProject) {
      void refreshTaskState(loadedWorkspaceState.currentProject.path);
      void refreshAgentState(loadedWorkspaceState.currentProject.path);
      void refreshFileOperationSummary(loadedWorkspaceState.currentProject.path);
      void refreshPlanSummary(loadedWorkspaceState.currentProject.path);
      void refreshGitStatus(loadedWorkspaceState.currentProject.path);
      void refreshPreviewSettings(loadedWorkspaceState.currentProject.path);
      void refreshDockerState(loadedWorkspaceState.currentProject.path);
      void refreshVoiceSettings(loadedWorkspaceState.currentProject.path);
      void refreshPluginState(loadedWorkspaceState.currentProject.path);
      void refreshCodeReviewState(loadedWorkspaceState.currentProject.path);
      void refreshDebugReportState(loadedWorkspaceState.currentProject.path);
      void refreshDocumentationHealth(loadedWorkspaceState.currentProject.path);
      void refreshUpdateSettings(loadedWorkspaceState.currentProject.path, true);
      void refreshPerformanceMetrics(loadedWorkspaceState.currentProject.path);
      void refreshAgentRunSummary(loadedWorkspaceState.currentProject.path);
      void refreshBenchmarkState(loadedWorkspaceState.currentProject.path);
    }
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsCommandPaletteOpen(true);
        logAppEvent("command_palette_opened", "Command palette opened.", "info");
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const commands = useMemo<CommandPaletteCommand[]>(
    () => [
      {
        id: "open-project",
        label: "Open Project",
        keywords: ["project", "folder"],
        run: () => {
          logCommand("Open Project");
          handleOpenExistingProject();
        },
      },
      {
        id: "new-chat",
        label: "New Chat",
        keywords: ["chat"],
        run: () => {
          logCommand("New Chat");
          createNewChatFromCommand();
        },
      },
      {
        id: "environment-scan",
        label: "Run Environment Scan",
        keywords: ["environment", "scan"],
        run: () => {
          logCommand("Run Environment Scan");
          void runEnvironmentScan();
        },
      },
      {
        id: "open-vscode",
        label: "Open in VS Code",
        keywords: ["vscode", "code"],
        run: () => {
          logCommand("Open in VS Code");
          void openWorkspaceInVsCode();
        },
      },
      {
        id: "task-board",
        label: "Open Task Board",
        keywords: ["tasks"],
        run: () => {
          logCommand("Open Task Board");
          setActivePage("Task Board");
        },
      },
      {
        id: "model-test",
        label: "Check Model Connection",
        keywords: ["model", "provider"],
        run: () => {
          logCommand("Check Model Connection");
          void checkModelConnection();
        },
      },
      {
        id: "settings",
        label: "Open Settings",
        keywords: ["preferences"],
        run: () => {
          logCommand("Open Settings");
          setActivePage("Settings");
        },
      },
      {
        id: "bootstrap",
        label: "Open Project Bootstrap",
        keywords: ["bootstrap", "framework", "initializer"],
        run: () => {
          logCommand("Open Project Bootstrap");
          setActivePage("Bootstrap");
        },
      },
      {
        id: "project-setup",
        label: "Open Project Setup",
        keywords: ["setup", "readiness", "environment", "database"],
        run: () => {
          logCommand("Open Project Setup");
          setActivePage("Project Setup");
        },
      },
      {
        id: "commands",
        label: "Open Command Runner",
        keywords: ["command", "terminal", "dependency", "validation"],
        run: () => {
          logCommand("Open Command Runner");
          setActivePage("Commands");
        },
      },
      {
        id: "help",
        label: "Open Help Center",
        keywords: ["help", "guide", "docs"],
        run: () => {
          logCommand("Open Help Center");
          openHelp("getting-started");
        },
      },
    ],
    [settings, workspaceState.currentProject],
  );

  function handleSettingsChange(nextSettings: AppSettings) {
    setSettings(nextSettings);
    setSettingsMessage(null);

    if (hasSettingsErrors(settingsErrors)) {
      setSettingsErrors(validateSettings(nextSettings));
    }
  }

  function handleSaveSettings() {
    const nextErrors = validateSettings(settings);
    setSettingsErrors(nextErrors);

    if (hasSettingsErrors(nextErrors)) {
      setSettingsMessage({
        type: "error",
        text: "Fix the highlighted settings before saving.",
      });
      return;
    }

    saveSettings(settings);
    setSettingsMessage({ type: "success", text: "Settings saved locally." });
    logAppEvent("settings_changed", "Settings saved locally.", "success");
    showToast("success", "Settings saved.");
  }

  function handleResetSettings() {
    const nextSettings = resetSettings();
    setSettings(nextSettings);
    setSettingsErrors({});
    setSettingsMessage({ type: "success", text: "Settings reset to defaults." });
    logAppEvent("settings_changed", "Settings reset to defaults.", "warning");
  }

  function handleApplySettings(nextSettings: AppSettings) {
    const currentHash = performanceSettingsHash(settings.performance);
    const nextHash = performanceSettingsHash(nextSettings.performance);
    setSettings(nextSettings);
    saveSettings(nextSettings);
    if (currentHash !== nextHash && workspaceState.currentProject) {
      void recordTimeline(
        workspaceState.currentProject.path,
        "cache_invalidated",
        "Performance scan settings changed.",
      );
    }
  }

  function handleAccessModeChange(accessMode: AppSettings["accessMode"]) {
    handleApplySettings({ ...settings, accessMode });
  }

  async function runWorkspaceAction(
    action: () => Promise<ProjectInitializationResult | null>,
  ) {
    setIsWorkspaceBusy(true);
    setWorkspaceMessage(null);

    try {
      const result = await action();

      if (!result) {
        return;
      }

      const { project } = result;
      setWorkspaceState(saveOpenedProject(project));
      setActiveWorkflowRun(null);
      logAppEvent("project_opened", project.path, "success");
      void runEnvironmentScan(project.path);
      void refreshMemoryState(project.path);
      void refreshTaskState(project.path);
      void refreshAgentState(project.path);
      void refreshFileOperationSummary(project.path);
      void refreshPlanSummary(project.path);
      void refreshGitStatus(project.path);
      void refreshPreviewSettings(project.path);
      void refreshDockerState(project.path);
      void refreshVoiceSettings(project.path);
      void refreshPluginState(project.path);
      void refreshCodeReviewState(project.path);
      void refreshDebugReportState(project.path);
      void refreshDocumentationHealth(project.path);
      void refreshUpdateSettings(project.path, true);
      void refreshPerformanceMetrics(project.path);
      void refreshAgentRunSummary(project.path);
      void refreshBenchmarkState(project.path);
      setWorkspaceMessage({
        type: "success",
        text: result.message,
      });
    } catch (error) {
      setWorkspaceMessage({
        type: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setIsWorkspaceBusy(false);
    }
  }

  function handleOpenExistingProject() {
    void runWorkspaceAction(openExistingProject);
  }

  function handleCreateNewProject() {
    void runWorkspaceAction(createNewProject);
  }

  function handleOpenRecentProject(project: ProjectMetadata) {
    void runWorkspaceAction(() => reopenProject(project.path));
  }

  async function runEnvironmentScan(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      return;
    }

    setIsEnvironmentLoading(true);
    setEnvironmentError(null);
    const runId = scanRunIdRef.current + 1;
    scanRunIdRef.current = runId;

    try {
      const settingsHash = performanceSettingsHash(settings.performance);
      const cachedReport = settings.performance.enableCaching
        ? loadEnvironmentCache(projectPath, settingsHash)
        : null;

      if (cachedReport) {
        setEnvironmentReport(cachedReport);
        logAppEvent("cache_used", "Environment scan cache used.", "info");
        if (workspaceState.currentProject) {
          void recordTimeline(projectPath, "cache_used", "Environment scan cache used.");
        }
        return;
      }

      if (workspaceState.currentProject) {
        void recordTimeline(projectPath, "performance_scan_started", "Environment scan started.");
      }
      const report = await rescanEnvironmentOptimized(projectPath, settings.performance);
      if (runId !== scanRunIdRef.current) {
        return;
      }
      setEnvironmentReport(report);
      if (settings.performance.enableCaching) {
        saveEnvironmentCache(projectPath, settingsHash, report);
      }
      if (report.scanTruncated) {
        showToast("info", "Environment scan reached a performance limit.");
        void recordTimeline(projectPath, "performance_warning_shown", "Environment scan limit reached.");
      }
      void recordTimeline(
        projectPath,
        "performance_scan_completed",
        `Scanned ${report.fileCount} files in ${report.scanDurationMs} ms.`,
      );
      logAppEvent("environment_scan", "Environment scan completed.", "success");
      void refreshPerformanceMetrics(projectPath);
    } catch (error) {
      setEnvironmentError(error instanceof Error ? error.message : String(error));
      logAppEvent("error", error instanceof Error ? error.message : String(error), "error");
    } finally {
      setIsEnvironmentLoading(false);
    }
  }

  function cancelEnvironmentScan() {
    scanRunIdRef.current += 1;
    setIsEnvironmentLoading(false);
    showToast("info", "Scan cancelled. Late results will be ignored.");
  }

  async function refreshMemoryState(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      return;
    }

    try {
      setMemoryState(await getMemoryState(projectPath));
    } catch {
      setMemoryState(null);
    }
  }

  async function refreshTaskState(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setTaskState(emptyTaskState);
      return;
    }

    try {
      setTaskState(await getTaskState(projectPath));
    } catch {
      setTaskState(emptyTaskState);
    }
  }

  async function refreshAgentState(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setAgentState(emptyAgentState);
      return;
    }

    try {
      setAgentState(await getAgentState(projectPath));
    } catch {
      setAgentState(emptyAgentState);
    }
  }

  async function refreshFileOperationSummary(
    projectPath = workspaceState.currentProject?.path,
  ) {
    if (!projectPath) {
      setFileOperationSummary(emptyFileOperationSummary);
      return;
    }

    try {
      setFileOperationSummary(await getFileOperationSummary(projectPath));
    } catch {
      setFileOperationSummary(emptyFileOperationSummary);
    }
  }

  async function refreshPerformanceMetrics(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setPerformanceMetrics(emptyPerformanceMetrics);
      return;
    }

    try {
      setPerformanceMetrics(await getPerformanceMetrics(projectPath));
    } catch {
      setPerformanceMetrics(emptyPerformanceMetrics);
    }
  }

  async function refreshAgentRunSummary(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setAgentRunSummary(emptyAgentRunSummary);
      return;
    }

    try {
      setAgentRunSummary(await getAgentRunSummary(projectPath));
    } catch {
      setAgentRunSummary(emptyAgentRunSummary);
    }
  }

  async function refreshBenchmarkState(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setBenchmarkState(emptyBenchmarkState);
      return;
    }

    try {
      setBenchmarkState(await getBenchmarkState(projectPath));
    } catch {
      setBenchmarkState(emptyBenchmarkState);
    }
  }

  async function refreshPlanSummary(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setPlanSummary(emptyPlanSummary);
      return;
    }

    try {
      setPlanSummary(await getPlanSummary(projectPath));
    } catch {
      setPlanSummary(emptyPlanSummary);
    }
  }

  async function refreshGitStatus(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setGitStatus(emptyGitStatus);
      return;
    }

    try {
      setGitStatus(await getGitStatus(projectPath));
    } catch {
      setGitStatus(emptyGitStatus);
    }
  }

  async function refreshPreviewSettings(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setPreviewSettings(emptyPreviewSettings);
      return;
    }

    try {
      setPreviewSettings(await getPreviewSettings(projectPath));
    } catch {
      setPreviewSettings(emptyPreviewSettings);
    }
  }

  async function refreshDockerState(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setDockerState(emptyDockerState);
      return;
    }

    try {
      setDockerState(await getDockerState(projectPath));
    } catch {
      setDockerState(emptyDockerState);
    }
  }

  async function refreshVoiceSettings(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setVoiceSettings(emptyVoiceSettings);
      return;
    }

    try {
      setVoiceSettings(await getVoiceSettings(projectPath));
    } catch {
      setVoiceSettings(emptyVoiceSettings);
    }
  }

  async function refreshPluginState(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setPluginState(emptyPluginState);
      return;
    }

    try {
      setPluginState(await getPluginState(projectPath));
    } catch {
      setPluginState(emptyPluginState);
    }
  }

  async function refreshCodeReviewState(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setCodeReviewState(emptyCodeReviewState);
      return;
    }

    try {
      setCodeReviewState(await getCodeReviewState(projectPath));
    } catch {
      setCodeReviewState(emptyCodeReviewState);
    }
  }

  async function refreshDebugReportState(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setDebugReportState(emptyDebugReportState);
      return;
    }

    try {
      setDebugReportState(await getDebugReportState(projectPath));
    } catch {
      setDebugReportState(emptyDebugReportState);
    }
  }

  async function refreshDocumentationHealth(projectPath = workspaceState.currentProject?.path) {
    if (!projectPath) {
      setDocumentationHealth(emptyDocumentationHealth);
      return;
    }

    try {
      setDocumentationHealth(await getDocumentationHealth(projectPath));
    } catch {
      setDocumentationHealth(emptyDocumentationHealth);
    }
  }

  async function refreshUpdateSettings(
    projectPath = workspaceState.currentProject?.path,
    runStartupCheck = false,
  ) {
    if (!projectPath) {
      setUpdateSettings(emptyUpdateSettings);
      setUpdateState(emptyUpdateState);
      return;
    }

    try {
      const loaded = await getProjectUpdateSettings(projectPath);
      setUpdateSettings(loaded);
      const localState = loadUpdateState();
      setUpdateState(localState);
      if (runStartupCheck && loaded.checkOnStartup) {
        const checked = await checkForUpdates(loaded, localState.skippedVersions);
        setUpdateState(saveUpdateState(checked));
      }
    } catch {
      setUpdateSettings(emptyUpdateSettings);
      setUpdateState(loadUpdateState());
    }
  }

  function handleMemoryEnabledChange(useProjectMemoryInChat: boolean) {
    const nextPreferences = { useProjectMemoryInChat };
    setMemoryPreferences(nextPreferences);
    saveMemoryPreferences(nextPreferences);
  }

  function logAppEvent(type: string, message: string, level: AppLogEntry["level"]) {
    try {
      const entry = createAppLog(type, message, level);
      setAppLogs((current) => [entry, ...current].slice(0, 500));
      if (workspaceState.currentProject) {
        void recordTimeline(workspaceState.currentProject.path, "app_log_created", `${type}: ${message}`);
      }
    } catch {
      // Local logging must never block app actions.
    }
  }

  function showToast(type: ToastMessage["type"], text: string) {
    const toast = { id: `toast-${Date.now()}`, type, text };
    setToasts((current) => [toast, ...current].slice(0, 4));
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== toast.id));
    }, 4500);
  }

  function logCommand(label: string) {
    logAppEvent("command_executed", label, "info");
    if (workspaceState.currentProject) {
      void recordTimeline(workspaceState.currentProject.path, "command_executed", label);
    }
  }

  function createNewChatFromCommand() {
    const store = loadChatStore();
    const chat = createChatSession();
    saveChatStore({ activeChatId: chat.id, chats: [chat, ...store.chats] });
    setActivePage("Chat");
    showToast("success", "New chat created.");
  }

  async function openWorkspaceInVsCode() {
    if (!workspaceState.currentProject) {
      showToast("error", "Open a project first.");
      return;
    }
    try {
      await openProjectInVsCode(workspaceState.currentProject.path);
      showToast("success", "Opened project in VS Code.");
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : String(error));
    }
  }

  async function checkModelConnection() {
    try {
      const result = await testModelProviderConnection(settings);
      logAppEvent("model_connection_tested", result.message, "success");
      showToast("success", `Connected. ${result.models.length} model(s) found.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logAppEvent("error", message, "error");
      showToast("error", message);
    }
  }

  function handleFinishOnboarding(nextSettings: AppSettings) {
    handleApplySettings(nextSettings);
    completeOnboarding();
    setShowOnboarding(false);
    logAppEvent("onboarding_completed", "First-run onboarding completed.", "success");
    showToast("success", "Onboarding complete.");
  }

  function handleResetOnboarding() {
    resetOnboarding();
    logAppEvent("onboarding_reset", "Onboarding reset.", "warning");
    setShowOnboarding(true);
  }

  function handleRunOnboarding() {
    setShowOnboarding(true);
    logAppEvent("onboarding_started", "Onboarding opened from Settings.", "info");
  }

  function handleExportSettings(includeApiKeys: boolean) {
    const exported = exportSettingsBundle(settings, voiceSettings, updateSettings, includeApiKeys);
    setSettingsExportText(exported);
    logAppEvent("settings_exported", includeApiKeys ? "Settings exported with API keys." : "Settings exported without API keys.", "success");
    showToast("success", "Settings export generated.");
  }

  function handleImportSettings(overwriteApiKeys: boolean) {
    try {
      const preview = parseSettingsBundle(settingsImportText);
      if (!window.confirm(`Apply imported settings? ${preview.warnings.join(" ")}`.trim())) {
        return;
      }
      const nextSettings = applySettingsBundle(settings, preview, overwriteApiKeys);
      handleApplySettings(nextSettings);
      setVoiceSettings(preview.bundle.voiceSettings);
      setUpdateSettings(preview.bundle.updateSettings);
      if (workspaceState.currentProject) {
        void saveVoiceSettings(workspaceState.currentProject.path, preview.bundle.voiceSettings);
        void saveProjectUpdateSettings(
          workspaceState.currentProject.path,
          preview.bundle.updateSettings,
        );
      }
      setSettingsMessage({ type: "success", text: "Settings imported." });
      logAppEvent("settings_imported", "Settings imported from JSON.", "success");
      showToast("success", "Settings imported.");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setSettingsMessage({ type: "error", text: message });
      showToast("error", message);
    }
  }

  function openHelp(articleId: HelpSectionId) {
    setSelectedHelpArticle(articleId);
    setActivePage("Help");
    setRecentHelpGuides(saveRecentHelpGuide(articleId));
    logAppEvent("help_opened", articleId, "info");
    if (workspaceState.currentProject) {
      void recordTimeline(workspaceState.currentProject.path, "help_opened", articleId);
    }
  }

  function handleHelpArticleViewed(articleId: HelpSectionId) {
    setSelectedHelpArticle(articleId);
    setRecentHelpGuides(loadRecentHelpGuides());
    if (workspaceState.currentProject) {
      void recordTimeline(workspaceState.currentProject.path, "help_article_viewed", articleId);
    }
  }

  function handleHelpSearch(query: string) {
    if (workspaceState.currentProject) {
      void recordTimeline(workspaceState.currentProject.path, "help_search_used", query);
    }
  }

  function startTour() {
    setTourIndex(0);
    setIsTourOpen(true);
    logAppEvent("help_tour_started", "Interactive tour started.", "info");
    if (workspaceState.currentProject) {
      void recordTimeline(workspaceState.currentProject.path, "help_tour_started", "Interactive tour");
    }
  }

  function completeTour() {
    saveWalkthroughState({ completed: true, skipped: false });
    setIsTourOpen(false);
    logAppEvent("help_tour_completed", "Interactive tour completed.", "success");
    if (workspaceState.currentProject) {
      void recordTimeline(workspaceState.currentProject.path, "help_tour_completed", "Interactive tour");
    }
  }

  function skipTour() {
    saveWalkthroughState({ completed: false, skipped: true });
    setIsTourOpen(false);
  }

  return (
    <>
    <AppShell
      activePage={activePage}
      currentProject={workspaceState.currentProject}
      settings={settings}
      onAccessModeChange={handleAccessModeChange}
      onPageChange={setActivePage}
    >
      <ReleaseCandidateBanner
        info={releaseInfo}
        isDismissed={isRcBannerDismissed}
        onDismiss={() => setIsRcBannerDismissed(true)}
        onOpenKnownIssues={() => setActivePage("About")}
      />
      {activePage === "Dashboard" ? (
        <DashboardPage
          currentProject={workspaceState.currentProject}
          environmentError={environmentError}
          environmentReport={environmentReport}
          isEnvironmentLoading={isEnvironmentLoading}
          memoryEnabled={memoryPreferences.useProjectMemoryInChat}
          memoryState={memoryState}
          planSummary={planSummary}
          gitStatus={gitStatus}
          previewSettings={previewSettings}
          dockerState={dockerState}
          runtimeMode={settings.runtimeMode}
          templateState={templateState}
          pluginState={pluginState}
          codeReviewState={codeReviewState}
          debugReportState={debugReportState}
          documentationHealth={documentationHealth}
          updateState={updateState}
          performanceMetrics={performanceMetrics}
          agentRunSummary={agentRunSummary}
          activeAgentCount={activeWorkflowRun?.activeAgent ? 1 : 0}
          queuedAgentCount={
            activeWorkflowRun?.queue.filter((item) =>
              ["Pending", "Running", "Waiting Approval"].includes(item.status),
            ).length ?? 0
          }
          recommendedPluginCount={recommendedFreePlugins.length}
          fileOperationSummary={fileOperationSummary}
          taskState={taskState}
          settingsProvider={settings.modelProvider.providerType}
          settingsModel={settings.modelProvider.defaultModel}
          accessMode={settings.accessMode}
          recentHelpGuides={recentHelpGuides}
          onCancelEnvironmentScan={cancelEnvironmentScan}
          onOpenHelp={() => openHelp("getting-started")}
          benchmarkState={benchmarkState}
          onRescanEnvironment={() => void runEnvironmentScan()}
        />
      ) : activePage === "Projects" ? (
        <ProjectsPage
          currentProject={workspaceState.currentProject}
          isBusy={isWorkspaceBusy}
          message={workspaceMessage}
          recentProjects={workspaceState.recentProjects}
          onCreateProject={handleCreateNewProject}
          onOpenHelp={() => openHelp("projects")}
          onOpenProject={handleOpenExistingProject}
          onOpenRecentProject={handleOpenRecentProject}
        />
      ) : activePage === "Files" ? (
        <FileExplorerPage currentProject={workspaceState.currentProject} />
      ) : activePage === "Memory" ? (
        <MemoryPage
          currentProject={workspaceState.currentProject}
          memoryState={memoryState}
          onMemoryStateChange={setMemoryState}
        />
      ) : activePage === "Task Board" ? (
        <TaskBoardPage
          agentState={agentState}
          currentProject={workspaceState.currentProject}
          gitStatus={gitStatus}
          settings={settings}
          taskState={taskState}
          useProjectMemory={memoryPreferences.useProjectMemoryInChat}
          onOpenGit={() => setActivePage("Git")}
          onOpenHelp={() => openHelp("task-board")}
          onOpenSnapshots={() => setActivePage("Snapshots")}
          onReviewsChanged={() => void refreshCodeReviewState()}
          onTaskStateChange={setTaskState}
          onDocumentationChanged={() => void refreshDocumentationHealth()}
        />
      ) : activePage === "Documentation" ? (
        <DocumentationPage
          accessMode={settings.accessMode}
          currentProject={workspaceState.currentProject}
          health={documentationHealth}
          onHealthChange={setDocumentationHealth}
        />
      ) : activePage === "Updates" ? (
        <UpdateManagerPage
          currentProject={workspaceState.currentProject}
          settings={updateSettings}
          state={updateState}
          onSettingsChange={setUpdateSettings}
          onStateChange={setUpdateState}
        />
      ) : activePage === "Git" ? (
        <GitPage
          accessMode={settings.accessMode}
          currentProject={workspaceState.currentProject}
          gitStatus={gitStatus}
          onGitStatusChange={setGitStatus}
        />
      ) : activePage === "Preview" ? (
        <PreviewPage
          currentProject={workspaceState.currentProject}
          environmentReport={environmentReport}
          previewSettings={previewSettings}
          onPreviewSettingsChange={setPreviewSettings}
        />
      ) : activePage === "Docker" ? (
        <DockerPage
          accessMode={settings.accessMode}
          currentProject={workspaceState.currentProject}
          dockerState={dockerState}
          environmentReport={environmentReport}
          onDockerStateChange={setDockerState}
        />
      ) : activePage === "Voice" ? (
        <VoicePage
          currentProject={workspaceState.currentProject}
          voiceSettings={voiceSettings}
          onVoiceSettingsChange={setVoiceSettings}
        />
      ) : activePage === "Logs" ? (
        <AppLogsPanel
          logs={appLogs}
          onClear={() => {
            setAppLogs(clearAppLogs());
            showToast("info", "App logs cleared.");
          }}
        />
      ) : activePage === "Help" ? (
        <HelpCenterPage
          selectedArticleId={selectedHelpArticle}
          onArticleViewed={handleHelpArticleViewed}
          onSearchUsed={handleHelpSearch}
          onStartTour={startTour}
        />
      ) : activePage === "Agents" ? (
        <AgentsPage
          agentState={agentState}
          currentProject={workspaceState.currentProject}
          accessMode={settings.accessMode}
          onOpenHelp={() => openHelp("agents")}
          onAgentStateChange={setAgentState}
        />
      ) : activePage === "VS Code" ? (
        <VSCodePage
          currentProject={workspaceState.currentProject}
          settings={settings}
          onSettingsChange={handleApplySettings}
        />
      ) : activePage === "Bootstrap" ? (
        <ProjectBootstrapPage
          currentProject={workspaceState.currentProject}
          onEnvironmentScanRequested={() => void runEnvironmentScan()}
        />
      ) : activePage === "Project Setup" ? (
        <ProjectSetupPage
          currentProject={workspaceState.currentProject}
          settings={settings}
          onOpenCommands={() => setActivePage("Commands")}
          onRescanEnvironment={() => void runEnvironmentScan()}
        />
      ) : activePage === "Commands" ? (
        <CommandRunnerPage
          currentProject={workspaceState.currentProject}
          settings={settings}
        />
      ) : activePage === "Security" ? (
        <SecurityPage
          currentProject={workspaceState.currentProject}
          pluginState={pluginState}
          settings={settings}
        />
      ) : activePage === "Benchmarks" ? (
        <BenchmarkCenterPage
          agentRunSummary={agentRunSummary}
          codeReviewState={codeReviewState}
          currentProject={workspaceState.currentProject}
          documentationHealth={documentationHealth}
          environmentReport={environmentReport}
          releaseVersion={releaseInfo?.version ?? "0.9.0-rc.1"}
          settings={settings}
          state={benchmarkState}
          taskState={taskState}
          onStateChange={setBenchmarkState}
        />
      ) : activePage === "Snapshots" ? (
        <SnapshotManagerPage
          accessMode={settings.accessMode}
          currentProject={workspaceState.currentProject}
          onChanged={() => {
            void refreshFileOperationSummary();
            void refreshPerformanceMetrics();
          }}
        />
      ) : activePage === "Backups" ? (
        <BackupRecoveryPage
          accessMode={settings.accessMode}
          currentProject={workspaceState.currentProject}
          retentionDays={settings.performance.snapshotRetentionDays}
          onChanged={() => {
            void refreshFileOperationSummary();
            void refreshPerformanceMetrics();
          }}
        />
      ) : activePage === "Reviews" ? (
        <ReviewHistoryPage
          accessMode={settings.accessMode}
          currentProject={workspaceState.currentProject}
          reviewState={codeReviewState}
          onOpenSnapshots={() => setActivePage("Snapshots")}
          onReviewStateChange={setCodeReviewState}
        />
      ) : activePage === "Templates" ? (
        <TemplatesPage onTemplateStateChange={setTemplateState} />
      ) : activePage === "Plugins" ? (
        <PluginsPage
          currentProject={workspaceState.currentProject}
          pluginState={pluginState}
          onPluginStateChange={setPluginState}
        />
      ) : activePage === "About" ? (
        <AboutPage />
      ) : activePage === "Chat" ? (
        <ChatPage
          agentState={agentState}
          currentProject={workspaceState.currentProject}
          settings={settings}
          voiceSettings={voiceSettings}
          activeWorkflowRun={activeWorkflowRun}
          useProjectMemory={memoryPreferences.useProjectMemoryInChat}
          onCodeReviewsChanged={() => void refreshCodeReviewState()}
          onDebugReportsChanged={() => void refreshDebugReportState()}
          onMemoryEnabledChange={handleMemoryEnabledChange}
          onOpenTaskBoard={() => setActivePage("Task Board")}
          onPlansChanged={() => void refreshPlanSummary()}
          onSettingsChange={handleApplySettings}
          onTasksChanged={() => void refreshTaskState()}
          onWorkflowCompleted={() => void refreshAgentRunSummary()}
          onWorkflowRunChange={setActiveWorkflowRun}
        />
      ) : activePage === "Settings" ? (
        <SettingsPage
          errors={settingsErrors}
          exportText={settingsExportText}
          importText={settingsImportText}
          message={settingsMessage}
          settings={settings}
          onChange={handleSettingsChange}
          onExportSettings={handleExportSettings}
          onImportSettings={handleImportSettings}
          onImportTextChange={setSettingsImportText}
          onResetOnboarding={handleResetOnboarding}
          onRunOnboarding={handleRunOnboarding}
          onReset={handleResetSettings}
          onSave={handleSaveSettings}
        />
      ) : (
        <PlaceholderPage
          currentProject={workspaceState.currentProject}
          page={activePage}
          settings={settings}
        />
      )}
    </AppShell>
    <CommandPalette
      commands={commands}
      isOpen={isCommandPaletteOpen}
      onClose={() => setIsCommandPaletteOpen(false)}
    />
    <ToastHost
      toasts={toasts}
      onDismiss={(id) => setToasts((current) => current.filter((toast) => toast.id !== id))}
    />
    {showOnboarding ? (
      <OnboardingWizard
        settings={settings}
        onFinish={handleFinishOnboarding}
        onSettingsChange={handleSettingsChange}
      />
    ) : null}
    <InteractiveTour
      index={tourIndex}
      isOpen={isTourOpen}
      onComplete={completeTour}
      onIndexChange={setTourIndex}
      onSkip={skipTour}
    />
    </>
  );
}
