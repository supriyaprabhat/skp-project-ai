import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  accessModes,
  providerDefaultBaseUrls,
  providerTypes,
  runtimeModes,
  type AppSettings,
} from "../../settings/appSettings";
import { getVsCodeStatus } from "../../services/vscodeService";
import type { VsCodeStatus } from "../../types/vscodeTypes";

type OnboardingWizardProps = {
  settings: AppSettings;
  onFinish: (settings: AppSettings) => void;
  onSettingsChange: (settings: AppSettings) => void;
};

const steps = [
  "Welcome",
  "Model Provider",
  "Provider Endpoint",
  "Access Mode",
  "Runtime Mode",
  "Project Location",
  "VS Code CLI",
  "Docker",
  "Finish",
];

export function OnboardingWizard({
  onFinish,
  onSettingsChange,
  settings,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(settings);
  const [vsCodeStatus, setVsCodeStatus] = useState<VsCodeStatus | null>(null);
  const [checkingVsCode, setCheckingVsCode] = useState(false);

  useEffect(() => setDraft(settings), [settings]);

  async function checkVsCode() {
    setCheckingVsCode(true);
    try {
      const status = await getVsCodeStatus();
      setVsCodeStatus(status);
      if (status.cliPath) {
        update({ vscodeCliPath: status.cliPath });
      }
    } finally {
      setCheckingVsCode(false);
    }
  }

  function update(next: Partial<AppSettings>) {
    const updated = { ...draft, ...next };
    setDraft(updated);
    onSettingsChange(updated);
  }

  function updateProvider(next: Partial<AppSettings["modelProvider"]>) {
    update({ modelProvider: { ...draft.modelProvider, ...next } });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950 p-4">
      <section className="w-full max-w-4xl rounded-lg border border-slate-800 bg-slate-900/70 p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-cyan-300">First-Run Setup</p>
            <h2 className="mt-2 text-2xl font-semibold text-white">{steps[step]}</h2>
          </div>
          <span className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-400">
            Step {step + 1} of {steps.length}
          </span>
        </div>

        <div className="mt-6 min-h-80 rounded-lg border border-slate-800 bg-slate-950/50 p-5">
          {step === 0 ? (
            <Panel title="Welcome to SKP" text="SKP is a Windows-only, single-user, offline-first project workspace. VS Code remains your primary editor and terminal." />
          ) : step === 1 ? (
            <SelectPanel
              label="Choose default model provider"
              options={providerTypes}
              value={draft.modelProvider.providerType}
              onChange={(providerType) =>
                updateProvider({
                  providerType,
                  baseUrl: providerDefaultBaseUrls[providerType] || draft.modelProvider.baseUrl,
                })
              }
            />
          ) : step === 2 ? (
            <div className="space-y-4">
              <TextField label="Base URL" value={draft.modelProvider.baseUrl} onChange={(baseUrl) => updateProvider({ baseUrl })} />
              <TextField label="API key (optional)" value={draft.modelProvider.apiKey} onChange={(apiKey) => updateProvider({ apiKey })} />
              <TextField label="Default model" value={draft.modelProvider.defaultModel} onChange={(defaultModel) => updateProvider({ defaultModel })} />
            </div>
          ) : step === 3 ? (
            <SelectPanel label="Choose default access mode" options={accessModes} value={draft.accessMode} onChange={(accessMode) => update({ accessMode })} />
          ) : step === 4 ? (
            <SelectPanel label="Choose runtime mode" options={runtimeModes} value={draft.runtimeMode} onChange={(runtimeMode) => update({ runtimeMode })} />
          ) : step === 5 ? (
            <TextField
              label="Default project location"
              value={draft.general.defaultProjectLocation}
              onChange={(defaultProjectLocation) =>
                update({
                  general: { ...draft.general, defaultProjectLocation, appName: "SKP" },
                })
              }
            />
          ) : step === 6 ? (
            <div>
              <button className="btn-primary inline-flex items-center gap-2" disabled={checkingVsCode} type="button" onClick={() => void checkVsCode()}>
                {checkingVsCode ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : null}
                Check VS Code CLI
              </button>
              <p className="mt-4 text-sm text-slate-300">
                {vsCodeStatus
                  ? vsCodeStatus.isAvailable
                    ? `VS Code CLI detected: ${vsCodeStatus.detectionSource} (${vsCodeStatus.cliPath})`
                    : "VS Code CLI was not detected. Open VS Code, press Ctrl+Shift+P, search Shell Command, and install the code command in PATH."
                  : "Run the check to verify the code CLI is available."}
              </p>
            </div>
          ) : step === 7 ? (
            <Panel title="Optional Docker Check" text="Docker is optional. SKP can generate Docker suggestions later, but it will not block normal usage if Docker is missing." />
          ) : (
            <Panel title="Finish Setup" text="Your setup choices are ready. You can rerun onboarding from Settings any time." />
          )}
        </div>

        <div className="mt-6 flex justify-between gap-3">
          <button className="btn-secondary" disabled={step === 0} type="button" onClick={() => setStep((current) => current - 1)}>
            Back
          </button>
          {step === steps.length - 1 ? (
            <button className="btn-primary" type="button" onClick={() => onFinish(draft)}>
              Finish Setup
            </button>
          ) : (
            <button className="btn-primary" type="button" onClick={() => setStep((current) => current + 1)}>
              Next
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

function Panel({ text, title }: { text: string; title: string }) {
  return (
    <div>
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">{text}</p>
    </div>
  );
}

function SelectPanel<T extends string>({
  label,
  onChange,
  options,
  value,
}: {
  label: string;
  onChange: (value: T) => void;
  options: readonly T[];
  value: T;
}) {
  return (
    <label className="block max-w-md">
      <span className="text-sm font-medium text-slate-300">{label}</span>
      <select className="input mt-2" value={value} onChange={(event) => onChange(event.target.value as T)}>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function TextField({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className="block max-w-xl">
      <span className="text-sm font-medium text-slate-300">{label}</span>
      <input className="input mt-2" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
