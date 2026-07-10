import type { HelpArticleData, HelpFaq, HelpSectionId } from "../types/helpTypes";

const commonWorkflow = [
  "Open or create a project.",
  "Review the project environment.",
  "Use the module only inside the active workspace.",
  "Review results before accepting changes.",
];

function article(
  id: HelpSectionId,
  title: string,
  whatIsThis: string,
  whatDoesItDo: string,
  whenShouldIUseIt: string,
  keywords: string[],
  relatedSections: HelpSectionId[],
  warnings: string[] = [],
): HelpArticleData {
  return {
    id,
    title,
    keywords,
    whatIsThis,
    whatDoesItDo,
    whenShouldIUseIt,
    commonWorkflow,
    tips: [
      "Start with a small action and verify the result.",
      "Use VS Code for editing and terminal work.",
      "Check the timeline when you need an audit trail.",
    ],
    warnings: warnings.length
      ? warnings
      : ["Do not approve changes you have not reviewed.", "Keep `.skp/` private and out of Git."],
    relatedSections,
  };
}

export const helpArticles: HelpArticleData[] = [
  article("getting-started", "Getting Started", "The fastest path through SKP.", "Guides you from first project open to reviewed changes.", "Use this when you are new to SKP or returning after a break.", ["quick start", "first run", "start"], ["projects", "environment-analyzer", "chat"]),
  article("projects", "Projects", "A local folder managed by SKP.", "Initializes `.skp/`, recent projects, metadata, and workspace context.", "Use Projects whenever you open or create work.", ["workspace", "folder", "open project"], ["environment-analyzer", "project-memory"]),
  article("chat", "Chat", "A conversation area connected to your saved model provider.", "Lets selected agents answer, plan, debug, and request approved tools.", "Use Chat for planning, debugging, and guided work.", ["model", "conversation", "planning"], ["agents", "task-board", "code-reviews"]),
  article("agents", "Agents", "Built-in roles for planning, coding, debugging, reviewing, and routing.", "Adds role-specific system prompts and tool guidance.", "Use Agents when you want focused behavior.", ["planner", "debugger", "auto agent"], ["custom-agents", "chat"]),
  article("custom-agents", "Custom Agents", "User-created agent profiles.", "Stores custom prompts, tools, models, and access preferences.", "Use this when built-in agents need a project-specific role.", ["custom", "export agent", "import agent"], ["agents", "plugins"]),
  article("task-board", "Task Board", "A planning board for Todo, In Progress, Done, Blocked, and Failed tasks.", "Tracks work, agent assignment, files, chat links, and status.", "Use it after planning or when organizing manual work.", ["tasks", "kanban", "plan"], ["chat", "agents", "code-reviews"]),
  article("environment-analyzer", "Environment Analyzer", "A project scanner.", "Detects framework, commands, risks, configs, Git, Docker, and missing docs.", "Run it after opening any project or changing dependencies.", ["scan", "framework", "commands"], ["projects", "settings"]),
  article("project-memory", "Project Memory", "Editable project knowledge stored in `.skp/memory/`.", "Keeps goals, architecture, commands, decisions, issues, and preferences.", "Use it to give Chat persistent project context.", ["memory", "architecture", "known issues"], ["chat", "settings"]),
  article("file-operations", "File Operations", "SKP's safe file read/write engine.", "Restricts paths to the workspace and creates backups/snapshots for changes.", "Use through approved tools and task execution.", ["files", "write", "edit"], ["snapshots-backups", "code-reviews"], ["Never use it for paths outside the active workspace."]),
  article("snapshots-backups", "Snapshots & Backups", "Safety records for file changes.", "Stores before/after metadata and temporary backups for restore.", "Use when reviewing or rolling back changes.", ["restore", "backup", "snapshot"], ["file-operations", "code-reviews"]),
  article("code-reviews", "Code Reviews", "Review records for created, edited, and deleted files.", "Lets you inspect before/after content, accept, reject, restore, or open in VS Code.", "Use before trusting agent-generated changes.", ["review", "diff", "accept"], ["file-operations", "git-manager"]),
  article("git-manager", "Git Manager", "Git tracking inside SKP.", "Shows status, diff, branches, commits, and restore actions.", "Use after reviewing changes and before sharing work.", ["git", "commit", "diff"], ["code-reviews", "file-operations"]),
  article("templates", "Templates", "Local project starters.", "Imports JSON, ZIP, or folder templates and creates initialized projects.", "Use when starting repeatable app types.", ["template", "starter", "zip"], ["projects", "agents"]),
  article("browser-preview", "Browser Preview", "A local web preview panel.", "Saves and detects localhost URLs and opens external browser links.", "Use after starting a dev server in VS Code.", ["preview", "localhost", "vite"], ["environment-analyzer", "settings"]),
  article("docker-sandbox", "Docker Sandbox", "Optional Docker profile guidance.", "Detects Docker and generates safe command/profile suggestions.", "Use when you want safer or repeatable runtime notes.", ["docker", "sandbox", "compose"], ["settings", "environment-analyzer"], ["SKP does not automatically run containers yet."]),
  article("voice-features", "Voice Features", "Speech input and text-to-speech controls.", "Uses WebView speech APIs when available.", "Use when hands-free input or spoken replies help.", ["voice", "speech", "tts"], ["chat", "settings"], ["Availability depends on Windows/WebView support."]),
  article("plugins", "Plugins", "A local plugin management foundation.", "Imports, enables, disables, and displays plugin metadata without executing code.", "Use to organize future extensions.", ["plugin", "marketplace", "import"], ["custom-agents", "settings"], ["Plugin code is not executed yet."]),
  article("updates", "Updates", "Manual update guidance.", "Checks metadata, shows changelog, opens release pages, and tracks skipped versions.", "Use to learn whether a newer SKP release exists.", ["update", "release", "changelog"], ["settings"], ["Updates are not installed automatically."]),
  article("settings", "Settings", "Local app preferences.", "Controls model provider, access mode, runtime mode, voice, updates, onboarding, and import/export.", "Use before Chat or when changing safety behavior.", ["settings", "provider", "access mode"], ["chat", "updates"]),
  article("troubleshooting", "Troubleshooting", "Common problem fixes.", "Explains provider detection, VS Code CLI, Docker, task execution, Git, and preview issues.", "Use when something fails or looks unavailable.", ["error", "lm studio", "ollama", "vscode"], ["settings", "updates"]),
];

