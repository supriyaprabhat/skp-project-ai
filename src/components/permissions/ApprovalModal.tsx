import type { PendingApproval } from "../../permissions/permissionTypes";

type ApprovalModalProps = {
  approval: PendingApproval;
  isSaving: boolean;
  onApprove: () => void;
  onReject: () => void;
};

export function ApprovalModal({
  approval,
  isSaving,
  onApprove,
  onReject,
}: ApprovalModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <section className="w-full max-w-lg rounded-lg border border-slate-800 bg-slate-950 p-5 shadow-2xl">
        <p className="text-sm font-medium text-cyan-300">Approval Required</p>
        <h3 className="mt-2 text-xl font-semibold text-white">{approval.actionType}</h3>
        <p className="mt-3 text-sm leading-6 text-slate-300">
          {approval.description}
        </p>
        <div className="mt-4 rounded-lg border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs uppercase tracking-wide text-slate-500">Risk level</p>
          <p className={`mt-1 text-sm font-semibold ${riskClass(approval.riskLevel)}`}>
            {approval.riskLevel}
          </p>
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button
            className="focus-ring rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSaving}
            type="button"
            onClick={onReject}
          >
            Reject
          </button>
          <button
            className="focus-ring rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSaving}
            type="button"
            onClick={onApprove}
          >
            Approve
          </button>
        </div>
      </section>
    </div>
  );
}

function riskClass(riskLevel: PendingApproval["riskLevel"]) {
  if (riskLevel === "high") {
    return "text-rose-300";
  }

  if (riskLevel === "medium") {
    return "text-amber-300";
  }

  return "text-emerald-300";
}
