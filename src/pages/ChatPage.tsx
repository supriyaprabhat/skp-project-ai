import { useEffect, useMemo, useRef, useState } from "react";
import { ClipboardList, Loader2, MessageSquarePlus, Send, Sparkles, Trash2, Wifi } from "lucide-react";
import { activeAgentForState, type AgentDefinition, type AgentState } from "../agents/agentTypes";
import {
  recordProjectAgentResponse,
  routeProjectAgent,
} from "../agents/agentService";
import { ToolActivityCard } from "../components/ToolActivityCard/ToolActivityCard";
import { ToolApprovalModal } from "../components/ToolApprovalModal/ToolApprovalModal";
import { MicrophoneButton } from "../components/MicrophoneButton/MicrophoneButton";
import { SpeakButton } from "../components/SpeakButton/SpeakButton";
import { CreateTasksFromPlanButton } from "../components/CreateTasksFromPlanButton/CreateTasksFromPlanButton";
import { DebugReviewPanel } from "../components/DebugReviewPanel/DebugReviewPanel";
import { AgentWorkflowPanel } from "../components/AgentWorkflowPanel/AgentWorkflowPanel";
import { PlanReviewModal } from "../components/PlanReviewModal/PlanReviewModal";
import {
  createChatMessage,
  createChatSession,
  emptyChatStore,
  loadChatStore,
  saveChatStore,
  titleFromMessage,
} from "../chat/chatStorage";
import type { ChatMessage, ChatSession, ChatStore } from "../chat/chatTypes";
import type { ProviderChatMessage } from "../chat/chatTypes";
import {
  autoDetectModelProvider,
  testModelProviderConnection,
  validateChatSettings,
} from "../chat/modelProviderClient";
import { getProjectMemoryContext } from "../memory/memoryService";
import { runAgentLoop } from "../services/agentLoopService";
import { isPlanningIntent } from "../services/chatPlanningDetector";
import { isDebugIntent } from "../services/debugIntentDetector";
import {
  debugPrompt,
  debuggerInstructions,
  isDebugger,
  parseDebugAnalysis,
} from "../services/debugAnalysisService";
import { saveDebugReport, updateDebugReportStatus } from "../services/debugReportService";
import { convertPlanToChatTasks } from "../services/planningService";
import { parseStructuredPlan, planPrompt } from "../services/planParser";
import { saveProjectPlan, updateProjectPlanStatus } from "../services/planStorageService";
import { recordTimeline } from "../services/timelineService";
import { speakText, stopSpeaking } from "../services/textToSpeechService";
import { toolInstructions } from "../services/toolRegistry";
import { createPendingReview } from "../services/codeReviewService";
import { runAgentWorkflow } from "../services/workflowEngine";
import { acceptCodeReview } from "../services/reviewStorageService";
import { openFileInVsCode } from "../services/vscodeService";
import { saveProjectTask } from "../tasks/taskService";
import type { PendingApproval } from "../permissions/permissionTypes";
import type { AppSettings } from "../settings/appSettings";
import type { DebugAnalysis, DebugReport } from "../types/debugTypes";
import type { PlanRecord, StructuredPlan } from "../types/planTypes";
import type { ToolActivity } from "../types/toolTypes";
import type { VoiceSettings } from "../types/voiceTypes";
import type { AgentWorkflowRun } from "../types/orchestrationTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type ChatPageProps = {
  agentState: AgentState;
  activeWorkflowRun: AgentWorkflowRun | null;
  currentProject: ProjectMetadata | null;
  onMemoryEnabledChange: (enabled: boolean) => void;
  onCodeReviewsChanged: () => void;
  onDebugReportsChanged: () => void;
  onOpenTaskBoard: () => void;
  onPlansChanged: () => void;
  onSettingsChange: (settings: AppSettings) => void;
  onTasksChanged: () => void;
  onWorkflowCompleted: () => void;
  onWorkflowRunChange: (run: AgentWorkflowRun | null) => void;
  useProjectMemory: boolean;
  settings: AppSettings;
  voiceSettings: VoiceSettings;
};

