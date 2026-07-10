import type { DockerStatus } from "../../types/dockerTypes";

export function DockerStatusCard({ status }: { status: DockerStatus }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Docker Status</h3>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <InfoTile label="Docker" value={status.dockerInstalled ? "Installed" : "Not installed"} />
        <InfoTile label="Engine" value={status.dockerRunning ? "Running" : "Not running"} />
        <InfoTile label="Compose" value={status.composeAvailable ? "Available" : "Unavailable"} />
      </div>
      {!status.dockerInstalled ? (
        <ol className="mt-4 list-decimal space-y-1 rounded-lg border border-amber-400/20 bg-amber-400/10 p-4 pl-8 text-sm text-amber-100">
          {status.setupInstructions.map((instruction) => (
            <li key={instruction}>{instruction}</li>
          ))}
        </ol>
      ) : (
        <div className="mt-4 space-y-1 text-sm text-slate-400">
          <p>{status.dockerVersion}</p>
          <p>{status.composeVersion ?? "Docker Compose unavailable"}</p>
        </div>
      )}
    </section>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}
