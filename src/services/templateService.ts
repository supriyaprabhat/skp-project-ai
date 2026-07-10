import type { TemplateMetadata, TemplateState } from "../types/templateTypes";

const customTemplatesKey = "skp.custom-templates.v1";
const templateSummaryKey = "skp.template-summary.v1";

export const builtInTemplates: TemplateMetadata[] = [
  template("laravel-saas", "Laravel SaaS", "Laravel SaaS", "Laravel", "PHP", ["saas", "billing", "tenants"]),
  template("node-api", "Node.js API", "Node.js API", "Express", "TypeScript", ["api", "backend"]),
  template("react-dashboard", "React Dashboard", "React Dashboard", "React", "TypeScript", ["dashboard", "frontend"]),
  template("flutter-app", "Flutter App", "Flutter App", "Flutter", "Dart", ["mobile", "app"]),
  template("crm", "CRM", "CRM", "Laravel + React", "PHP/TypeScript", ["crm", "sales"]),
  template("portfolio", "Portfolio Website", "Portfolio Website", "HTML/CSS/JS", "JavaScript", ["portfolio", "website"]),
  template("tailwind-site", "HTML/CSS/JS/Tailwind Website", "HTML/CSS/JS/Tailwind Website", "Tailwind CSS", "JavaScript", ["tailwind", "website"]),
];

export function loadTemplateState(): TemplateState {
  const summary = readSummary();
  return {
    builtInTemplates,
    customTemplates: loadCustomTemplates(),
    recentTemplateUsed: summary.recentTemplateUsed,
    recentlyCreatedProject: summary.recentlyCreatedProject,
  };
}

export function loadCustomTemplates() {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(customTemplatesKey);
    return raw ? (JSON.parse(raw) as TemplateMetadata[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomTemplates(templates: TemplateMetadata[]) {
  window.localStorage.setItem(customTemplatesKey, JSON.stringify(templates));
}

export function upsertCustomTemplate(template: TemplateMetadata) {
  const templates = loadCustomTemplates();
  const next = templates.some((item) => item.id === template.id)
    ? templates.map((item) => (item.id === template.id ? template : item))
    : [template, ...templates];
  saveCustomTemplates(next);
  return next;
}

export function deleteCustomTemplate(templateId: string) {
  const next = loadCustomTemplates().filter((template) => template.id !== templateId);
  saveCustomTemplates(next);
  return next;
}

export function saveTemplateSummary(recentTemplateUsed: string, recentlyCreatedProject: string) {
  window.localStorage.setItem(
    templateSummaryKey,
    JSON.stringify({ recentTemplateUsed, recentlyCreatedProject }),
  );
}

export function suggestTemplateForPrompt(prompt: string, templates = builtInTemplates) {
  const normalized = prompt.toLowerCase();
  const scored = templates.map((template) => ({
    template,
    score: [
      template.name,
      template.category,
      template.framework,
      template.language,
      template.description,
      template.tags.join(" "),
    ]
      .join(" ")
      .toLowerCase()
      .split(/\s+/)
      .filter((word) => normalized.includes(word))
      .length,
  }));
  return scored.sort((left, right) => right.score - left.score)[0]?.template ?? templates[0];
}

function readSummary() {
  if (typeof window === "undefined") {
    return { recentTemplateUsed: null, recentlyCreatedProject: null };
  }
  try {
    const raw = window.localStorage.getItem(templateSummaryKey);
    if (!raw) {
      return { recentTemplateUsed: null, recentlyCreatedProject: null };
    }
    return JSON.parse(raw) as {
      recentTemplateUsed: string | null;
      recentlyCreatedProject: string | null;
    };
  } catch {
    return { recentTemplateUsed: null, recentlyCreatedProject: null };
  }
}

function template(
  id: string,
  name: string,
  category: string,
  framework: string,
  language: string,
  tags: string[],
): TemplateMetadata {
  return {
    id,
    name,
    description: `Starter foundation for ${name}.`,
    category,
    framework,
    language,
    version: "1.0.0",
    author: "SKP",
    tags,
    sourceType: "builtIn",
    sourcePath: "",
    createdAt: "0",
    updatedAt: "0",
  };
}
