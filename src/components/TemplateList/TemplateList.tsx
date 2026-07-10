import type { TemplateMetadata } from "../../types/templateTypes";

type TemplateListProps = {
  custom?: boolean;
  onCreate: (template: TemplateMetadata) => void;
  onDelete?: (template: TemplateMetadata) => void;
  onEdit?: (template: TemplateMetadata) => void;
  templates: TemplateMetadata[];
  title: string;
};

export function TemplateList({
  custom = false,
  onCreate,
  onDelete,
  onEdit,
  templates,
  title,
}: TemplateListProps) {
  return (
    <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {templates.map((template) => (
          <article
            className="rounded-lg border border-slate-800 bg-slate-950/60 p-4"
            key={template.id}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="font-semibold text-slate-100">{template.name}</h4>
                <p className="mt-1 text-sm leading-6 text-slate-400">
                  {template.description}
                </p>
              </div>
              <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2 py-1 text-xs text-cyan-100">
                {template.sourceType}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
              <span>{template.category}</span>
              <span>{template.framework}</span>
              <span>{template.language}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-primary" type="button" onClick={() => onCreate(template)}>
                Create Project
              </button>
              {custom && onEdit ? (
                <button className="btn-secondary" type="button" onClick={() => onEdit(template)}>
                  Edit Metadata
                </button>
              ) : null}
              {custom && onDelete ? (
                <button className="btn-secondary" type="button" onClick={() => onDelete(template)}>
                  Delete
                </button>
              ) : null}
            </div>
          </article>
        ))}
        {templates.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-800 p-6 text-center text-sm text-slate-500 lg:col-span-2">
            No templates found.
          </p>
        ) : null}
      </div>
    </section>
  );
}
