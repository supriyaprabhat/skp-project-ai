import { useEffect, useState } from "react";
import { PreviewPanel } from "../components/PreviewPanel/PreviewPanel";
import { PreviewStatusCard } from "../components/PreviewStatusCard/PreviewStatusCard";
import { PreviewUrlForm } from "../components/PreviewUrlForm/PreviewUrlForm";
import type { EnvironmentReport } from "../environment/environmentTypes";
import { suggestedDevCommand } from "../services/localServerDetector";
import {
  clearPreviewUrl,
  detectPreview,
  getPreviewSettings,
  openPreviewExternal,
  recordPreviewOpened,
  recordPreviewRefreshed,
  savePreviewUrl,
} from "../services/previewService";
import { openVsCodeTerminal } from "../services/vscodeService";
import type { PreviewSettings } from "../types/previewTypes";
import { emptyPreviewSettings } from "../types/previewTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type PreviewPageProps = {
  currentProject: ProjectMetadata | null;
  environmentReport: EnvironmentReport | null;
  onPreviewSettingsChange: (settings: PreviewSettings) => void;
  previewSettings: PreviewSettings;
};

export function PreviewPage({
  currentProject,
  environmentReport,
  onPreviewSettingsChange,
  previewSettings,
}: PreviewPageProps) {
  const [url, setUrl] = useState(previewSettings.previewUrl ?? "");
  const [detectedUrls, setDetectedUrls] = useState<string[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const devCommand = suggestedDevCommand(environmentReport);

  useEffect(() => {
    if (!currentProject) {
      onPreviewSettingsChange(emptyPreviewSettings);
      setUrl("");
      return;
    }
    void refreshSettings();
  }, [currentProject?.path]);

  useEffect(() => {
    setUrl(previewSettings.previewUrl ?? "");
  }, [previewSettings.previewUrl]);

  async function refreshSettings() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    try {
      const settings = await getPreviewSettings(currentProject.path);
      onPreviewSettingsChange(settings);
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function saveUrl() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      const settings = await savePreviewUrl(currentProject.path, url);
      onPreviewSettingsChange(settings);
      setPreviewKey((key) => key + 1);
      if (settings.previewUrl) {
        await recordPreviewOpened(currentProject.path, settings.previewUrl);
      }
      setMessage({ type: "success", text: "Preview URL saved." });
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function clearUrl() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      const settings = await clearPreviewUrl(currentProject.path);
      onPreviewSettingsChange(settings);
      setDetectedUrls([]);
      setMessage({ type: "success", text: "Preview URL cleared." });
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function detectRunningPreview() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      const result = await detectPreview(currentProject.path);
      setDetectedUrls(result.detectedUrls);
      const settings = await getPreviewSettings(currentProject.path);
      onPreviewSettingsChange(settings);
      if (result.detectedUrls.length > 0) {
        setMessage({ type: "success", text: `Detected ${result.detectedUrls[0]}.` });
      } else {
        setMessage({ type: "error", text: "No local preview server found." });
      }
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function openExternal() {
    if (!currentProject || !previewSettings.previewUrl) {
      return;
    }
    setIsBusy(true);
    try {
      await openPreviewExternal(currentProject.path, previewSettings.previewUrl);
      setMessage({ type: "success", text: "Preview opened in external browser." });
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function refreshPreview() {
    if (!currentProject || !previewSettings.previewUrl) {
      return;
    }
    setPreviewKey((key) => key + 1);
    await recordPreviewRefreshed(currentProject.path, previewSettings.previewUrl).catch(
      () => undefined,
    );
  }

  async function openTerminal() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    try {
      await openVsCodeTerminal(currentProject.path);
      setMessage({
        type: "success",
        text: `VS Code opened. Run: ${devCommand}`,
      });
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  function showError(error: unknown) {
    setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) });
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Open a project to use Browser Preview.
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div>
        <p className="text-sm font-medium text-cyan-300">Browser Preview</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
          Local Web App Preview
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
          Preview local dev servers from SKP while editing and running commands in VS Code.
        </p>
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

      <PreviewStatusCard devCommand={devCommand} settings={previewSettings} />
      <PreviewUrlForm
        detectedUrls={detectedUrls}
        isBusy={isBusy}
        url={url}
        onClear={() => void clearUrl()}
        onDetect={() => void detectRunningPreview()}
        onSave={() => void saveUrl()}
        onSelectDetected={setUrl}
        onUrlChange={setUrl}
      />
      <PreviewPanel
        devCommand={devCommand}
        isBusy={isBusy}
        previewKey={previewKey}
        url={previewSettings.previewUrl}
        onOpenExternal={() => void openExternal()}
        onOpenVsCodeTerminal={() => void openTerminal()}
        onRefresh={() => void refreshPreview()}
      />
    </section>
  );
}
