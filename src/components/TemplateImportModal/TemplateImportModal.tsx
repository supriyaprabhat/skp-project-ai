import { useState } from "react";
import type { TemplateMetadata, TemplateSourceType } from "../../types/templateTypes";

type TemplateImportModalProps = {
  initialPath: string;
  initialSourceType: TemplateSourceType;
  onClose: () => void;
  onSave: (template: TemplateMetadata) => void;
  template?: TemplateMetadata;
};

export function TemplateImportModal({
  initialPath,
  initialSourceType,
  onClose,
  onSave,
  template,
}: TemplateImportModalProps) {
  const [draft, setDraft] = useState<TemplateMetadata>(
    template ?? {
      id: `custom-${Date.now()}`,
      name: "",
      description: "",
      category: "Custom",
      framework: "",
      language: "",
      version: "1.0.0",
      author: "Local",
      tags: [],
      sourceType: initialSourceType,
      sourcePath: initialPath,
      createdAt: timestamp(),
      updatedAt: timestamp(),
    },
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <section className="w-full max-w-2xl rounded-lg border border-slate-800 bg-slate-950 p-5">
        <h3 className="text-lg font-semibold text-white">Template Metadata</h3>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <Field label="Name" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
          <Field label="Category" value={draft.category} onChange={(category) => setDraft({ ...draft, category })} />
          <Field label="Framework" value={draft.framework} onChange={(framework) => setDraft({ ...draft, framework })} />
          <Field label="Language" value={draft.language} onChange={(language) => setDraft({ ...draft, language })} />
          <Field label="Version" value={draft.version} onChange={(version) => setDraft({ ...draft, version })} />
          <Field label="Author" value={draft.author} onChange={(author) => setDraft({ ...draft, author })} />
          <label className="block lg:col-span-2">
            <span className="text-sm font-medium text-slate-300">Description</span>
            <textarea
              className="field mt-2 min-h-24"
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
            />
          </label>
          <Field
            label="Tags, comma separated"
            value={draft.tags.join(", ")}
            onChange={(tags) =>
              setDraft({
                ...draft,
                tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean),
              })
            }
          />
          <Field
            label="Source path"
            value={draft.sourcePath}
            onChange={(sourcePath) => setDraft({ ...draft, sourcePath })}
          />
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-secondary" type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn-primary"
            disabled={!draft.name.trim() || !draft.sourcePath.trim()}
            type="button"
            onClick={() => onSave({ ...draft, updatedAt: timestamp() })}
          >
            Save Template
          </button>
        </div>
      </section>
    </div>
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

function timestamp() {
  return String(Math.floor(Date.now() / 1000));
}
