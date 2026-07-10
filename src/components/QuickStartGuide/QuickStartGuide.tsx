type QuickStartGuideProps = {
  steps: string[];
};

export function QuickStartGuide({ steps }: QuickStartGuideProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">Quick Start Guide</h3>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {steps.map((step, index) => (
          <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4" key={step}>
            <p className="text-xs uppercase tracking-wide text-cyan-300">Step {index + 1}</p>
            <p className="mt-2 text-sm font-semibold text-slate-100">{step}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
