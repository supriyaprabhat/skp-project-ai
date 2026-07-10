import type { UpdateMetadata } from "../../types/updateTypes";

type ChangelogViewerProps = {
  metadata: UpdateMetadata | null;
  onClose: () => void;
};

export function ChangelogViewer({ metadata, onClose }: ChangelogViewerProps) {
  if (!metadata) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <section className="w-full max-w-2xl rounded-lg border border-slate-800 bg-slate-950 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-cyan-300">Changelog</p>
            <h3 className="mt-2 text-xl font-semibold text-white">
              SKP {metadata.latestVersion}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {metadata.channel} / {metadata.releaseDate}
            </p>
          </div>
          <button className="btn-secondary" type="button" onClick={onClose}>
            Close
          </button>
        </div>
        <ul className="mt-5 space-y-2 text-sm text-slate-300">
          {metadata.changelog.map((item) => (
            <li key={item} className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
              {item}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
