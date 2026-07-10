type EmptyStateProps = {
  title: string;
  text: string;
};

export function EmptyState({ text, title }: EmptyStateProps) {
  return (
    <div className="rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center">
      <p className="text-lg font-semibold text-white">{title}</p>
      <p className="mt-2 text-sm text-slate-500">{text}</p>
    </div>
  );
}
