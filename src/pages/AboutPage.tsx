import { Copy, Download, FolderOpen, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  exportDiagnostics,
  getAppDataStatus,
  getReleaseInfo,
  openAppDataFolder,
} from "../services/releaseService";
import type { AppDataStatus, DiagnosticsExport, ReleaseInfo } from "../types/releaseTypes";
import { BrandLogo } from "../components/BrandLogo";

export function AboutPage() {
  const [info, setInfo] = useState<ReleaseInfo | null>(null);
  const [appData, setAppData] = useState<AppDataStatus | null>(null);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsExport | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    void refresh();
  }, []);

  const systemInfo = useMemo(() => {
    if (!info) {
      return "";
    }
    return [
      `${info.productName} ${info.version}`,
      `Channel: ${info.releaseChannel}`,
      `Build profile: ${info.buildProfile}`,
      `Platform: ${info.platform} ${info.architecture}`,
      `Tauri: ${info.tauriVersion}`,
      `License: ${info.licenseStatus}`,
    ].join("\n");
  }, [info]);

  async function refresh() {
    setIsLoading(true);
    setMessage(null);
    try {
      const [release, status] = await Promise.all([getReleaseInfo(), getAppDataStatus()]);
      setInfo(release);
      setAppData(status);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setIsLoading(false);
    }
  }

  async function handleExportDiagnostics() {
    setMessage(null);
    try {
      const result = await exportDiagnostics();
      setDiagnostics(result);
      setMessage(`Diagnostics exported to ${result.exportPath}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function handleCopySystemInfo() {
    await navigator.clipboard.writeText(systemInfo);
    setMessage("Version information copied.");
  }

  async function handleOpenAppData() {
    try {
      await openAppDataFolder();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <BrandLogo className="mt-1 h-16 w-16 shrink-0" />
          <div>
            <p className="text-sm font-medium text-cyan-300">About</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
              {info?.productName ?? "SKP Coding Agent"}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              {info?.description ?? "Offline-first AI coding agent for Windows."}
            </p>
          </div>
        </div>
        <button className="btn-secondary inline-flex items-center gap-2" type="button" onClick={refresh}>
          <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {message ? (
        <div className="rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 text-sm text-cyan-100">
          {message}
        </div>
      ) : null}

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Release Information</h3>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Info label="Version" value={info?.version ?? "Loading"} />
          <Info label="Release channel" value={info?.releaseChannel ?? "Loading"} />
          <Info label="Build profile" value={info?.buildProfile ?? "Loading"} />
          <Info label="License status" value={info?.licenseStatus ?? "Free"} />
          <Info label="Platform" value={`${info?.platform ?? "Windows"} ${info?.architecture ?? ""}`} />
          <Info label="Tauri version" value={info?.tauriVersion ?? "Loading"} />
          <Info label="Frontend version" value={info?.frontendVersion ?? "Loading"} />
          <Info label="Publisher" value={info?.publisher ?? "Supriya Prabhat"} />
        </div>
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">App Data and Resources</h3>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <Info label="App data folder" value={appData?.appDataDir ?? "Loading"} />
          <Info label="Initialized folders" value={String(appData?.initializedDirs.length ?? 0)} />
          <Info label="Missing resources" value={String(appData?.missingResources.length ?? 0)} />
        </div>
        {appData?.missingResources.length ? (
          <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-amber-200">
            {appData.missingResources.map((resource) => (
              <li key={resource}>{resource}</li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <h3 className="text-lg font-semibold text-white">Release Candidate Actions</h3>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-secondary inline-flex items-center gap-2" type="button" onClick={handleCopySystemInfo}>
            <Copy className="h-4 w-4" />
            Copy Version Information
          </button>
          <button className="btn-secondary inline-flex items-center gap-2" type="button" onClick={handleExportDiagnostics}>
            <Download className="h-4 w-4" />
            Export Diagnostics
          </button>
          <button className="btn-secondary inline-flex items-center gap-2" type="button" onClick={handleOpenAppData}>
            <FolderOpen className="h-4 w-4" />
            Open App Data Folder
          </button>
        </div>
        {diagnostics ? (
          <p className="mt-4 text-sm text-slate-400">
            Last diagnostics export: {diagnostics.exportPath}
          </p>
        ) : null}
      </section>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-slate-800 bg-slate-950/60 p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-2 break-words text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}
