import type { AgentDefinition } from "../../agents/agentTypes";

type AgentListProps = {
  activeAgentId: string;
  agents: AgentDefinition[];
  onSelect: (agentId: string) => void;
};

export function AgentList({ activeAgentId, agents, onSelect }: AgentListProps) {
  return (
    <div className="space-y-2">
      {agents.map((agent) => (
        <button
          className={`focus-ring w-full rounded-lg border px-4 py-3 text-left transition ${
            agent.id === activeAgentId
              ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-100"
              : "border-slate-800 bg-slate-950/50 text-slate-300 hover:bg-slate-900"
          }`}
          key={agent.id}
          type="button"
          onClick={() => onSelect(agent.id)}
        >
          <span className="block text-sm font-semibold">{agent.name}</span>
          <span className="mt-1 line-clamp-2 block text-xs leading-5 text-slate-500">
            {agent.description}
          </span>
        </button>
      ))}
    </div>
  );
}

