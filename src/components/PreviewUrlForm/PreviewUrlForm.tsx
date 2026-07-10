import { commonPreviewUrls } from "../../services/localServerDetector";

type PreviewUrlFormProps = {
  detectedUrls: string[];
  isBusy: boolean;
  url: string;
  onClear: () => void;
  onDetect: () => void;
  onSave: () => void;
  onSelectDetected: (url: string) => void;
  onUrlChange: (url: string) => void;
};

export function PreviewUrlForm({
  detectedUrls,
  isBusy,
  onClear,
  onDetect,
  onSave,
  onSelectDetected,
  onUrlChange,
  url,
}: PreviewUrlFormProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Preview URL</h3>
      <div className="mt-4 flex flex-col gap-3 lg:flex-row">
        <input
          className="field"
          disabled={isBusy}
          placeholder="http://localhost:5173"
          value={url}
          onChange={(event) => onUrlChange(event.target.value)}
        />
        <button className="btn-primary" disabled={isBusy || !url.trim()} type="button" onClick={onSave}>
          Save URL
        </button>
        <button className="btn-secondary" disabled={isBusy} type="button" onClick={onDetect}>
          Detect Running Preview
        </button>
        <button className="btn-secondary" disabled={isBusy} type="button" onClick={onClear}>
          Clear
        </button>
      </div>
      <div className="mt-4">
        <p className="text-xs uppercase tracking-wide text-slate-500">Common URLs</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {[...detectedUrls, ...commonPreviewUrls()]
            .filter((value, index, values) => values.indexOf(value) === index)
            .map((value) => (
              <button
                className={`rounded-full border px-3 py-1 text-xs transition ${
                  detectedUrls.includes(value)
                    ? "border-emerald-400/50 bg-emerald-400/10 text-emerald-100"
                    : "border-slate-700 text-slate-400 hover:bg-slate-900"
                }`}
                key={value}
                type="button"
                onClick={() => onSelectDetected(value)}
              >
                {value}
              </button>
            ))}
        </div>
      </div>
    </section>
  );
}