export const helpFaqs: HelpFaq[] = [
  { question: "How do I connect LM Studio?", answer: "Start the LM Studio server, use provider LM Studio, base URL `http://localhost:1234/v1`, then Test Connection.", relatedSection: "troubleshooting" },
  { question: "How do I connect Ollama?", answer: "Start Ollama, use provider Ollama, base URL `http://localhost:11434/v1`, then Test Connection.", relatedSection: "troubleshooting" },
  { question: "How do I restore a snapshot?", answer: "Open Snapshots, select a snapshot, review the target file, and approve restore.", relatedSection: "snapshots-backups" },
  { question: "How do I create a custom agent?", answer: "Open Agents, create a custom agent, fill prompt/tools, save, then select it for Chat.", relatedSection: "custom-agents" },
  { question: "How do I create tasks from chat?", answer: "Ask for a plan in Chat, review the structured plan, then use Create Tasks from Plan.", relatedSection: "task-board" },
  { question: "How does Auto Agent work?", answer: "Auto Agent routes prompts to the best enabled built-in agent based on intent.", relatedSection: "agents" },
  { question: "What is Auto Review mode?", answer: "Auto Review allows reading only by default and prepares changes for explicit review before writing.", relatedSection: "settings" },
];

export const quickStartSteps = [
  "Open/Create Project",
  "Run Environment Scan",
  "Configure Model",
  "Start Chat",
  "Create Plan",
  "Convert Plan to Tasks",
  "Execute Tasks",
  "Review Changes",
  "Commit Changes",
];

export function getHelpArticle(id: HelpSectionId) {
  return helpArticles.find((article) => article.id === id) ?? helpArticles[0];
}

export function saveRecentHelpGuide(id: HelpSectionId) {
  const key = "skp.help.recent.v1";
  const current = loadRecentHelpGuides();
  const next = [id, ...current.filter((item) => item !== id)].slice(0, 5);
  window.localStorage.setItem(key, JSON.stringify(next));
  return next;
}

export function loadRecentHelpGuides(): HelpSectionId[] {
  try {
    return JSON.parse(window.localStorage.getItem("skp.help.recent.v1") ?? "[]");
  } catch {
    return [];
  }
}
