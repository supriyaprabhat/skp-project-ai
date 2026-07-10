type DockerCommandPreviewProps = {
  command: string;
  compose: string;
  onCopyCommand: () => void;
  onSuggestCompose: () => void;
};

export function DockerCommandPreview({
  command,
  compose,
  onCopyCommand,
  onSuggestCompose,
}: DockerCommandPreviewProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-white">Generated Commands</h3>
        <div className="flex gap-2">
          <button className="btn-secondary" type="button" onClick={onCopyCommand}>
            Copy Docker Run
          </button>
          <button className="btn-secondary" type="button" onClick={onSuggestCompose}>
            Suggest Compose
          </button>
        </div>
      </div>
      <p className="mt-2 text-sm text-slate-400">
        SKP does not run containers yet. Run these from the VS Code terminal after review.
      </p>
      <pre className="mt-4 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 text-xs leading-5 text-slate-300">
        {command}
      </pre>
      <pre className="mt-4 max-h-80 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 text-xs leading-5 text-slate-300">
        {compose}
      </pre>
    </section>
  );
}
