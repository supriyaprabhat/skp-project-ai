import { useEffect, useState } from "react";
import { VoiceSettingsPanel } from "../components/VoiceSettingsPanel/VoiceSettingsPanel";
import { isSpeechRecognitionAvailable } from "../services/speechRecognitionService";
import {
  availableVoices,
  isTextToSpeechAvailable,
  speakText,
  stopSpeaking,
} from "../services/textToSpeechService";
import { saveVoiceSettings } from "../services/voiceService";
import type { VoiceInfo, VoiceSettings } from "../types/voiceTypes";
import type { ProjectMetadata } from "../workspace/projectTypes";

type VoicePageProps = {
  currentProject: ProjectMetadata | null;
  onVoiceSettingsChange: (settings: VoiceSettings) => void;
  voiceSettings: VoiceSettings;
};

export function VoicePage({
  currentProject,
  onVoiceSettingsChange,
  voiceSettings,
}: VoicePageProps) {
  const [draft, setDraft] = useState(voiceSettings);
  const [voices, setVoices] = useState<VoiceInfo[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );

  useEffect(() => setDraft(voiceSettings), [voiceSettings]);

  useEffect(() => {
    loadVoices();
    if (isTextToSpeechAvailable()) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      if (isTextToSpeechAvailable()) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  function loadVoices() {
    setVoices(availableVoices());
  }

  async function save() {
    if (!currentProject) {
      return;
    }
    setIsSaving(true);
    setMessage(null);
    try {
      const saved = await saveVoiceSettings(currentProject.path, draft);
      onVoiceSettingsChange(saved);
      setMessage({ type: "success", text: "Voice settings saved." });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) });
    } finally {
      setIsSaving(false);
    }
  }

  function testVoice() {
    try {
      speakText("SKP voice output is ready.", draft);
      setMessage({ type: "success", text: "Test voice started." });
    } catch (error) {
      setMessage({ type: "error", text: error instanceof Error ? error.message : String(error) });
    }
  }

  if (!currentProject) {
    return (
      <section className="mx-auto max-w-6xl rounded-lg border border-dashed border-slate-800 bg-slate-900/30 p-8 text-center text-sm text-slate-400">
        Open a project to configure Voice Manager.
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Voice Manager</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Speech Input and Spoken Replies
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Uses browser/WebView speech APIs when available. VS Code remains the editor
            and terminal.
          </p>
        </div>
        <button className="btn-secondary" type="button" onClick={stopSpeaking}>
          Stop Speaking
        </button>
      </div>

      {message ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.type === "success"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
              : "border-rose-400/30 bg-rose-400/10 text-rose-100"
          }`}
        >
          {message.text}
        </div>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-3">
        <InfoTile
          label="Microphone status"
          value={isSpeechRecognitionAvailable() ? "Available" : "Unavailable"}
        />
        <InfoTile label="Available voices" value={String(voices.length)} />
        <InfoTile label="Selected voice" value={draft.selectedVoice || "System default"} />
      </section>

      {!isSpeechRecognitionAvailable() ? (
        <div className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
          Speech recognition is not available on this system.
        </div>
      ) : null}

      <VoiceSettingsPanel
        isSaving={isSaving}
        microphoneAvailable={isSpeechRecognitionAvailable()}
        settings={draft}
        voices={voices}
        onChange={setDraft}
        onSave={() => void save()}
        onTestVoice={testVoice}
      />
    </section>
  );
}

function InfoTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 break-words text-sm font-semibold text-slate-100">{value}</p>
    </div>
  );
}
