export type DocumentationFileStatus = {
  path: string;
  label: string;
  exists: boolean;
  status: "missing" | "outdated" | "present";
  updatedAt: string | null;
  suggestedUpdate: string;
};

export type DocumentationHealth = {
  documentationHealth: string;
  missingDocs: string[];
  outdatedDocs: string[];
  lastUpdatedAt: string | null;
  suggestedUpdates: string[];
  files: DocumentationFileStatus[];
};

export type DocumentationDraft = {
  targetPath: string;
  title: string;
  content: string;
  exists: boolean;
  suggestedUpdate: string;
};

export const emptyDocumentationHealth: DocumentationHealth = {
  documentationHealth: "Not scanned",
  missingDocs: [],
  outdatedDocs: [],
  lastUpdatedAt: null,
  suggestedUpdates: [],
  files: [],
};

export const documentationActions = [
  { label: "Generate README", targetPath: "README.md" },
  { label: "Generate SETUP.md", targetPath: "SETUP.md" },
  { label: "Generate .env.example", targetPath: ".env.example" },
  { label: "Update Project Summary", targetPath: ".skp/project-summary.md" },
  { label: "Update Architecture Memory", targetPath: ".skp/memory/architecture.md" },
  { label: "Update Commands Memory", targetPath: ".skp/memory/commands.md" },
  { label: "Update Decisions Memory", targetPath: ".skp/memory/decisions.md" },
  { label: "Update Known Issues", targetPath: ".skp/memory/known-issues.md" },
] as const;
