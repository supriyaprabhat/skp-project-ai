import { ExternalLink, RefreshCw, Terminal } from "lucide-react";

type PreviewPanelProps = {
  devCommand: string;
  isBusy: boolean;
  previewKey: number;
  url: string | null;
  onOpenExternal: () => void;
  onOpenVsCodeTerminal: () => void;
  onRefresh: () => void;
};

export function PreviewPanel({
  devCommand,
  isBusy,
  onOpenExternal,
  onOpenVsCodeTerminal,
  onRefresh,
  previewKey,
  url,
}: PreviewPanelProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-white">Browser Preview</h3>
          <p className="mt-1 text-sm text-slate-400">
            Run the dev server from VS Code, then preview the local app here.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" disabled={isBusy || !url} type="button" onClick={onRefresh}>
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Refresh
          </button>
          <button className="btn-secondary" disabled={isBusy || !url} type="button" onClick={onOpenExternal}>
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
            Open External
          </button>
          <button className="btn-primary" disabled={isBusy} type="button" onClick={onOpenVsCodeTerminal}>
            <Terminal aria-hidden="true" className="h-4 w-4" />
            Open VS Code Terminal
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-300">
        Suggested command: <code>{devCommand}</code>
      </div>

      <div className="mt-4 h-[34rem] overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
        {url ? (
          <iframe
            className="h-full w-full bg-white"
            key={`${url}-${previewKey}`}
            sandbox="allow-forms allow-modals allow-pointer-lock allow-popups allow-same-origin allow-scripts"
            src={url}
            title="SKP Browser Preview"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-center text-sm text-slate-500">
            Save or detect a local preview URL to load it here.
          </div>
        )}
      </div>
    </section>
  );
}
