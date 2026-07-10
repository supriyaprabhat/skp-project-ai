import { Mic, MicOff } from "lucide-react";
import { createSpeechRecognition } from "../../services/speechRecognitionService";
import type { VoiceSettings } from "../../types/voiceTypes";

type MicrophoneButtonProps = {
  disabled: boolean;
  isListening: boolean;
  settings: VoiceSettings;
  onError: (message: string) => void;
  onListeningChange: (listening: boolean) => void;
  onText: (text: string) => void;
};

export function MicrophoneButton({
  disabled,
  isListening,
  onError,
  onListeningChange,
  onText,
  settings,
}: MicrophoneButtonProps) {
  function startListening() {
    try {
      const recognition = createSpeechRecognition(settings.selectedLanguage);
      onListeningChange(true);
      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((result) => result[0]?.transcript ?? "")
          .join(" ")
          .trim();
        if (transcript) {
          onText(transcript);
        }
      };
      recognition.onerror = () => {
        onError("Speech recognition is not available on this system.");
        onListeningChange(false);
      };
      recognition.onend = () => onListeningChange(false);
      recognition.start();
    } catch (error) {
      onError(error instanceof Error ? error.message : String(error));
      onListeningChange(false);
    }
  }

  return (
    <button
      className={`focus-ring inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
        isListening
          ? "border-rose-400/50 bg-rose-400/10 text-rose-100"
          : "border-slate-700 text-slate-200 hover:bg-slate-900"
      }`}
      disabled={disabled || isListening}
      type="button"
      onClick={startListening}
    >
      {isListening ? (
        <MicOff aria-hidden="true" className="h-4 w-4" />
      ) : (
        <Mic aria-hidden="true" className="h-4 w-4" />
      )}
      {isListening ? "Listening" : "Mic"}
    </button>
  );
}
