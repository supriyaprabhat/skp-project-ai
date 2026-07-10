import { AgentQueueView } from "../AgentQueueView/AgentQueueView";
import { AgentRunDetails } from "../AgentRunDetails/AgentRunDetails";
import { ToolActivityCard } from "../ToolActivityCard/ToolActivityCard";
import type { AgentWorkflowRun } from "../../types/orchestrationTypes";

type AgentWorkflowPanelProps = {
  isRunning: boolean;
  run: AgentWorkflowRun | null;
  onCancel: () => void;
};

export function AgentWorkflowPanel({ isRunning, onCancel, run }: AgentWorkflowPanelProps) {
  if (!run) {
    return null;
  }

  return (
    <section className="mb-4 rounded-lg border border-cyan-400/20 bg-cyan-400/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-cyan-300">
            Agent Conversation Panel
          </p>
          <h3 className="mt-1 text-lg font-semibold text-white">
            Auto Agent Supervisor
          </h3>
        </div>
        {isRunning ? (
          <button className="btn-secondary" type="button" onClick={onCancel}>
            Cancel Workflow
          </button>
        ) : null}
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_24rem]">
        <div className="space-y-4">
          <AgentRunDetails run={run} />
          <div className="space-y-3">
            {run.messages.map((message) => (
              <article
                className="rounded-lg border border-slate-800 bg-slate-950/50 p-3"
                key={message.id}
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-100">{message.agentName}</p>
                  <span className="text-xs text-slate-500">{message.status}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-400">
                  {message.content}
                </p>
              </article>
            ))}
          </div>
          <ToolActivityCard activities={run.toolActivities} />
        </div>
        <AgentQueueView queue={run.queue} />
      </div>
    </section>
  );
}
