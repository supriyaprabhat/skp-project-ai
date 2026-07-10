import { Volume2, VolumeX } from "lucide-react";

type SpeakButtonProps = {
  disabled: boolean;
  onSpeak: () => void;
  onStop: () => void;
};

export function SpeakButton({ disabled, onSpeak, onStop }: SpeakButtonProps) {
  return (
    <span className="mt-3 flex gap-2">
      <button
        className="focus-ring inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
        disabled={disabled}
        type="button"
        onClick={onSpeak}
      >
        <Volume2 aria-hidden="true" className="h-3 w-3" />
        Speak
      </button>
      <button
        className="focus-ring inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-900"
        type="button"
        onClick={onStop}
      >
        <VolumeX aria-hidden="true" className="h-3 w-3" />
        Stop Speaking
      </button>
    </span>
  );
}
