import { invoke } from "@tauri-apps/api/core";
import { useMemo, useState } from "react";
import { TemplateList } from "../components/TemplateList/TemplateList";
import { TemplateImportModal } from "../components/TemplateImportModal/TemplateImportModal";
import { CreateFromTemplateModal } from "../components/CreateFromTemplateModal/CreateFromTemplateModal";
import {
  deleteCustomTemplate,
  loadTemplateState,
  saveTemplateSummary,
  suggestTemplateForPrompt,
  upsertCustomTemplate,
} from "../services/templateService";
import { createTemplateMetadata, selectTemplateZip } from "../services/templateImportService";
import { createProjectFromTemplate } from "../services/templateProjectCreator";
import { recordTimeline } from "../services/timelineService";
import type { TemplateMetadata, TemplateSourceType, TemplateState } from "../types/templateTypes";

type TemplatesPageProps = {
  onTemplateStateChange: (state: TemplateState) => void;
};

export function TemplatesPage({ onTemplateStateChange }: TemplatesPageProps) {
  const [state, setState] = useState(loadTemplateState);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [importDraft, setImportDraft] = useState<{
    path: string;
    sourceType: TemplateSourceType;
    template?: TemplateMetadata;
  } | null>(null);
  const [createTemplate, setCreateTemplate] = useState<TemplateMetadata | null>(null);
  const [destinationFolder, setDestinationFolder] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [prompt, setPrompt] = useState("");
  const allTemplates = useMemo(
    () => [...state.builtInTemplates, ...state.customTemplates],
    [state],
  );

  function refresh(customTemplates = state.customTemplates) {
    const next = { ...loadTemplateState(), customTemplates };
    setState(next);
    onTemplateStateChange(next);
  }

  async function importZip() {
    const selected = await selectTemplateZip();
    if (selected) {
      setImportDraft({ path: selected, sourceType: "zip" });
    }
  }

  async function importFolder() {
    const selected = await invoke<string | null>("select_project_folder", {
      title: "Import Folder Template",
    });
    if (selected) {
      setImportDraft({ path: selected, sourceType: "folder" });
    }
  }

  function saveTemplate(template: TemplateMetadata) {
    const wasExisting = state.customTemplates.some((item) => item.id === template.id);
    const customTemplates = upsertCustomTemplate(template);
    refresh(customTemplates);
    setImportDraft(null);
    setMessage({ type: "success", text: "Template saved." });
    void logTemplateEvent(
      wasExisting ? "template_metadata_updated" : "template_imported",
      template.name,
    );
  }

  function deleteTemplate(template: TemplateMetadata) {
    const customTemplates = deleteCustomTemplate(template.id);
    refresh(customTemplates);
    setMessage({ type: "success", text: "Template deleted." });
    void logTemplateEvent("template_deleted", template.name);
  }

  async function createProject(projectName: string, destination: string) {
    if (!createTemplate) {
      return;
    }

    setIsBusy(true);
    try {
      const result = await createProjectFromTemplate(createTemplate, projectName, destination);
      saveTemplateSummary(result.recentTemplateUsed, result.projectPath);
      const next = loadTemplateState();
      setState(next);
      onTemplateStateChange(next);
      setCreateTemplate(null);
      setMessage({
        type: "success",
        text: `Created ${result.projectName}. Open it from Projects to load it in SKP.`,
      });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) });
    } finally {
      setIsBusy(false);
    }
  }

  async function pickDestination() {
    const selected = await invoke<string | null>("select_project_folder", {
      title: "Select Destination Folder",
    });
    if (selected) {
      setDestinationFolder(selected);
    }
  }

  async function suggestTemplate() {
    const template = suggestTemplateForPrompt(prompt, allTemplates);
    setCreateTemplate(template);
    setMessage({ type: "success", text: `Template Agent suggested ${template.name}.` });
    await logTemplateEvent("template_agent_suggested", template.name);
  }

  async function logTemplateEvent(eventType: string, summary: string) {
    if (!state.recentlyCreatedProject) {
      return;
    }
    await recordTimeline(state.recentlyCreatedProject, eventType, summary).catch(
      () => undefined,
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Template Manager</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Create Projects From Local Templates
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Use built-in starters or import local ZIP/folder templates. VS Code remains
            the editor and terminal for generated projects.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" type="button" onClick={importZip}>
            Import ZIP
          </button>
          <button className="btn-secondary" type="button" onClick={importFolder}>
            Import Folder
          </button>
        </div>
      </div>

      {message ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.type === "success"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
              : "border-rose-400/30 bg-rose-400/10 text-rose-100"
          }`}
        >
          {message.text}
        </div>
      ) : null}

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Template Agent</h3>
        <div className="mt-3 flex gap-2">
          <input
            className="field"
            placeholder="Describe the project you want to create..."
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
          />
          <button className="btn-primary" disabled={!prompt.trim()} type="button" onClick={() => void suggestTemplate()}>
            Suggest Template
          </button>
        </div>
      </section>

      <TemplateList
        templates={state.builtInTemplates}
        title="Built-in Templates"
        onCreate={(template) => setCreateTemplate(template)}
      />
      <TemplateList
        custom
        templates={state.customTemplates}
        title="Custom Templates"
        onCreate={(template) => setCreateTemplate(template)}
        onDelete={deleteTemplate}
        onEdit={(template) =>
          setImportDraft({
            path: template.sourcePath,
            sourceType: template.sourceType,
            template,
          })
        }
      />

      {importDraft ? (
        <TemplateImportModal
          initialPath={importDraft.path}
          initialSourceType={importDraft.sourceType}
          template={
            importDraft.template ??
            createTemplateMetadata(importDraft.sourceType, importDraft.path)
          }
          onClose={() => setImportDraft(null)}
          onSave={saveTemplate}
        />
      ) : null}

      {createTemplate ? (
        <CreateFromTemplateModal
          destinationFolder={destinationFolder}
          isBusy={isBusy}
          template={createTemplate}
          onCancel={() => setCreateTemplate(null)}
          onChangeDestination={setDestinationFolder}
          onCreate={(projectName, destination) => void createProject(projectName, destination)}
          onPickDestination={() => void pickDestination()}
        />
      ) : null}
    </section>
  );
}
