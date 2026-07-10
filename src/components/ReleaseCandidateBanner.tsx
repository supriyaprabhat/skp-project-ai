import { X } from "lucide-react";
import type { ReleaseInfo } from "../types/releaseTypes";

type ReleaseCandidateBannerProps = {
  info: ReleaseInfo | null;
  isDismissed: boolean;
  onDismiss: () => void;
  onOpenKnownIssues: () => void;
};

export function ReleaseCandidateBanner({
  info,
  isDismissed,
  onDismiss,
  onOpenKnownIssues,
}: ReleaseCandidateBannerProps) {
  if (isDismissed || info?.releaseChannel !== "rc") {
    return null;
  }

  return (
    <div className="border-b border-amber-400/20 bg-amber-400/10 px-4 py-2 text-sm text-amber-100 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <p>
          <span className="font-semibold">SKP Release Candidate</span>
          <span className="text-amber-200/80"> / {info.version}</span>
        </p>
        <div className="flex items-center gap-2">
          <button
            className="rounded-md border border-amber-300/30 px-3 py-1 text-xs font-semibold text-amber-50 transition hover:bg-amber-300/10"
            type="button"
            onClick={onOpenKnownIssues}
          >
            Known Issues
          </button>
          <button
            aria-label="Dismiss release candidate banner"
            className="rounded-md p-1 text-amber-100 transition hover:bg-amber-300/10"
            type="button"
            onClick={onDismiss}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
