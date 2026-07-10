import { ClipboardList } from "lucide-react";

type CreateDebugTaskButtonProps = {
  disabled?: boolean;
  onClick: () => void;
};

export function CreateDebugTaskButton({ disabled, onClick }: CreateDebugTaskButtonProps) {
  return (
    <button
      className="btn-secondary inline-flex items-center gap-2"
      disabled={disabled}
      type="button"
      onClick={onClick}
    >
      <ClipboardList aria-hidden="true" className="h-4 w-4" />
      Create Debug Task
    </button>
  );
}
