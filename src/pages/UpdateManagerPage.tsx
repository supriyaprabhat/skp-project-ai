import { useEffect, useState } from "react";
import { ChangelogViewer } from "../components/ChangelogViewer/ChangelogViewer";
import { UpdatePanel } from "../components/UpdatePanel/UpdatePanel";
import {
  checkForUpdates,
  getProjectUpdateSettings,
  loadUpdateState,
  markVersionSkipped,
  openProjectUpdateRelease,
  saveProjectUpdateSettings,
  saveUpdateState,
} from "../services/updateService";
import { noUpdateSummary, summarizeUpdate } from "../services/updateAgentService";
import { recordTimeline } from "../services/timelineService";
import type { UpdateSettings, UpdateState } from "../types/updateTypes";
import { emptyUpdateSettings, emptyUpdateState } from "../types/updateTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type UpdateManagerPageProps = {
  currentProject: ProjectMetadata | null;
  settings: UpdateSettings;
  state: UpdateState;
  onSettingsChange: (settings: UpdateSettings) => void;
  onStateChange: (state: UpdateState) => void;
};

export function UpdateManagerPage({
  currentProject,
  settings,
  state,
  onSettingsChange,
  onStateChange,
}: UpdateManagerPageProps) {
  const [draftSettings, setDraftSettings] = useState(settings);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showChangelog, setShowChangelog] = useState(false);
  const [agentSummary, setAgentSummary] = useState<string | null>(null);

  useEffect(() => setDraftSettings(settings), [settings]);

  useEffect(() => {
    if (currentProject) {
      void loadSettings();
    }
  }, [currentProject?.path]);

  async function loadSettings() {
    if (!currentProject) {
      onSettingsChange(emptyUpdateSettings);
      onStateChange(emptyUpdateState);
      return;
    }
    try {
      const loaded = await getProjectUpdateSettings(currentProject.path);
      onSettingsChange(loaded);
      setDraftSettings(loaded);
      onStateChange(loadUpdateState());
    } catch (error) {
      setMessage(normalizeError(error));
    }
  }

  async function saveSettings(nextSettings: UpdateSettings) {
    setDraftSettings(nextSettings);
    onSettingsChange(nextSettings);
    if (!currentProject) {
      return;
    }
    try {
      onSettingsChange(await saveProjectUpdateSettings(currentProject.path, nextSettings));
    } catch (error) {
      setMessage(normalizeError(error));
    }
  }

  async function checkUpdates() {
    if (!currentProject) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    try {
      await recordTimeline(currentProject.path, "update_check_started", draftSettings.channel);
      const nextState = await checkForUpdates(draftSettings, state.skippedVersions);
      saveUpdateState(nextState);
      onStateChange(nextState);
      await recordTimeline(
        currentProject.path,
        "update_check_completed",
        nextState.latestAvailableVersion ?? "No version",
      );
      await recordTimeline(
        currentProject.path,
        nextState.updateAvailable ? "update_available" : "update_not_available",
        nextState.latestAvailableVersion ?? nextState.currentVersion,
      );
      setAgentSummary(
        nextState.updateAvailable && nextState.metadata
          ? summarizeUpdate(nextState.metadata, nextState.currentVersion)
          : noUpdateSummary(nextState.currentVersion),
      );
      setMessage(nextState.updateAvailable ? "Update available." : "No update available.");
    } catch (error) {
      const failedState = saveUpdateState({
        ...state,
        status: "failed",
        error: normalizeError(error),
        lastCheckedAt: timestamp(),
      });
      onStateChange(failedState);
      await recordTimeline(currentProject.path, "update_check_failed", failedState.error ?? "");
      setMessage(failedState.error);
    } finally {
      setIsBusy(false);
    }
  }

  async function openRelease() {
    if (!currentProject) {
      return;
    }
    const url = state.metadata?.downloadUrl || draftSettings.githubReleasesUrl;
    if (!url) {
      setMessage("No release URL is configured.");
      return;
    }
    try {
      await openProjectUpdateRelease(currentProject.path, url);
    } catch (error) {
      setMessage(normalizeError(error));
    }
  }

  async function viewChangelog() {
    if (currentProject) {
      await recordTimeline(currentProject.path, "changelog_viewed", state.latestAvailableVersion ?? "");
    }
    setShowChangelog(true);
  }

  async function skipVersion() {
    if (!currentProject) {
      return;
    }
    const nextState = markVersionSkipped(state);
    onStateChange(nextState);
    await recordTimeline(
      currentProject.path,
      "update_skipped",
      nextState.latestAvailableVersion ?? "",
    );
    setMessage("Version marked as skipped.");
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Open a project to manage update settings.
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div>
        <p className="text-sm font-medium text-cyan-300">Update Manager</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
          Auto Update Agent
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
          Check update metadata, review changelogs, and open the release page manually.
        </p>
      </div>
      {message ? (
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-sm text-slate-300">
          {message}
        </div>
      ) : null}
      <UpdatePanel
        agentSummary={agentSummary}
        isBusy={isBusy}
        settings={draftSettings}
        state={state}
        onCheck={() => void checkUpdates()}
        onOpenRelease={() => void openRelease()}
        onSettingsChange={(nextSettings) => void saveSettings(nextSettings)}
        onShowChangelog={() => void viewChangelog()}
        onSkip={() => void skipVersion()}
      />
      {showChangelog ? (
        <ChangelogViewer metadata={state.metadata} onClose={() => setShowChangelog(false)} />
      ) : null}
    </section>
  );
}

function normalizeError(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function timestamp() {
  return String(Math.floor(Date.now() / 1000));
}
