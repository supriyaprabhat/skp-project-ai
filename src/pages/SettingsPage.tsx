import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import {
  accessModes,
  appearanceModes,
  providerDefaultBaseUrls,
  providerTypes,
  runtimeModes,
  type AppSettings,
  type SettingsErrors,
} from "../settings/appSettings";
import {
  describeAccessMode,
  getLocalPermissionDecision,
  permissionActionTypes,
} from "../permissions/permissionTypes";
import {
  autoDetectModelProvider,
  normalizedBaseUrl,
  testModelProviderConnection,
} from "../chat/modelProviderClient";
import { PerformanceSettingsPanel } from "../components/PerformanceSettingsPanel/PerformanceSettingsPanel";
import { exportDiagnostics, openAppDataFolder } from "../services/releaseService";

type SettingsPageProps = {
  errors: SettingsErrors;
  exportText: string | null;
  importText: string;
  message: { type: "success" | "error"; text: string } | null;
  onChange: (settings: AppSettings) => void;
  onExportSettings: (includeApiKeys: boolean) => void;
  onImportSettings: (overwriteApiKeys: boolean) => void;
  onImportTextChange: (value: string) => void;
  onResetOnboarding: () => void;
  onRunOnboarding: () => void;
  onReset: () => void;
  onSave: () => void;
  settings: AppSettings;
};

