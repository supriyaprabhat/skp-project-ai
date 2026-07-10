import { useEffect, useState } from "react";
import { VSCodePanel } from "../components/VSCodePanel/VSCodePanel";
import {
  getVsCodeIntegration,
  openFileInVsCode,
  openProjectInVsCode,
  openVsCodeTerminal,
  selectVsCodeCli,
  testVsCodeCli,
} from "../services/vscodeService";
import type { AppSettings } from "../settings/appSettings";
import type { VsCodeIntegrationState } from "../types/vscodeTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type VSCodePageProps = {
  currentProject: ProjectMetadata | null;
  settings: AppSettings;
  onSettingsChange: (settings: AppSettings) => void;
};

export function VSCodePage({ currentProject, onSettingsChange, settings }: VSCodePageProps) {
  const [state, setState] = useState<VsCodeIntegrationState | null>(null);
  const [message, setMessage] = useState<MessageState | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    if (!currentProject) {
      setState(null);
      return;
    }
    void refresh();
  }, [currentProject?.path]);

  async function refresh() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      const nextState = await getVsCodeIntegration(currentProject.path);
      setState(nextState);
      if (nextState.status.cliPath && nextState.status.cliPath !== settings.vscodeCliPath) {
        onSettingsChange({ ...settings, vscodeCliPath: nextState.status.cliPath });
      }
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleBrowseCli() {
    setIsBusy(true);
    setMessage(null);
    try {
      const selected = await selectVsCodeCli();
      if (!selected) {
        return;
      }
      const result = await testVsCodeCli(selected);
      if (!result.isAvailable || !result.cliPath) {
        setMessage({ type: "error", text: "Selected file is not a working VS Code CLI." });
        return;
      }
      onSettingsChange({ ...settings, vscodeCliPath: result.cliPath });
      setMessage({
        type: "success",
        text: `VS Code CLI saved: ${result.cliPath}`,
      });
      await refresh();
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function handleTestCli() {
    setIsBusy(true);
    setMessage(null);
    try {
      const result = await testVsCodeCli(settings.vscodeCliPath);
      setState((current) =>
        current
          ? { ...current, status: result }
          : current,
      );
      if (result.isAvailable && result.cliPath) {
        onSettingsChange({ ...settings, vscodeCliPath: result.cliPath });
        setMessage({
          type: "success",
          text: `VS Code CLI works (${result.version ?? "version unknown"}): ${result.detectionSource}`,
        });
      } else {
        setMessage({ type: "error", text: "VS Code CLI was not found." });
      }
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  async function run(action: () => Promise<void>, success: string) {
    setIsBusy(true);
    setMessage(null);
    try {
      await action();
      setMessage({ type: "success", text: success });
      await refresh();
    } catch (error) {
      showError(error);
    } finally {
      setIsBusy(false);
    }
  }

  function showError(error: unknown) {
    setMessage({
      type: "error",
      text: error instanceof Error ? error.message : String(error),
    });
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Open a project to use VS Code integration.
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div>
        <p className="text-sm font-medium text-cyan-300">VS Code</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
          VS Code Integration Manager
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
          SKP uses VS Code as the primary editor and terminal. No internal editor or
          terminal is built into SKP.
        </p>
      </div>
      {message ? <Message message={message} /> : null}
      <VSCodePanel
        currentProjectName={currentProject.name}
        isBusy={isBusy}
        state={state}
        savedCliPath={settings.vscodeCliPath}
        onBrowseCli={() => void handleBrowseCli()}
        onOpenFile={(filePath) =>
          void run(
            () => openFileInVsCode(currentProject.path, filePath),
            "File opened in VS Code.",
          )
        }
        onOpenProject={() =>
          void run(
            () => openProjectInVsCode(currentProject.path),
            "Project opened in VS Code.",
          )
        }
        onOpenTerminal={() =>
          void run(
            () => openVsCodeTerminal(currentProject.path),
            "VS Code terminal requested.",
          )
        }
        onTestCli={() => void handleTestCli()}
      />
    </section>
  );
}

type MessageState = { type: "success" | "error"; text: string };

function Message({ message }: { message: MessageState }) {
  return (
    <div
      className={`rounded-lg border px-4 py-3 text-sm ${
        message.type === "error"
          ? "border-rose-400/30 bg-rose-400/10 text-rose-100"
          : "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
      }`}
    >
      {message.text}
    </div>
  );
}
