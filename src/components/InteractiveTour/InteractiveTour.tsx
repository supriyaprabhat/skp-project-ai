import { useEffect, useState } from "react";
import { walkthroughSteps } from "../../services/walkthroughService";

type InteractiveTourProps = {
  index: number;
  isOpen: boolean;
  onComplete: () => void;
  onIndexChange: (index: number) => void;
  onSkip: () => void;
};

export function InteractiveTour({
  index,
  isOpen,
  onComplete,
  onIndexChange,
  onSkip,
}: InteractiveTourProps) {
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setTargetRect(null);
      return;
    }

    function updateRect() {
      const step = walkthroughSteps[index] ?? walkthroughSteps[0];
      const target = document.querySelector<HTMLElement>(
        `[data-tour-target="${step.target}"]`,
      );
      setTargetRect(target?.getBoundingClientRect() ?? null);
    }

    updateRect();
    window.addEventListener("resize", updateRect);
    return () => window.removeEventListener("resize", updateRect);
  }, [index, isOpen]);

  if (!isOpen) {
    return null;
  }

  const step = walkthroughSteps[index] ?? walkthroughSteps[0];
  const isLast = index === walkthroughSteps.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      {targetRect ? (
        <div
          className="pointer-events-none fixed rounded-xl border-2 border-cyan-300 shadow-[0_0_0_9999px_rgba(2,6,23,0.45),0_0_28px_rgba(103,232,249,0.45)]"
          style={{
            height: targetRect.height + 10,
            left: targetRect.left - 5,
            top: targetRect.top - 5,
            width: targetRect.width + 10,
          }}
        />
      ) : null}
      <section className="w-full max-w-lg rounded-lg border border-cyan-400/30 bg-slate-950 p-5 shadow-2xl">
        <p className="text-xs uppercase tracking-wide text-cyan-300">
          Interactive Tour / {step.target}
        </p>
        <h3 className="mt-2 text-xl font-semibold text-white">{step.title}</h3>
        <p className="mt-3 text-sm leading-6 text-slate-300">{step.text}</p>
        <div className="mt-4 rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-sm text-slate-400">
          Look for the <span className="font-semibold text-cyan-200">{step.target}</span> section in the sidebar.
        </div>
        <div className="mt-5 flex flex-wrap justify-between gap-2">
          <button className="btn-secondary" type="button" onClick={onSkip}>
            Skip Tour
          </button>
          <div className="flex gap-2">
            <button className="btn-secondary" disabled={index === 0} type="button" onClick={() => onIndexChange(index - 1)}>
              Previous
            </button>
            <button className="btn-primary" type="button" onClick={() => (isLast ? onComplete() : onIndexChange(index + 1))}>
              {isLast ? "Finish Tour" : "Next"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
