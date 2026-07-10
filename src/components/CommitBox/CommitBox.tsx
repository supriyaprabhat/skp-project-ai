type CommitBoxProps = {
  commitMessage: string;
  disabled: boolean;
  isBusy: boolean;
  onChange: (message: string) => void;
  onCommit: () => void;
};

export function CommitBox({
  commitMessage,
  disabled,
  isBusy,
  onChange,
  onCommit,
}: CommitBoxProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
      <h3 className="text-sm font-semibold text-slate-100">Commit Changes</h3>
      <textarea
        className="field mt-3 min-h-24"
        disabled={disabled || isBusy}
        placeholder="Describe the change..."
        value={commitMessage}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        className="btn-primary mt-3"
        disabled={disabled || isBusy || !commitMessage.trim()}
        type="button"
        onClick={onCommit}
      >
        Commit
      </button>
      <p className="mt-3 text-xs leading-5 text-slate-500">
        SKP commits through the Git Manager only. VS Code remains the editor and
        terminal.
      </p>
    </section>
  );
}
