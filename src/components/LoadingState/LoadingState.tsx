import { Loader2 } from "lucide-react";

export function LoadingState({ text = "Loading..." }: { text?: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/40 p-4 text-sm text-slate-400">
      <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
      {text}
    </div>
  );
}