export function ChatPage({
  agentState,
  activeWorkflowRun,
  currentProject,
  onMemoryEnabledChange,
  onCodeReviewsChanged,
  onDebugReportsChanged,
  onOpenTaskBoard,
  onPlansChanged,
  onSettingsChange,
  onTasksChanged,
  onWorkflowCompleted,
  onWorkflowRunChange,
  settings,
  useProjectMemory,
  voiceSettings,
}: ChatPageProps) {
  const [store, setStore] = useState<ChatStore>(emptyChatStore);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [connectionMessage, setConnectionMessage] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [isAutoDetecting, setIsAutoDetecting] = useState(false);
  const [detectedModels, setDetectedModels] = useState<string[]>([]);
  const [agentMessage, setAgentMessage] = useState<string | null>(null);
  const [planDraft, setPlanDraft] = useState<StructuredPlan | null>(null);
  const [planRecord, setPlanRecord] = useState<PlanRecord | null>(null);
  const [planChatId, setPlanChatId] = useState<string | null>(null);
  const [showPlanReview, setShowPlanReview] = useState(false);
  const [manualPlanText, setManualPlanText] = useState("");
  const [showManualPlanReview, setShowManualPlanReview] = useState(false);
  const [showTaskBoardLink, setShowTaskBoardLink] = useState(false);
  const [isPlanBusy, setIsPlanBusy] = useState(false);
  const [debugAnalysis, setDebugAnalysis] = useState<DebugAnalysis | null>(null);
  const [debugReport, setDebugReport] = useState<DebugReport | null>(null);
  const [isDebugBusy, setIsDebugBusy] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [visibleMessageCount, setVisibleMessageCount] = useState(80);
  const [toolActivities, setToolActivities] = useState<ToolActivity[]>([]);
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const [approvalResolver, setApprovalResolver] =
    useState<((approved: boolean) => void) | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const workflowAbortControllerRef = useRef<AbortController | null>(null);
  const messageEndRef = useRef<HTMLDivElement | null>(null);

  const activeChat = useMemo(
    () => store.chats.find((chat) => chat.id === store.activeChatId) ?? null,
    [store],
  );
  const validationError = validateChatSettings(settings);
  const activeAgent = activeAgentForState(agentState);
  const visibleMessages = activeChat
    ? activeChat.messages.slice(-visibleMessageCount)
    : [];
  const hiddenMessageCount = activeChat
    ? Math.max(0, activeChat.messages.length - visibleMessages.length)
    : 0;

  useEffect(() => {
    const loadedStore = loadChatStore();

    if (loadedStore.chats.length === 0) {
      const firstChat = createChatSession();
      const nextStore = { activeChatId: firstChat.id, chats: [firstChat] };
      saveChatStore(nextStore);
      setStore(nextStore);
      return;
    }

    setStore(loadedStore);
  }, []);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeChat?.messages.length, isSending]);

  function persist(nextStore: ChatStore) {
    saveChatStore(nextStore);
    setStore(nextStore);
  }

  function handleNewChat() {
    const chat = createChatSession();
    persist({
      activeChatId: chat.id,
      chats: [chat, ...store.chats],
    });
    setError(null);
    setInput("");
  }

  function handleClearChat() {
    if (!activeChat) {
      return;
    }

    const nextStore = {
      ...store,
      chats: store.chats.map((chat) =>
        chat.id === activeChat.id
          ? { ...chat, messages: [], title: "New Chat", updatedAt: timestamp() }
          : chat,
      ),
    };
    persist(nextStore);
    setError(null);
  }

  async function handleSend() {
    const prompt = input.trim();

    if (!prompt || !activeChat || isSending) {
      return;
    }

    if (isPlanningIntent(prompt)) {
      await sendPrompt(planPrompt(prompt), {
        displayPrompt: prompt,
        forcePlanner: true,
        expectPlan: true,
        detectedPlanning: true,
      });
      return;
    }

    if (agentState.settings.autoAgentEnabled && isDebugIntent(prompt)) {
      await sendPrompt(debugPrompt(prompt), {
        detectedDebug: true,
        displayPrompt: prompt,
        expectDebug: true,
        forceDebugger: true,
      });
      return;
    }

    await sendPrompt(prompt);
  }

  async function handleCreatePlan() {
    const prompt = input.trim();

    if (!prompt || !activeChat || isSending) {
      return;
    }

    await sendPrompt(planPrompt(prompt), {
      displayPrompt: prompt,
      forcePlanner: true,
      expectPlan: true,
    });
  }

  async function handleRunMultiAgentWorkflow() {
    const prompt = input.trim();

    if (!prompt || !currentProject || isSending || activeWorkflowRun?.status === "Running") {
      return;
    }

    setInput("");
    setError(null);
    setAgentMessage("Auto Agent is coordinating a multi-agent workflow.");
    const controller = new AbortController();
    workflowAbortControllerRef.current = controller;

    try {
      await runAgentWorkflow({
        agentState,
        prompt,
        projectPath: currentProject.path,
        requestApproval,
        settings,
        signal: controller.signal,
        useProjectMemory,
        onRunChange: onWorkflowRunChange,
      });
      onWorkflowCompleted();
      setAgentMessage("Multi-agent workflow completed.");
    } catch (workflowError) {
      setError(normalizeChatError(workflowError));
    } finally {
      workflowAbortControllerRef.current = null;
    }
  }

  function handleCancelWorkflow() {
    workflowAbortControllerRef.current?.abort();
    if (currentProject) {
      void recordTimeline(currentProject.path, "workflow_cancelled", "User cancelled workflow.");
    }
  }

  async function sendPrompt(
    prompt: string,
    options: {
      detectedPlanning?: boolean;
      detectedDebug?: boolean;
      displayPrompt?: string;
      expectDebug?: boolean;
      expectPlan?: boolean;
      forceDebugger?: boolean;
      forcePlanner?: boolean;
    } = {},
  ) {
    const displayPrompt = options.displayPrompt ?? prompt;
    const chat = activeChat;

    if (!chat) {
      setError("Create a chat before sending a message.");
      return;
    }

    if (validationError) {
      setError(validationError);
      return;
    }

    if (!currentProject) {
      setError("Open a project before using agent tools.");
      return;
    }

    const userMessage = createChatMessage("user", displayPrompt);
    const assistantMessage = createChatMessage("assistant", "");
    let outboundMessages: ProviderChatMessage[] = [
      ...optimizedChatContext(chat.messages, settings.performance.chatContextLimit),
      { ...userMessage, content: prompt },
    ];
    let selectedAgent = options.forcePlanner
      ? agentState.agents.find((agent) => agent.id === "planner-agent") ?? activeAgent
      : options.forceDebugger
        ? agentState.agents.find((agent) => agent.id === "debugger-agent") ?? activeAgent
      : activeAgent;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setInput("");
    setError(null);
    setAgentMessage(null);
    setShowTaskBoardLink(false);
    setDebugAnalysis(null);
    setDebugReport(null);
    setToolActivities([]);
    setIsSending(true);

    const optimisticStore = updateChat(store, chat.id, (currentChat) => ({
      ...currentChat,
      title: currentChat.messages.length === 0 ? titleFromMessage(prompt) : currentChat.title,
      updatedAt: timestamp(),
      messages: [...currentChat.messages, userMessage, assistantMessage],
    }));
    persist(optimisticStore);

    try {
      if (options.detectedPlanning) {
        await recordTimeline(currentProject.path, "chat_planning_detected", displayPrompt);
      }
      if (options.detectedDebug) {
        await recordTimeline(currentProject.path, "debug_intent_detected", displayPrompt);
      }
      if (options.forcePlanner && selectedAgent) {
        setAgentMessage(`${selectedAgent.name} used for planning.`);
      } else if (options.forceDebugger && selectedAgent) {
        await recordTimeline(currentProject.path, "debugger_agent_selected", selectedAgent.name);
        setAgentMessage(`${selectedAgent.name} used for debugging.`);
      } else if (currentProject && agentState.settings.autoAgentEnabled) {
        const route = await routeProjectAgent(currentProject.path, prompt);
        selectedAgent =
          agentState.agents.find((agent) => agent.id === route.selectedAgentId) ??
          selectedAgent;
        setAgentMessage(`${route.selectedAgentName} used. ${route.reason}`);
      } else if (selectedAgent) {
        setAgentMessage(`${selectedAgent.name} used.`);
      }

      outboundMessages = withAgentSystemPrompt(outboundMessages, selectedAgent);
      outboundMessages = [
        {
          role: "system" as const,
          content: `Project context:\nName: ${currentProject.name}\nPath: ${currentProject.path}\nUse project-relative paths for tools.`,
        },
        ...outboundMessages,
      ];

      if (useProjectMemory && currentProject) {
        const context = await getProjectMemoryContext(currentProject.path);
        if (context.trim()) {
          outboundMessages = [
            {
              role: "system" as const,
              content: `Project memory context:\n\n${context}\n\nUse this context only as background for the conversation.`,
            },
            ...outboundMessages,
          ];
        }
      }
      let finalContent = "";
      if (currentProject) {
        const loopResult = await runAgentLoop({
          context: {
            accessMode: settings.accessMode,
            agentId: selectedAgent?.id ?? null,
            chatId: chat.id,
            projectPath: currentProject.path,
            requestApproval,
          },
          messages: outboundMessages,
          onActivitiesChange: setToolActivities,
          settings,
          signal: controller.signal,
          onToken: (content) => {
            setStore((current) =>
              replaceMessageContent(current, chat.id, assistantMessage.id, content),
            );
          },
          options: { maxIterations: 5 },
        });
        finalContent = loopResult.finalContent;
      } else {
        throw new Error("Open a project before using agent tools.");
      }
      const finalStore = replaceMessageContent(
        loadChatStore(),
        chat.id,
        assistantMessage.id,
        finalContent,
      );
      persist(finalStore);
      if (currentProject && selectedAgent) {
        void recordProjectAgentResponse(
          currentProject.path,
          selectedAgent.id,
          `Response generated for chat ${chat.id}`,
        );
      }
      if (
        currentProject &&
        voiceSettings.enableTextToSpeech &&
        voiceSettings.autoSpeakAssistantReplies &&
        finalContent.trim()
      ) {
        try {
          speakText(finalContent, voiceSettings);
          void recordTimeline(currentProject.path, "tts_started", `Auto-speak chat ${chat.id}`);
        } catch {
          void recordTimeline(currentProject.path, "tts_failed", `Auto-speak chat ${chat.id}`);
        }
      }
      const structuredPlan = parseStructuredPlan(finalContent);
      if (currentProject && structuredPlan && (options.expectPlan || isPlanner(selectedAgent))) {
        const record = await saveProjectPlan(currentProject.path, structuredPlan);
        setPlanDraft(structuredPlan);
        setPlanRecord(record);
        setPlanChatId(chat.id);
        setManualPlanText(finalContent);
        onPlansChanged();
        await recordTimeline(currentProject.path, "structured_plan_generated", record.id);
        await recordTimeline(currentProject.path, "create_tasks_button_shown", record.id);
        setAgentMessage("Planner Agent created a plan. Create tasks only after review.");
      } else if (currentProject && (options.expectPlan || isPlanner(selectedAgent))) {
        setPlanDraft(null);
        setPlanRecord(null);
        setPlanChatId(chat.id);
        setManualPlanText(finalContent);
        setShowManualPlanReview(true);
        setAgentMessage("Planner response needs manual conversion before tasks can be created.");
      }
      if (currentProject && (options.expectDebug || isDebugger(selectedAgent))) {
        const parsedDebug = parseDebugAnalysis(finalContent, displayPrompt);
        if (parsedDebug) {
          const report = await saveDebugReport(
            currentProject.path,
            parsedDebug,
            chat.id,
            selectedAgent?.id ?? "debugger-agent",
          );
          setDebugAnalysis(parsedDebug);
          setDebugReport(report);
          onDebugReportsChanged();
          await recordTimeline(
            currentProject.path,
            "documentation_update_suggested",
            "Debugging completed: update known-issues.md and troubleshooting docs if relevant.",
          );
          setAgentMessage("Debugger Agent prepared a fix review. Approve before applying changes.");
        } else {
          setAgentMessage("Debugger response could not be converted into a structured debug review.");
        }
      }
    } catch (sendError) {
      const failedStore = removeMessage(loadChatStore(), chat.id, assistantMessage.id);
      persist(failedStore);
      setError(normalizeChatError(sendError));
    } finally {
      setIsSending(false);
      abortControllerRef.current = null;
    }
  }

  async function handleRejectPlan() {
    if (!currentProject || !planRecord) {
      return;
    }

    setIsPlanBusy(true);
    try {
      await updateProjectPlanStatus(currentProject.path, planRecord.id, "rejected");
      setPlanDraft(null);
      setPlanRecord(null);
      onPlansChanged();
      setAgentMessage("Plan rejected.");
    } catch (rejectError) {
      setError(normalizeChatError(rejectError));
    } finally {
      setIsPlanBusy(false);
    }
  }

  async function handleConvertPlan(approvedPlan: StructuredPlan) {
    if (!currentProject || !planChatId) {
      return;
    }

    setIsPlanBusy(true);
    try {
      const record = planRecord ?? (await saveProjectPlan(currentProject.path, approvedPlan));
      if (!planRecord) {
        await recordTimeline(currentProject.path, "structured_plan_generated", record.id);
      }
      await updateProjectPlanStatus(currentProject.path, record.id, "approved");
      const count = await convertPlanToChatTasks(
        currentProject.path,
        record.id,
        planChatId,
        approvedPlan,
      );
      await updateProjectPlanStatus(currentProject.path, record.id, "converted");
      setPlanDraft(null);
      setPlanRecord(null);
      setPlanChatId(null);
      setShowPlanReview(false);
      setShowManualPlanReview(false);
      setShowTaskBoardLink(true);
      onTasksChanged();
      onPlansChanged();
      setAgentMessage(`${count} selected task(s) added to the Task Board.`);
    } catch (convertError) {
      setError(normalizeChatError(convertError));
    } finally {
      setIsPlanBusy(false);
    }
  }

  async function openPlanReview() {
    setShowPlanReview(true);
    if (currentProject) {
      await recordTimeline(
        currentProject.path,
        "plan_review_opened",
        planRecord?.id ?? "manual-plan-review",
      );
    }
  }

  async function recordPlanEdit(summary: string) {
    if (currentProject) {
      await recordTimeline(currentProject.path, "plan_task_edited", summary).catch(() => undefined);
    }
  }

  async function recordPlanSelection(summary: string) {
    if (currentProject) {
      await recordTimeline(currentProject.path, "plan_task_selected", summary).catch(() => undefined);
    }
  }

  async function handleApproveDebugFix() {
    if (!currentProject || !debugAnalysis || !debugReport) {
      return;
    }

    if (debugAnalysis.proposedFileChanges.length === 0) {
      setError("Debugger did not prepare file changes to apply.");
      return;
    }

    setIsDebugBusy(true);
    setError(null);
    try {
      await recordTimeline(currentProject.path, "debug_fix_approved", debugReport.id);
      let appliedCount = 0;
      for (const change of debugAnalysis.proposedFileChanges) {
        const reviewState = await createPendingReview(
          {
            accessMode: settings.accessMode,
            projectPath: currentProject.path,
            requestApproval,
          },
          {
            actionType: change.actionType,
            afterContent: change.actionType === "delete_file" ? "" : change.afterContent ?? "",
            agentId: debugReport.agentId,
            chatId: debugReport.chatId,
            filePath: change.path,
            taskId: debugReport.taskId,
          },
        );
        const review = [...reviewState.reviews]
          .reverse()
          .find((item) => item.filePath === change.path && item.status === "pending");
        if (review && settings.accessMode !== "Auto Review") {
          await acceptCodeReview(currentProject.path, review.id);
          appliedCount += 1;
        }
      }

      const nextStatus = settings.accessMode === "Auto Review" ? "pending_review" : "applied";
      const updated = await updateDebugReportStatus(
        currentProject.path,
        debugReport.id,
        nextStatus,
        debugReport.taskId,
      );
      setDebugReport(updated);
      onCodeReviewsChanged();
      onDebugReportsChanged();
      await recordTimeline(
        currentProject.path,
        "debug_fix_applied",
        settings.accessMode === "Auto Review"
          ? `${debugAnalysis.proposedFileChanges.length} review(s) prepared`
          : `${appliedCount} change(s) applied`,
      );
      setAgentMessage(
        settings.accessMode === "Auto Review"
          ? "Debug fix prepared as pending code reviews."
          : "Debug fix applied and recorded in review history.",
      );
    } catch (approveError) {
      await recordTimeline(
        currentProject.path,
        "debug_fix_failed",
        normalizeChatError(approveError),
      ).catch(() => undefined);
      setError(normalizeChatError(approveError));
    } finally {
      setIsDebugBusy(false);
    }
  }

  async function handleRejectDebugFix() {
    if (!currentProject || !debugReport) {
      return;
    }

    setIsDebugBusy(true);
    try {
      const updated = await updateDebugReportStatus(
        currentProject.path,
        debugReport.id,
        "rejected",
        debugReport.taskId,
      );
      await recordTimeline(currentProject.path, "debug_fix_rejected", debugReport.id);
      setDebugReport(updated);
      onDebugReportsChanged();
      setAgentMessage("Debug fix rejected.");
    } catch (rejectError) {
      setError(normalizeChatError(rejectError));
    } finally {
      setIsDebugBusy(false);
    }
  }

  async function handleCreateDebugTask() {
    if (!currentProject || !debugAnalysis || !debugReport) {
      return;
    }

    setIsDebugBusy(true);
    try {
      const state = await saveProjectTask(currentProject.path, {
        title: `Debug: ${debugAnalysis.summary}`,
        description: [
          `Error summary: ${debugAnalysis.summary}`,
          `Likely cause: ${debugAnalysis.likelyCause}`,
          `Proposed fix: ${debugAnalysis.proposedFix}`,
          "",
          "Steps:",
          ...debugAnalysis.proposedFixSteps.map((step) => `- ${step}`),
        ].join("\n"),
        status: "Todo",
        assignedAgent: "Debugger Agent",
        relatedChatId: debugReport.chatId ?? "",
        relatedFiles: debugAnalysis.relatedFiles,
      });
      const latestTask = [...state.tasks].sort((left, right) =>
        right.createdAt.localeCompare(left.createdAt),
      )[0];
      const updated = await updateDebugReportStatus(
        currentProject.path,
        debugReport.id,
        "task_created",
        latestTask?.id ?? null,
      );
      await recordTimeline(
        currentProject.path,
        "debug_task_created",
        latestTask?.title ?? debugAnalysis.summary,
      );
      setDebugReport(updated);
      setShowTaskBoardLink(true);
      onTasksChanged();
      onDebugReportsChanged();
      setAgentMessage("Debug task created on the Task Board.");
    } catch (taskError) {
      setError(normalizeChatError(taskError));
    } finally {
      setIsDebugBusy(false);
    }
  }

  async function handleOpenDebugFiles() {
    if (!currentProject || !debugAnalysis) {
      return;
    }

    for (const file of debugAnalysis.relatedFiles) {
      await openFileInVsCode(currentProject.path, file).catch((openError) => {
        setError(normalizeChatError(openError));
      });
    }
  }

  function requestApproval(approval: PendingApproval) {
    setPendingApproval(approval);
    return new Promise<boolean>((resolve) => setApprovalResolver(() => resolve));
  }

  function resolveApproval(approved: boolean) {
    approvalResolver?.(approved);
    setApprovalResolver(null);
    setPendingApproval(null);
  }

  function handleStop() {
    abortControllerRef.current?.abort();
  }

  async function handleTestConnection() {
    setIsTestingConnection(true);
    setError(null);
    setConnectionMessage(null);

    try {
      const result = await testModelProviderConnection(settings);
      setDetectedModels(result.models);
      setConnectionMessage(
        `Connected via ${result.url}. Found ${result.models.length} model(s).`,
      );
    } catch (connectionError) {
      setError(normalizeChatError(connectionError));
    } finally {
      setIsTestingConnection(false);
    }
  }

  async function handleAutoDetectProvider() {
    setIsAutoDetecting(true);
    setError(null);
    setConnectionMessage(null);

    try {
      const result = await autoDetectModelProvider();
      const nextSettings = {
        ...settings,
        modelProvider: {
          ...settings.modelProvider,
          providerType: result.providerType ?? settings.modelProvider.providerType,
          baseUrl: result.baseUrl,
          defaultModel: result.models[0] ?? settings.modelProvider.defaultModel,
        },
      };
      setDetectedModels(result.models);
      onSettingsChange(nextSettings);
      setConnectionMessage(result.message);
    } catch (detectError) {
      setDetectedModels([]);
      setError(normalizeChatError(detectError));
    } finally {
      setIsAutoDetecting(false);
    }
  }

  function handleDetectedModelChange(defaultModel: string) {
    onSettingsChange({
      ...settings,
      modelProvider: {
        ...settings.modelProvider,
        defaultModel,
      },
    });
  }

  function handleVoiceText(text: string) {
    setInput((current) => `${current}${current.trim() ? " " : ""}${text}`.trimStart());
    if (currentProject) {
      void recordTimeline(currentProject.path, "voice_text_inserted", text);
    }
  }

  function handleVoiceError(message: string) {
    setError(message);
    if (currentProject) {
      void recordTimeline(currentProject.path, "voice_input_failed", message);
    }
  }

  function handleListeningChange(listening: boolean) {
    setIsListening(listening);
    if (currentProject) {
      void recordTimeline(
        currentProject.path,
        listening ? "voice_input_started" : "voice_input_stopped",
        "Chat microphone",
      );
    }
  }

  function speakMessage(message: ChatMessage) {
    if (!currentProject) {
      return;
    }
    try {
      speakText(message.content, voiceSettings);
      void recordTimeline(currentProject.path, "tts_started", `Message ${message.id}`);
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
      void recordTimeline(currentProject.path, "tts_failed", `Message ${message.id}`);
    }
  }

  function stopMessageSpeech() {
    stopSpeaking();
    if (currentProject) {
      void recordTimeline(currentProject.path, "tts_stopped", "Chat speech stopped");
    }
  }

  return (
    <section className="mx-auto flex h-[calc(100vh-7rem)] max-w-6xl overflow-hidden rounded-lg border border-slate-800 bg-slate-900/50">
      <aside className="hidden w-72 shrink-0 border-r border-slate-800 bg-slate-950/40 p-4 lg:block">
        <button
          className="focus-ring flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
          type="button"
          onClick={handleNewChat}
        >
          <MessageSquarePlus aria-hidden="true" className="h-4 w-4" />
          New Chat
        </button>
        <div className="mt-4 space-y-2">
          {store.chats.map((chat) => (
            <button
              key={chat.id}
              className={`focus-ring w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                chat.id === store.activeChatId
                  ? "bg-cyan-400/10 text-cyan-100 ring-1 ring-cyan-400/30"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
              }`}
              type="button"
              onClick={() => persist({ ...store, activeChatId: chat.id })}
            >
              <span className="block truncate font-medium">{chat.title}</span>
              <span className="mt-1 block text-xs text-slate-500">
                {chat.messages.length} messages
              </span>
            </button>
          ))}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-slate-800 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-cyan-300">Chat</p>
              <h2 className="mt-1 text-xl font-semibold text-white">
                {settings.modelProvider.providerType} /{" "}
                {settings.modelProvider.defaultModel || "No model selected"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Agents can use approved SKP tools. VS Code remains the editor and terminal.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Agent: {activeAgent?.name ?? "Open a project to load agents"}
              </p>
              <label className="mt-3 flex items-center gap-2 text-sm text-slate-300">
                <input
                  checked={useProjectMemory}
                  className="h-4 w-4 accent-cyan-400"
                  type="checkbox"
                  onChange={(event) => onMemoryEnabledChange(event.target.checked)}
                />
                Use Project Memory in Chat
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isAutoDetecting}
                type="button"
                onClick={handleAutoDetectProvider}
              >
                {isAutoDetecting ? (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                ) : (
                  <Wifi aria-hidden="true" className="h-4 w-4" />
                )}
                Auto Detect Provider
              </button>
              <button
                className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isTestingConnection}
                type="button"
                onClick={handleTestConnection}
              >
                {isTestingConnection ? (
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                ) : (
                  <Wifi aria-hidden="true" className="h-4 w-4" />
                )}
                Test Connection
              </button>
              <button
                className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900"
                type="button"
                onClick={handleClearChat}
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
                Clear Chat
              </button>
              <button
                className="focus-ring inline-flex items-center gap-2 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-3 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/20 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={!input.trim() || !currentProject || activeWorkflowRun?.status === "Running"}
                type="button"
                onClick={() => void handleRunMultiAgentWorkflow()}
              >
                <Sparkles aria-hidden="true" className="h-4 w-4" />
                Run Multi-Agent
              </button>
            </div>
          </div>
        </header>

        {validationError ? (
          <div className="border-b border-amber-400/20 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            {validationError}
          </div>
        ) : null}
        {error ? (
          <div className="border-b border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
            {error}
          </div>
        ) : null}
        {connectionMessage ? (
          <div className="border-b border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">
            {connectionMessage}
          </div>
        ) : null}
        {agentMessage ? (
          <div className="border-b border-cyan-400/20 bg-cyan-400/10 px-4 py-3 text-sm text-cyan-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{agentMessage}</span>
              {showTaskBoardLink ? (
                <button className="btn-secondary" type="button" onClick={onOpenTaskBoard}>
                  Open Task Board
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
        {detectedModels.length > 0 ? (
          <div className="border-b border-slate-800 px-4 py-3">
            <label className="block max-w-sm">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Detected models
              </span>
              <select
                className="input mt-2"
                value={
                  detectedModels.includes(settings.modelProvider.defaultModel)
                    ? settings.modelProvider.defaultModel
                    : detectedModels[0]
                }
                onChange={(event) => handleDetectedModelChange(event.target.value)}
              >
                {detectedModels.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}

        <div className="flex-1 overflow-auto p-4">
          <AgentWorkflowPanel
            isRunning={activeWorkflowRun?.status === "Running"}
            run={activeWorkflowRun}
            onCancel={handleCancelWorkflow}
          />
          {debugAnalysis ? (
            <DebugReviewPanel
              analysis={debugAnalysis}
              disabled={isDebugBusy}
              report={debugReport}
              onApproveFix={() => void handleApproveDebugFix()}
              onCreateTask={() => void handleCreateDebugTask()}
              onOpenFiles={() => void handleOpenDebugFiles()}
              onRejectFix={() => void handleRejectDebugFix()}
            />
          ) : null}
          {planDraft && planRecord ? (
            <div className="mb-4 rounded-lg border border-cyan-400/30 bg-cyan-400/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-cyan-300">Structured Plan Ready</p>
                  <p className="mt-1 text-sm text-slate-300">
                    Review and approve selected tasks before they are added to the Task Board.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-secondary" disabled={isPlanBusy} type="button" onClick={() => void handleRejectPlan()}>
                    Reject Plan
                  </button>
                  <CreateTasksFromPlanButton
                    disabled={isPlanBusy}
                    onClick={() => void openPlanReview()}
                  />
                </div>
              </div>
            </div>
          ) : showManualPlanReview ? (
            <div className="mb-4 rounded-lg border border-amber-400/30 bg-amber-400/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-amber-100">
                  Planner output was not valid JSON. Convert manually to create tasks.
                </p>
                <button className="btn-primary" type="button" onClick={() => void openPlanReview()}>
                  Convert Manually
                </button>
              </div>
            </div>
          ) : null}
          {activeChat && activeChat.messages.length > 0 ? (
            <div className="space-y-4">
              <ToolActivityCard activities={toolActivities} />
              {hiddenMessageCount > 0 ? (
                <button
                  className="btn-secondary"
                  type="button"
                  onClick={() => setVisibleMessageCount((current) => current + 80)}
                >
                  Show {Math.min(80, hiddenMessageCount)} older messages
                </button>
              ) : null}
              {visibleMessages.map((message) => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  voiceEnabled={voiceSettings.enableTextToSpeech}
                  onSpeak={() => speakMessage(message)}
                  onStop={stopMessageSpeech}
                />
              ))}
              {isSending ? (
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
                  Waiting for provider response...
                </div>
              ) : null}
              <div ref={messageEndRef} />
            </div>
          ) : (
            <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-800 text-center">
              <div>
                <p className="text-lg font-semibold text-white">Start a conversation</p>
                <p className="mt-2 text-sm text-slate-500">
                  Messages are saved locally in this browser profile.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-slate-800 p-4">
          <div className="flex gap-2">
            <textarea
              className="input min-h-12 flex-1 resize-none"
              disabled={isSending}
              placeholder="Type a message..."
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void handleSend();
                }
              }}
            />
            {voiceSettings.enableVoiceInput ? (
              <MicrophoneButton
                disabled={isSending}
                isListening={isListening}
                settings={voiceSettings}
                onError={handleVoiceError}
                onListeningChange={handleListeningChange}
                onText={handleVoiceText}
              />
            ) : null}
            {isSending ? (
              <button
                className="focus-ring rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200"
                type="button"
                onClick={handleStop}
              >
                Stop
              </button>
            ) : (
              <button
                className="focus-ring inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!input.trim() || Boolean(validationError)}
                type="button"
                onClick={() => void handleSend()}
              >
                <Send aria-hidden="true" className="h-4 w-4" />
                Send
              </button>
            )}
            {!isSending ? (
              <button
                className="focus-ring inline-flex items-center gap-2 rounded-lg border border-cyan-400/40 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:bg-cyan-400/10 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!input.trim() || Boolean(validationError)}
                type="button"
                onClick={() => void handleCreatePlan()}
              >
                <ClipboardList aria-hidden="true" className="h-4 w-4" />
                Create Plan
              </button>
            ) : null}
          </div>
        </div>
      </div>
      {pendingApproval ? (
        <ToolApprovalModal
          approval={pendingApproval}
          isSaving={false}
          onApprove={() => resolveApproval(true)}
          onReject={() => resolveApproval(false)}
        />
      ) : null}
      {showPlanReview ? (
        <PlanReviewModal
          initialManualText={manualPlanText}
          isBusy={isPlanBusy}
          plan={planDraft}
          onApprove={(approvedPlan) => void handleConvertPlan(approvedPlan)}
          onCancel={() => setShowPlanReview(false)}
          onEdited={(summary) => void recordPlanEdit(summary)}
          onSelected={(summary) => void recordPlanSelection(summary)}
        />
      ) : null}
    </section>
  );
}

function MessageBubble({
  message,
  onSpeak,
  onStop,
  voiceEnabled,
}: {
  message: ChatMessage;
  onSpeak: () => void;
  onStop: () => void;
  voiceEnabled: boolean;
}) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[78%] whitespace-pre-wrap rounded-lg px-4 py-3 text-sm leading-6 ${
          isUser
            ? "bg-cyan-400 text-slate-950"
            : "border border-slate-800 bg-slate-950/70 text-slate-100"
        }`}
      >
        {message.content || " "}
        {!isUser && voiceEnabled ? (
          <SpeakButton disabled={!message.content.trim()} onSpeak={onSpeak} onStop={onStop} />
        ) : null}
      </div>
    </div>
  );
}

function updateChat(
  store: ChatStore,
  chatId: string,
  updater: (chat: ChatSession) => ChatSession,
): ChatStore {
  return {
    ...store,
    chats: store.chats.map((chat) => (chat.id === chatId ? updater(chat) : chat)),
  };
}

function optimizedChatContext(messages: ChatMessage[], limit: number): ProviderChatMessage[] {
  const safeLimit = Math.max(2, limit);
  const recentMessages = messages.slice(-safeLimit);
  const olderMessages = messages.slice(0, Math.max(0, messages.length - safeLimit));

  if (olderMessages.length === 0) {
    return recentMessages;
  }

  return [
    {
      role: "system",
      content: `Older chat history summary: ${summarizeMessages(olderMessages)}`,
    },
    ...recentMessages,
  ];
}

function summarizeMessages(messages: ChatMessage[]) {
  const lastOlder = messages.slice(-6);
  return lastOlder
    .map((message) => `${message.role}: ${message.content.replace(/\s+/g, " ").slice(0, 220)}`)
    .join("\n");
}

function replaceMessageContent(
  store: ChatStore,
  chatId: string,
  messageId: string,
  content: string,
): ChatStore {
  return updateChat(store, chatId, (chat) => ({
    ...chat,
    updatedAt: timestamp(),
    messages: chat.messages.map((message) =>
      message.id === messageId ? { ...message, content } : message,
    ),
  }));
}

function removeMessage(store: ChatStore, chatId: string, messageId: string): ChatStore {
  return updateChat(store, chatId, (chat) => ({
    ...chat,
    updatedAt: timestamp(),
    messages: chat.messages.filter((message) => message.id !== messageId),
  }));
}

function isPlanner(agent: AgentDefinition | null) {
  return agent?.id === "planner-agent" || agent?.name.toLowerCase().includes("planner");
}

function withAgentSystemPrompt(
  messages: ProviderChatMessage[],
  agent: AgentDefinition | null,
) {
  if (!agent?.systemPrompt.trim()) {
    return messages;
  }

  return [
    {
      role: "system" as const,
      content: `${agent.systemPrompt}\n\n${agentBehaviorInstructions(agent)}\n\nYou may request SKP tools when needed. You must output valid structured tool JSON exactly as described below when requesting a tool. Never request shell command execution. VS Code is the editor and terminal.\n\n${toolInstructions}`,
    },
    ...messages,
  ];
}

function agentBehaviorInstructions(agent: AgentDefinition) {
  if (isPlanner(agent)) {
    return "Planner behavior: understand the user request, ask missing questions only when necessary, suggest a tech stack, break work into modules and phased tasks, identify dependencies, estimate priority, and return both a readable plan and a fenced machine-readable JSON block with projectSummary, assumptions, techStack, modules, phases, and tasks. Each task must include title, description, status Todo, priority High/Medium/Low, assignedAgent, relatedFiles, and phase. Coding must not start until the user approves converted tasks.";
  }

  if (isDebugger(agent)) {
    return debuggerInstructions(agent);
  }

  return "Do not begin coding before an approved plan or task exists for implementation work.";
}

function normalizeChatError(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function timestamp() {
  return String(Math.floor(Date.now() / 1000));
}
