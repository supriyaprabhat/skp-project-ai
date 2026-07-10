import { ExternalLink, RefreshCw } from "lucide-react";
import type { UpdateSettings, UpdateState } from "../../types/updateTypes";
import { UpdateStatusCard } from "../UpdateStatusCard/UpdateStatusCard";

type UpdatePanelProps = {
  agentSummary: string | null;
  isBusy: boolean;
  settings: UpdateSettings;
  state: UpdateState;
  onCheck: () => void;
  onOpenRelease: () => void;
  onSettingsChange: (settings: UpdateSettings) => void;
  onShowChangelog: () => void;
  onSkip: () => void;
};

export function UpdatePanel({
  agentSummary,
  isBusy,
  settings,
  state,
  onCheck,
  onOpenRelease,
  onSettingsChange,
  onShowChangelog,
  onSkip,
}: UpdatePanelProps) {
  return (
    <div className="space-y-5">
      <UpdateStatusCard state={state} />
      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Update Settings</h3>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              checked={settings.checkOnStartup}
              className="h-4 w-4 accent-cyan-400"
              type="checkbox"
              onChange={(event) =>
                onSettingsChange({ ...settings, checkOnStartup: event.target.checked })
              }
            />
            Check for updates on startup
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input
              checked={settings.showReleaseNotes}
              className="h-4 w-4 accent-cyan-400"
              type="checkbox"
              onChange={(event) =>
                onSettingsChange({ ...settings, showReleaseNotes: event.target.checked })
              }
            />
            Show release notes
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Update channel</span>
            <select
              className="input mt-2"
              value={settings.channel}
              onChange={(event) =>
                onSettingsChange({
                  ...settings,
                  channel: event.target.value === "beta" ? "beta" : "stable",
                })
              }
            >
              <option value="stable">stable</option>
              <option value="beta">beta</option>
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Local JSON file URL</span>
            <input
              className="input mt-2"
              placeholder="http://127.0.0.1:8080/skp-update.json"
              value={settings.metadataUrl}
              onChange={(event) =>
                onSettingsChange({ ...settings, metadataUrl: event.target.value })
              }
            />
          </label>
          <label className="block lg:col-span-2">
            <span className="text-sm font-medium text-slate-300">GitHub releases URL placeholder</span>
            <input
              className="input mt-2"
              value={settings.githubReleasesUrl}
              onChange={(event) =>
                onSettingsChange({ ...settings, githubReleasesUrl: event.target.value })
              }
            />
          </label>
          <label className="block lg:col-span-2">
            <span className="text-sm font-medium text-slate-300">Manual version metadata</span>
            <textarea
              className="input mt-2 min-h-44 resize-y font-mono text-xs"
              value={settings.manualMetadataJson}
              onChange={(event) =>
                onSettingsChange({ ...settings, manualMetadataJson: event.target.value })
              }
            />
          </label>
        </div>
      </section>
      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary inline-flex items-center gap-2" disabled={isBusy} type="button" onClick={onCheck}>
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            {isBusy ? "Checking..." : "Check for Updates"}
          </button>
          <button className="btn-secondary" disabled={!state.metadata} type="button" onClick={onShowChangelog}>
            View Changelog
          </button>
          <button className="btn-secondary inline-flex items-center gap-2" disabled={!state.metadata} type="button" onClick={onOpenRelease}>
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
            Download Update / Open Release Page
          </button>
          <button className="btn-secondary" disabled={!state.latestAvailableVersion} type="button" onClick={onSkip}>
            Mark Version as Skipped
          </button>
        </div>
      </section>
      {agentSummary ? (
        <section className="rounded-lg border border-cyan-400/30 bg-cyan-400/10 p-5">
          <h3 className="text-lg font-semibold text-white">Auto Update Agent</h3>
          <pre className="mt-3 whitespace-pre-wrap text-sm leading-6 text-cyan-50">{agentSummary}</pre>
        </section>
      ) : null}
    </div>
  );
}