export function SettingsPage({
  errors,
  exportText,
  importText,
  message,
  onChange,
  onExportSettings,
  onImportSettings,
  onImportTextChange,
  onResetOnboarding,
  onRunOnboarding,
  onReset,
  onSave,
  settings,
}: SettingsPageProps) {
  const [connectionMessage, setConnectionMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [isAutoDetecting, setIsAutoDetecting] = useState(false);
  const [detectedModels, setDetectedModels] = useState<string[]>([]);
  const [appDataMessage, setAppDataMessage] = useState<string | null>(null);

  function update(next: Partial<AppSettings>) {
    onChange({ ...settings, ...next });
  }

  function updateGeneral(next: Partial<AppSettings["general"]>) {
    update({ general: { ...settings.general, ...next, appName: "SKP" } });
  }

  function updateProvider(next: Partial<AppSettings["modelProvider"]>) {
    update({ modelProvider: { ...settings.modelProvider, ...next } });
  }

  function handleNumberChange(
    field: "temperature" | "maxTokens" | "contextLength",
    event: ChangeEvent<HTMLInputElement>,
  ) {
    updateProvider({ [field]: Number(event.target.value) });
  }

  function updatePerformance(next: Partial<AppSettings["performance"]>) {
    update({ performance: { ...settings.performance, ...next } });
  }

  function updateOrchestration(next: Partial<AppSettings["orchestration"]>) {
    update({ orchestration: { ...settings.orchestration, ...next } });
  }

  function updateCommands(next: Partial<AppSettings["commands"]>) {
    update({ commands: { ...settings.commands, ...next } });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave();
  }

  async function handleTestConnection() {
    setIsTestingConnection(true);
    setConnectionMessage(null);

    try {
      const normalizedSettings = {
        ...settings,
        modelProvider: {
          ...settings.modelProvider,
          baseUrl: normalizedBaseUrl(settings.modelProvider.baseUrl),
        },
      };
      const result = await testModelProviderConnection(normalizedSettings);
      setDetectedModels(result.models);
      onChange(normalizedSettings);
      setConnectionMessage({
        type: "success",
        text: `Connected via ${result.url}. Found ${result.models.length} model(s).`,
      });
    } catch (error) {
      setConnectionMessage({
        type: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setIsTestingConnection(false);
    }
  }

  async function handleAutoDetectProvider() {
    setIsAutoDetecting(true);
    setConnectionMessage(null);

    try {
      const result = await autoDetectModelProvider();
      const nextModel = result.models[0] ?? settings.modelProvider.defaultModel;
      setDetectedModels(result.models);
      onChange({
        ...settings,
        modelProvider: {
          ...settings.modelProvider,
          providerType: result.providerType ?? settings.modelProvider.providerType,
          baseUrl: result.baseUrl,
          defaultModel: nextModel,
        },
      });
      setConnectionMessage({
        type: "success",
        text:
          result.message ||
          `${result.providerType ?? "Provider"} detected. Found ${result.models.length} model(s).`,
      });
    } catch (error) {
      setDetectedModels([]);
      setConnectionMessage({
        type: "error",
        text: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setIsAutoDetecting(false);
    }
  }

  async function handleOpenAppDataFolder() {
    setAppDataMessage(null);
    try {
      await openAppDataFolder();
      setAppDataMessage("Opened SKP app data folder.");
    } catch (error) {
      setAppDataMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function handleExportDiagnostics() {
    setAppDataMessage(null);
    try {
      const result = await exportDiagnostics();
      setAppDataMessage(`Diagnostics exported to ${result.exportPath}`);
    } catch (error) {
      setAppDataMessage(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <form className="mx-auto max-w-6xl space-y-5" onSubmit={handleSubmit}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-cyan-300">Phase 2</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Settings
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Configure local SKP preferences. These settings are stored on this machine
            and loaded when the app starts.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="focus-ring rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900"
            onClick={onReset}
          >
            Reset Settings
          </button>
          <button
            type="submit"
            className="focus-ring rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300"
          >
            Save Settings
          </button>
        </div>
      </div>

      {message ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            message.type === "success"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
              : "border-rose-400/30 bg-rose-400/10 text-rose-100"
          }`}
          role="status"
        >
          {message.text}
        </div>
      ) : null}
      {connectionMessage ? (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            connectionMessage.type === "success"
              ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
              : "border-rose-400/30 bg-rose-400/10 text-rose-100"
          }`}
          role="status"
        >
          {connectionMessage.text}
        </div>
      ) : null}

      <SettingsSection title="General Settings">
        <ReadOnlyField label="App name" value={settings.general.appName} />
        <TextField
          label="Default project location"
          placeholder="Example: D:\\Projects"
          value={settings.general.defaultProjectLocation}
          onChange={(value) => updateGeneral({ defaultProjectLocation: value })}
        />
        <ToggleField
          checked={settings.general.autoOpenLastProject}
          label="Auto-open last project"
          onChange={(checked) => updateGeneral({ autoOpenLastProject: checked })}
        />
        <TextField
          label="VS Code CLI path"
          placeholder="Example: C:\\Users\\you\\AppData\\Local\\Programs\\Microsoft VS Code\\bin\\code.cmd"
          value={settings.vscodeCliPath}
          onChange={(vscodeCliPath) => update({ vscodeCliPath })}
        />
      </SettingsSection>

      <SettingsSection title="Onboarding">
        <button className="btn-secondary" type="button" onClick={onResetOnboarding}>
          Reset onboarding
        </button>
        <button className="btn-secondary" type="button" onClick={onRunOnboarding}>
          Run onboarding again
        </button>
        <p className="text-sm leading-6 text-slate-500 lg:col-span-2">
          First-run setup is stored locally and can be restarted without changing project files.
        </p>
      </SettingsSection>

      <SettingsSection title="Settings Export / Import">
        <div className="flex flex-wrap gap-2 lg:col-span-2">
          <button className="btn-secondary" type="button" onClick={() => onExportSettings(false)}>
            Export settings without API keys
          </button>
          <button className="btn-secondary" type="button" onClick={() => onExportSettings(true)}>
            Export settings with API keys
          </button>
        </div>
        {exportText ? (
          <textarea className="input min-h-48 font-mono text-xs lg:col-span-2" readOnly value={exportText} />
        ) : null}
        <label className="block lg:col-span-2">
          <span className="text-sm font-medium text-slate-300">Import settings JSON</span>
          <textarea
            className="input mt-2 min-h-48 font-mono text-xs"
            value={importText}
            onChange={(event) => onImportTextChange(event.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-2 lg:col-span-2">
          <button className="btn-secondary" type="button" onClick={() => onImportSettings(false)}>
            Import without overwriting API keys
          </button>
          <button className="btn-secondary" type="button" onClick={() => onImportSettings(true)}>
            Import and overwrite API keys
          </button>
        </div>
      </SettingsSection>

      <SettingsSection title="Application Data and Diagnostics">
        <button className="btn-secondary" type="button" onClick={handleOpenAppDataFolder}>
          Open App Data Folder
        </button>
        <button className="btn-secondary" type="button" onClick={handleExportDiagnostics}>
          Export Diagnostics
        </button>
        <p className="text-sm leading-6 text-slate-500 lg:col-span-2">
          Diagnostics exclude API keys, environment secret values, private keys, and project source code.
        </p>
        {appDataMessage ? (
          <p className="rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-4 py-3 text-sm text-cyan-100 lg:col-span-2">
            {appDataMessage}
          </p>
        ) : null}
      </SettingsSection>

      <SettingsSection title="Model Provider Settings">
        <SelectField
          label="Provider type"
          options={providerTypes}
          value={settings.modelProvider.providerType}
          onChange={(providerType) =>
            updateProvider({
              providerType,
              baseUrl:
                providerDefaultBaseUrls[providerType] || settings.modelProvider.baseUrl,
            })
          }
        />
        <TextField
          error={errors.baseUrl}
          label="Base URL"
          placeholder={
            providerDefaultBaseUrls[settings.modelProvider.providerType] ||
            "https://example.com/v1"
          }
          value={settings.modelProvider.baseUrl}
          onChange={(baseUrl) => updateProvider({ baseUrl })}
        />
        <TextField
          label="API key"
          placeholder="Optional"
          type="password"
          value={settings.modelProvider.apiKey}
          onChange={(apiKey) => updateProvider({ apiKey })}
        />
        <TextField
          label="Default model"
          placeholder="Example: llama3.1"
          value={settings.modelProvider.defaultModel}
          onChange={(defaultModel) => updateProvider({ defaultModel })}
        />
        <NumberField
          error={errors.temperature}
          label="Temperature"
          max={2}
          min={0}
          step={0.1}
          value={settings.modelProvider.temperature}
          onChange={(event) => handleNumberChange("temperature", event)}
        />
        <NumberField
          error={errors.maxTokens}
          label="Max tokens"
          min={1}
          step={1}
          value={settings.modelProvider.maxTokens}
          onChange={(event) => handleNumberChange("maxTokens", event)}
        />
        <NumberField
          error={errors.contextLength}
          label="Context length"
          min={1}
          step={1}
          value={settings.modelProvider.contextLength}
          onChange={(event) => handleNumberChange("contextLength", event)}
        />
        <ToggleField
          checked={settings.modelProvider.streamResponse}
          label="Stream response"
          onChange={(streamResponse) => updateProvider({ streamResponse })}
        />
        {detectedModels.length > 0 ? (
          <SelectField
            label="Detected models"
            options={detectedModels}
            value={
              detectedModels.includes(settings.modelProvider.defaultModel)
                ? settings.modelProvider.defaultModel
                : detectedModels[0]
            }
            onChange={(defaultModel) => updateProvider({ defaultModel })}
          />
        ) : null}
        <div className="flex flex-wrap gap-2 lg:col-span-2">
          <button
            className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isAutoDetecting}
            type="button"
            onClick={handleAutoDetectProvider}
          >
            {isAutoDetecting ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : null}
            Auto Detect Provider
          </button>
          <button
            className="focus-ring inline-flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isTestingConnection}
            type="button"
            onClick={handleTestConnection}
          >
            {isTestingConnection ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : null}
            Test Connection
          </button>
        </div>
      </SettingsSection>

      <SettingsSection title="Access Mode Settings">
        <SegmentedOptions
          options={accessModes}
          value={settings.accessMode}
          onChange={(accessMode) => update({ accessMode })}
        />
        <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4 lg:col-span-2">
          <p className="text-sm font-medium text-slate-100">
            {settings.accessMode}
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            {describeAccessMode(settings.accessMode)}
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {permissionActionTypes.map((actionType) => (
              <div
                className="rounded-md border border-slate-800 bg-slate-900/70 px-3 py-2"
                key={actionType}
              >
                <p className="text-xs text-slate-400">{actionType}</p>
                <p className="mt-1 text-xs font-semibold text-cyan-200">
                  {getLocalPermissionDecision(settings.accessMode, actionType)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Runtime Mode Settings">
        <SegmentedOptions
          options={runtimeModes}
          value={settings.runtimeMode}
          onChange={(runtimeMode) => update({ runtimeMode })}
        />
      </SettingsSection>

      <SettingsSection title="Git Automation Settings">
        <ToggleField
          checked={settings.automation.autoCommitAfterApprovedTask}
          label="Auto commit after successful approved task"
          onChange={(autoCommitAfterApprovedTask) =>
            update({
              automation: {
                ...settings.automation,
                autoCommitAfterApprovedTask,
              },
            })
          }
        />
        <p className="text-sm leading-6 text-slate-500">
          Disabled by default. This placeholder setting prepares future approved-task
          workflows without committing automatically yet.
        </p>
        <ToggleField
          checked={settings.automation.autoUpdateDocumentationAfterSuccessfulTask}
          label="Auto-update documentation after successful task"
          onChange={(autoUpdateDocumentationAfterSuccessfulTask) =>
            update({
              automation: {
                ...settings.automation,
                autoUpdateDocumentationAfterSuccessfulTask,
              },
            })
          }
        />
        <p className="text-sm leading-6 text-slate-500">
          Disabled by default. In Full Control mode this allows SKP to update
          documentation after successful approved task execution.
        </p>
      </SettingsSection>

      <SettingsSection title="Performance Settings">
        <NumberField
          error={errors.maxScanDepth}
          label="Max scan depth"
          min={1}
          step={1}
          value={settings.performance.maxScanDepth}
          onChange={(event) => updatePerformance({ maxScanDepth: Number(event.target.value) })}
        />
        <NumberField
          error={errors.maxFilesToScan}
          label="Max files to scan"
          min={1}
          step={100}
          value={settings.performance.maxFilesToScan}
          onChange={(event) => updatePerformance({ maxFilesToScan: Number(event.target.value) })}
        />
        <NumberField
          error={errors.chatContextLimit}
          label="Chat context limit"
          min={1}
          step={1}
          value={settings.performance.chatContextLimit}
          onChange={(event) => updatePerformance({ chatContextLimit: Number(event.target.value) })}
        />
        <NumberField
          error={errors.timelinePageSize}
          label="Timeline page size"
          min={1}
          step={10}
          value={settings.performance.timelinePageSize}
          onChange={(event) => updatePerformance({ timelinePageSize: Number(event.target.value) })}
        />
        <NumberField
          error={errors.snapshotRetentionDays}
          label="Snapshot/backup retention days"
          min={1}
          step={1}
          value={settings.performance.snapshotRetentionDays}
          onChange={(event) =>
            updatePerformance({ snapshotRetentionDays: Number(event.target.value) })
          }
        />
        <ToggleField
          checked={settings.performance.enableCaching}
          label="Enable environment scan caching"
          onChange={(enableCaching) => updatePerformance({ enableCaching })}
        />
        <p className="text-sm leading-6 text-slate-500 lg:col-span-2">
          Large projects are scanned with ignored folders, depth limits, and file-count
          warnings. Caching reuses the last scan until performance scan settings change.
        </p>
        <div className="lg:col-span-2">
          <PerformanceSettingsPanel settings={settings.performance} />
        </div>
      </SettingsSection>

      <SettingsSection title="Agent Orchestration Settings">
        <NumberField
          error={errors.maxAgentLoops}
          label="Max agent loops"
          min={1}
          step={1}
          value={settings.orchestration.maxAgentLoops}
          onChange={(event) => updateOrchestration({ maxAgentLoops: Number(event.target.value) })}
        />
        <NumberField
          error={errors.maxToolCalls}
          label="Max tool calls"
          min={1}
          step={1}
          value={settings.orchestration.maxToolCalls}
          onChange={(event) => updateOrchestration({ maxToolCalls: Number(event.target.value) })}
        />
        <NumberField
          error={errors.maxFileChanges}
          label="Max file changes"
          min={1}
          step={1}
          value={settings.orchestration.maxFileChanges}
          onChange={(event) => updateOrchestration({ maxFileChanges: Number(event.target.value) })}
        />
        <NumberField
          error={errors.timeoutSeconds}
          label="Workflow timeout seconds"
          min={1}
          step={15}
          value={settings.orchestration.timeoutSeconds}
          onChange={(event) => updateOrchestration({ timeoutSeconds: Number(event.target.value) })}
        />
        <p className="text-sm leading-6 text-slate-500 lg:col-span-2">
          Auto Agent supervises enabled agents, prevents duplicate work by sharing prior
          agent results, and stops workflows that exceed these limits.
        </p>
      </SettingsSection>

      <SettingsSection title="Command Runner Settings">
        <ToggleField
          checked={settings.commands.allowAutomaticValidationCommands}
          label="Allow automatic validation commands"
          onChange={(allowAutomaticValidationCommands) =>
            updateCommands({ allowAutomaticValidationCommands })
          }
        />
        <ToggleField
          checked={settings.commands.allowAutomaticLowRiskCommands}
          label="Allow automatic low-risk commands"
          onChange={(allowAutomaticLowRiskCommands) =>
            updateCommands({ allowAutomaticLowRiskCommands })
          }
        />
        <ToggleField
          checked={settings.commands.alwaysApproveDependencyInstallation}
          label="Always require approval for dependency installation"
          onChange={(alwaysApproveDependencyInstallation) =>
            updateCommands({ alwaysApproveDependencyInstallation })
          }
        />
        <ToggleField
          checked={settings.commands.alwaysApproveGitCommands}
          label="Always require approval for Git commands"
          onChange={(alwaysApproveGitCommands) =>
            updateCommands({ alwaysApproveGitCommands })
          }
        />
        <NumberField
          error={errors.defaultCommandTimeout}
          label="Default command timeout seconds"
          min={1}
          step={30}
          value={settings.commands.defaultCommandTimeout}
          onChange={(event) =>
            updateCommands({ defaultCommandTimeout: Number(event.target.value) })
          }
        />
        <NumberField
          error={errors.maximumConcurrentProcesses}
          label="Maximum concurrent processes"
          min={1}
          step={1}
          value={settings.commands.maximumConcurrentProcesses}
          onChange={(event) =>
            updateCommands({ maximumConcurrentProcesses: Number(event.target.value) })
          }
        />
        <p className="text-sm leading-6 text-slate-500 lg:col-span-2">
          SKP executes only structured, allowlisted commands through the controlled
          backend runner. VS Code remains the primary manual terminal.
        </p>
      </SettingsSection>

      <SettingsSection title="Appearance Settings">
        <SegmentedOptions
          disabledOptions={["Light", "System"]}
          options={appearanceModes}
          value={settings.appearance}
          onChange={(appearance) => update({ appearance })}
        />
        <p className="text-sm text-slate-500 lg:col-span-2">
          Dark theme is active. Light and system theme modes are placeholders for a
          future appearance phase.
        </p>
      </SettingsSection>
    </form>
  );
}

function SettingsSection({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">{children}</div>
    </section>
  );
}

function ReadOnlyField({ label, value }: { label: string; value: string }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-300">{label}</span>
      <input className="input mt-2 opacity-80" readOnly value={value} />
    </label>
  );
}

function TextField({
  error,
  label,
  onChange,
  placeholder,
  type = "text",
  value,
}: {
  error?: string;
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: "text" | "password";
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-300">{label}</span>
      <input
        className={`input mt-2 ${error ? "border-rose-400/70" : ""}`}
        placeholder={placeholder}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <p className="mt-2 text-sm text-rose-300">{error}</p> : null}
    </label>
  );
}

function NumberField({
  error,
  label,
  max,
  min,
  onChange,
  step,
  value,
}: {
  error?: string;
  label: string;
  max?: number;
  min: number;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  step: number;
  value: number;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-300">{label}</span>
      <input
        className={`input mt-2 ${error ? "border-rose-400/70" : ""}`}
        max={max}
        min={min}
        step={step}
        type="number"
        value={Number.isNaN(value) ? "" : value}
        onChange={onChange}
      />
      {error ? <p className="mt-2 text-sm text-rose-300">{error}</p> : null}
    </label>
  );
}

function SelectField<T extends string>({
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
    <label className="block">
      <span className="text-sm font-medium text-slate-300">{label}</span>
      <select
        className="input mt-2"
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function ToggleField({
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

function SegmentedOptions<T extends string>({
  disabledOptions = [],
  onChange,
  options,
  value,
}: {
  disabledOptions?: readonly string[];
  onChange: (value: T) => void;
  options: readonly T[];
  value: T;
}) {
  return (
    <div className="flex flex-wrap gap-2 lg:col-span-2">
      {options.map((option) => {
        const isDisabled = disabledOptions.includes(option);
        const isSelected = option === value;

        return (
          <button
            key={option}
            className={`focus-ring rounded-lg border px-4 py-2 text-sm font-medium transition ${
              isSelected
                ? "border-cyan-400/60 bg-cyan-400/10 text-cyan-100"
                : "border-slate-700 text-slate-300 hover:bg-slate-900"
            } ${isDisabled ? "cursor-not-allowed opacity-50 hover:bg-transparent" : ""}`}
            disabled={isDisabled}
            type="button"
            onClick={() => onChange(option)}
          >
            {option}
            {isDisabled ? <span className="ml-2 text-xs text-slate-500">Soon</span> : null}
          </button>
        );
      })}
    </div>
  );
}
