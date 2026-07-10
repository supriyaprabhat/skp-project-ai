export type ToastMessage = {
  id: string;
  type: "success" | "error" | "info";
  text: string;
};

type ToastHostProps = {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
};

export function ToastHost({ onDismiss, toasts }: ToastHostProps) {
  return (
    <div className="fixed right-4 top-4 z-[60] w-full max-w-sm space-y-2">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          className={`w-full rounded-lg border px-4 py-3 text-left text-sm shadow-2xl ${
            toast.type === "success"
              ? "border-emerald-400/30 bg-emerald-950 text-emerald-50"
              : toast.type === "error"
                ? "border-rose-400/30 bg-rose-950 text-rose-50"
                : "border-cyan-400/30 bg-slate-950 text-cyan-50"
          }`}
          type="button"
          onClick={() => onDismiss(toast.id)}
        >
          {toast.text}
        </button>
      ))}
    </div>
  );
}
