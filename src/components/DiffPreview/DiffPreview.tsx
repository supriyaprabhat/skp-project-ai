import { simpleDiff } from "../../services/diffService";

type DiffPreviewProps = {
  before: string;
  after: string;
};

export function DiffPreview({ after, before }: DiffPreviewProps) {
  const rows = simpleDiff(before, after);
  return (
    <pre className="max-h-80 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs leading-5">
      {rows.map((row, index) => (
        <div className={rowClass(row.type)} key={`${row.type}-${index}`}>
          {row.text || " "}
        </div>
      ))}
    </pre>
  );
}

function rowClass(type: "same" | "added" | "removed" | "changed") {
  if (type === "added") {
    return "text-emerald-300";
  }
  if (type === "removed") {
    return "text-rose-300";
  }
  if (type === "changed") {
    return "text-amber-200";
  }
  return "text-slate-400";
}
