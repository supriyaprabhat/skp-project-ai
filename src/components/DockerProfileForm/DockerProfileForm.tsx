import type { DockerProfile } from "../../types/dockerTypes";

type DockerProfileFormProps = {
  draft: DockerProfile;
  onCancel: () => void;
  onChange: (profile: DockerProfile) => void;
  onSave: () => void;
};

export function DockerProfileForm({
  draft,
  onCancel,
  onChange,
  onSave,
}: DockerProfileFormProps) {
  return (
    <section className="rounded-lg border border-cyan-400/30 bg-cyan-400/5 p-5">
      <h3 className="text-lg font-semibold text-white">Docker Profile</h3>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Field label="Name" value={draft.name} onChange={(name) => onChange({ ...draft, name })} />
        <Field label="Project type" value={draft.projectType} onChange={(projectType) => onChange({ ...draft, projectType })} />
        <Field label="Image" value={draft.image} onChange={(image) => onChange({ ...draft, image })} />
        <Field label="Container name" value={draft.containerName} onChange={(containerName) => onChange({ ...draft, containerName })} />
        <Field label="Working directory" value={draft.workingDirectory} onChange={(workingDirectory) => onChange({ ...draft, workingDirectory })} />
        <Field label="Start command" value={draft.startCommand} onChange={(startCommand) => onChange({ ...draft, startCommand })} />
        <ListField label="Ports" values={draft.ports} onChange={(ports) => onChange({ ...draft, ports })} />
        <ListField label="Volumes" values={draft.volumes} onChange={(volumes) => onChange({ ...draft, volumes })} />
        <ListField label="Environment variables" values={draft.environmentVariables} onChange={(environmentVariables) => onChange({ ...draft, environmentVariables })} />
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-secondary" type="button" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn-primary" disabled={!draft.name.trim() || !draft.image.trim()} type="button" onClick={onSave}>
          Save Profile
        </button>
      </div>
    </section>
  );
}

function Field({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-300">{label}</span>
      <input className="field mt-2" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function ListField({
  label,
  onChange,
  values,
}: {
  label: string;
  onChange: (values: string[]) => void;
  values: string[];
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-300">{label}</span>
      <textarea
        className="field mt-2 min-h-24"
        value={values.join("\n")}
        onChange={(event) =>
          onChange(event.target.value.split("\n").map((item) => item.trim()).filter(Boolean))
        }
      />
    </label>
  );
}
