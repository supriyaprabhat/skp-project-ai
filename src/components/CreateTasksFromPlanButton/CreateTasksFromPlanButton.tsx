type CreateTasksFromPlanButtonProps = {
  disabled?: boolean;
  onClick: () => void;
};

export function CreateTasksFromPlanButton({
  disabled = false,
  onClick,
}: CreateTasksFromPlanButtonProps) {
  return (
    <button
      className="btn-primary"
      disabled={disabled}
      type="button"
      onClick={onClick}
    >
      Create Tasks from Plan
    </button>
  );
}
