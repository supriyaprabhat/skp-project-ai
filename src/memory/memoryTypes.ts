export type MemoryFileSummary = {
  name: string;
  path: string;
  updatedAt: string;
};

export type MemoryFile = MemoryFileSummary & {
  content: string;
};

export type MemoryState = {
  files: MemoryFileSummary[];
  lastUpdatedAt: string | null;
};

export type MemorySearchMatch = {
  fileName: string;
  lineNumber: number;
  preview: string;
};
