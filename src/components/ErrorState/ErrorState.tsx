export function ErrorState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-rose-400/30 bg-rose-400/10 p-4 text-sm text-rose-100">
      {text}
    </div>
  );
}
