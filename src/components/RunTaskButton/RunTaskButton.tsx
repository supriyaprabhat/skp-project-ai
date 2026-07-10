import { Play } from "lucide-react";

type RunTaskButtonProps = {
  disabled?: boolean;
  onClick: () => void;
};

export function RunTaskButton({ disabled = false, onClick }: RunTaskButtonProps) {
  return (
    <button
      className="focus-ring inline-flex items-center gap-1 rounded-md border border-cyan-400/40 px-2 py-1 text-xs font-medium text-cyan-100 transition hover:bg-cyan-400/10 disabled:cursor-not-allowed disabled:opacity-50"
      disabled={disabled}
      type="button"
      onClick={onClick}
    >
      <Play aria-hidden="true" className="h-3 w-3" />
      Run Task with Agent
    </button>
  );
}
