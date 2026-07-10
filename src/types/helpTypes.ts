export type HelpSectionId =
  | "getting-started"
  | "projects"
  | "chat"
  | "agents"
  | "custom-agents"
  | "task-board"
  | "environment-analyzer"
  | "project-memory"
  | "file-operations"
  | "snapshots-backups"
  | "code-reviews"
  | "git-manager"
  | "templates"
  | "browser-preview"
  | "docker-sandbox"
  | "voice-features"
  | "plugins"
  | "updates"
  | "settings"
  | "troubleshooting";

export type HelpArticleData = {
  id: HelpSectionId;
  title: string;
  keywords: string[];
  whatIsThis: string;
  whatDoesItDo: string;
  whenShouldIUseIt: string;
  commonWorkflow: string[];
  tips: string[];
  warnings: string[];
  relatedSections: HelpSectionId[];
};

export type HelpFaq = {
  question: string;
  answer: string;
  relatedSection: HelpSectionId;
};

export type WalkthroughState = {
  completed: boolean;
  skipped: boolean;
};
