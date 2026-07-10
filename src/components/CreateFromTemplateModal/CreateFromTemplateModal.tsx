import { useState } from "react";
import type { TemplateMetadata } from "../../types/templateTypes";

type CreateFromTemplateModalProps = {
  destinationFolder: string;
  isBusy: boolean;
  onCancel: () => void;
  onChangeDestination: (value: string) => void;
  onCreate: (projectName: string, destinationFolder: string) => void;
  onPickDestination: () => void;
  template: TemplateMetadata;
};

export function CreateFromTemplateModal({
  destinationFolder,
  isBusy,
  onCancel,
  onChangeDestination,
  onCreate,
  onPickDestination,
  template,
}: CreateFromTemplateModalProps) {
  const [projectName, setProjectName] = useState(template.name.replace(/\s+/g, "-"));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <section className="w-full max-w-xl rounded-lg border border-slate-800 bg-slate-950 p-5">
        <p className="text-sm text-cyan-300">Create Project From Template</p>
        <h3 className="mt-1 text-xl font-semibold text-white">{template.name}</h3>
        <label className="mt-4 block">
          <span className="text-sm font-medium text-slate-300">Project name</span>
          <input
            className="field mt-2"
            value={projectName}
            onChange={(event) => setProjectName(event.target.value)}
          />
        </label>
        <label className="mt-4 block">
          <span className="text-sm font-medium text-slate-300">Destination folder</span>
          <div className="mt-2 flex gap-2">
            <input
              className="field"
              value={destinationFolder}
              onChange={(event) => onChangeDestination(event.target.value)}
            />
            <button className="btn-secondary" type="button" onClick={onPickDestination}>
              Browse
            </button>
          </div>
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-secondary" disabled={isBusy} type="button" onClick={onCancel}>
            Cancel
          </button>
          <button
            className="btn-primary"
            disabled={isBusy || !projectName.trim() || !destinationFolder.trim()}
            type="button"
            onClick={() => onCreate(projectName, destinationFolder)}
          >
            Create Project
          </button>
        </div>
      </section>
    </div>
  );
}
