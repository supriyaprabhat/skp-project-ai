import { ShieldCheck, ShieldAlert, RefreshCw } from "lucide-react";
import { useState } from "react";
import { runSecurityAudit } from "../services/securityService";
import type { AppSettings } from "../settings/appSettings";
import type { PluginState } from "../types/pluginTypes";
import type { SecurityAuditResult } from "../types/securityTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type SecurityPageProps = {
  currentProject: ProjectMetadata | null;
  pluginState: PluginState;
  settings: AppSettings;
};

export function SecurityPage({ currentProject, pluginState, settings }: SecurityPageProps) {
  const [audit, setAudit] = useState<SecurityAuditResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function runAudit() {
    setIsRunning(true);
    setError(null);
    try {
      setAudit(await runSecurityAudit(currentProject?.path ?? null, settings, pluginState));
    } catch (auditError) {
      setError(auditError instanceof Error ? auditError.message : String(auditError));
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Security Center</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Release Hardening
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Review workspace boundaries, protected paths, command policy, trusted tools,
            model privacy, and plugin permissions before end-to-end testing.
          </p>
        </div>
        <button
          className="focus-ring inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isRunning}
          type="button"
          onClick={runAudit}
        >
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${isRunning ? "animate-spin" : ""}`} />
          Run Security Audit
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard label="Workspace" value={currentProject?.name ?? "None"} />
        <SummaryCard label="Access Mode" value={settings.accessMode} />
        <SummaryCard label="Runtime Mode" value={settings.runtimeMode} />
      </div>

      {error ? (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-100">
          {error}
        </div>
      ) : null}

      <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
        <div className="flex items-center gap-3">
          {audit?.status === "failed" ? (
            <ShieldAlert className="h-5 w-5 text-rose-300" />
          ) : (
            <ShieldCheck className="h-5 w-5 text-emerald-300" />
          )}
          <div>
            <h3 className="text-lg font-semibold text-white">Security Audit</h3>
            <p className="text-sm text-slate-400">
              {audit
                ? `Status: ${audit.status}. Last run: ${new Date(audit.generatedAt).toLocaleString()}`
                : "Run an audit to populate findings."}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3">
          {audit?.findings.map((finding) => (
            <article
              key={finding.id}
              className="rounded-lg border border-slate-800 bg-slate-950/60 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-semibold text-white">{finding.title}</h4>
                <span className={`rounded-full px-2 py-1 text-xs ${badgeClass(finding.status)}`}>
                  {finding.status}
                </span>
              </div>
              <p className="mt-2 text-sm text-slate-300">{finding.description}</p>
              <p className="mt-2 text-xs uppercase tracking-[0.18em] text-slate-500">
                {finding.source} · {finding.severity}
              </p>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-4">
      <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-2 text-lg font-semibold text-white">{value}</p>
    </div>
  );
}

function badgeClass(status: SecurityAuditResult["status"]) {
  if (status === "passed") {
    return "bg-emerald-400/10 text-emerald-200";
  }
  if (status === "warning") {
    return "bg-amber-400/10 text-amber-200";
  }
  return "bg-rose-400/10 text-rose-200";
}
