export type TemplateSourceType = "builtIn" | "json" | "zip" | "folder";

export type TemplateMetadata = {
  id: string;
  name: string;
  description: string;
  category: string;
  framework: string;
  language: string;
  version: string;
  author: string;
  tags: string[];
  sourceType: TemplateSourceType;
  sourcePath: string;
  createdAt: string;
  updatedAt: string;
};

export type TemplateState = {
  builtInTemplates: TemplateMetadata[];
  customTemplates: TemplateMetadata[];
  recentTemplateUsed: string | null;
  recentlyCreatedProject: string | null;
};

export type TemplateProjectResult = {
  projectPath: string;
  projectName: string;
  recentTemplateUsed: string;
};

export const emptyTemplateState: TemplateState = {
  builtInTemplates: [],
  customTemplates: [],
  recentTemplateUsed: null,
  recentlyCreatedProject: null,
};
