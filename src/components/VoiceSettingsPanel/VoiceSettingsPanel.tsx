import type { VoiceInfo, VoiceSettings } from "../../types/voiceTypes";

type VoiceSettingsPanelProps = {
  isSaving: boolean;
  microphoneAvailable: boolean;
  onChange: (settings: VoiceSettings) => void;
  onSave: () => void;
  onTestVoice: () => void;
  settings: VoiceSettings;
  voices: VoiceInfo[];
};

export function VoiceSettingsPanel({
  isSaving,
  microphoneAvailable,
  onChange,
  onSave,
  onTestVoice,
  settings,
  voices,
}: VoiceSettingsPanelProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-white">Voice Settings</h3>
          <p className="mt-1 text-sm text-slate-400">
            Microphone status: {microphoneAvailable ? "available" : "unavailable"}
          </p>
        </div>
        <button className="btn-primary" disabled={isSaving} type="button" onClick={onSave}>
          Save Voice Settings
        </button>
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Toggle
          checked={settings.enableVoiceInput}
          label="Enable voice input"
          onChange={(enableVoiceInput) => onChange({ ...settings, enableVoiceInput })}
        />
        <Toggle
          checked={settings.enableTextToSpeech}
          label="Enable text-to-speech replies"
          onChange={(enableTextToSpeech) => onChange({ ...settings, enableTextToSpeech })}
        />
        <Toggle
          checked={settings.autoSpeakAssistantReplies}
          label="Auto-speak assistant replies"
          onChange={(autoSpeakAssistantReplies) =>
            onChange({ ...settings, autoSpeakAssistantReplies })
          }
        />
        <label className="block">
          <span className="text-sm font-medium text-slate-300">Selected language</span>
          <input
            className="field mt-2"
            value={settings.selectedLanguage}
            onChange={(event) =>
              onChange({ ...settings, selectedLanguage: event.target.value })
            }
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-slate-300">Selected voice</span>
          <select
            className="field mt-2"
            value={settings.selectedVoice}
            onChange={(event) =>
              onChange({ ...settings, selectedVoice: event.target.value })
            }
          >
            <option value="">System default</option>
            {voices.map((voice) => (
              <option key={`${voice.name}-${voice.lang}`} value={voice.name}>
                {voice.name} ({voice.lang}){voice.default ? " default" : ""}
              </option>
            ))}
          </select>
        </label>
        <NumberField
          label="Speech rate"
          max={2}
          min={0.5}
          step={0.1}
          value={settings.speechRate}
          onChange={(speechRate) => onChange({ ...settings, speechRate })}
        />
        <NumberField
          label="Speech pitch"
          max={2}
          min={0}
          step={0.1}
          value={settings.speechPitch}
          onChange={(speechPitch) => onChange({ ...settings, speechPitch })}
        />
      </div>
      <button className="btn-secondary mt-5" type="button" onClick={onTestVoice}>
        Test Voice
      </button>
    </section>
  );
}

function Toggle({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-lg border border-slate-800 bg-slate-950/50 px-4 py-3">
      <span className="text-sm font-medium text-slate-200">{label}</span>
      <input
        checked={checked}
        className="h-5 w-5 accent-cyan-400"
        type="checkbox"
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}

function NumberField({
  label,
  max,
  min,
  onChange,
  step,
  value,
}: {
  label: string;
  max: number;
  min: number;
  onChange: (value: number) => void;
  step: number;
  value: number;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-300">{label}</span>
      <input
        className="field mt-2"
        max={max}
        min={min}
        step={step}
        type="number"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
