import type { AgentDefinition } from "../../agents/agentTypes";

export function AgentDetailsPanel({ agent }: { agent: AgentDefinition | null }) {
  if (!agent) {
    return (
      <section className="rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Select an agent to view details.
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-cyan-300">Agent Details</p>
          <h3 className="mt-2 text-2xl font-semibold text-white">{agent.name}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-400">{agent.description}</p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            agent.enabled
              ? "border border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
              : "border border-slate-700 bg-slate-800 text-slate-300"
          }`}
        >
          {agent.enabled ? "Enabled" : "Disabled"}
        </span>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Info label="Agent ID" value={agent.id} />
        <Info label="Preferred model" value={agent.preferredModel ?? "Use selected model"} />
      </div>

      <div className="mt-5">
        <p className="text-xs uppercase tracking-wide text-slate-500">Allowed tools</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {agent.allowedTools.length > 0 ? (
            agent.allowedTools.map((tool) => (
              <span
                className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs text-slate-300"
                key={tool}
              >
                {tool}
              </span>
            ))
          ) : (
            <span className="text-sm text-slate-500">No tools allowed.</span>
          )}
        </div>
      </div>

      <div className="mt-5 rounded-lg border border-slate-800 bg-slate-950/60 p-4">
        <p className="text-xs uppercase tracking-wide text-slate-500">System prompt</p>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">
          {agent.systemPrompt}
        </p>
      </div>
    </section>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 break-words text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}

