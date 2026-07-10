import type { ControlledCommandRequest } from "../../types/commandTypes";
import { commandPreview } from "../../services/commandRunnerService";

export function CommandReviewModal({
  isOpen,
  onApprove,
  onCancel,
  request,
}: {
  isOpen: boolean;
  onApprove: () => void;
  onCancel: () => void;
  request: ControlledCommandRequest;
}) {
  if (!isOpen) {
    return null;
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="w-full max-w-2xl rounded-lg border border-slate-800 bg-slate-900 p-5 shadow-2xl">
        <h3 className="text-lg font-semibold text-white">Review Command</h3>
        <div className="mt-4 grid gap-3 text-sm text-slate-300">
          <p>Category: {request.category}</p>
          <p>Executable: {request.executable}</p>
          <p>Working directory: {request.workingDirectory}</p>
          <p>Risk: {request.riskLevel}</p>
          <p>Timeout: {request.timeoutSeconds ?? 900}s</p>
        </div>
        <pre className="mt-4 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 p-3 text-sm text-cyan-100">
          {commandPreview(request)}
        </pre>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-secondary" type="button" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn-primary" type="button" onClick={onApprove}>
            Approve and Run
          </button>
        </div>
      </div>
    </div>
  );
}
