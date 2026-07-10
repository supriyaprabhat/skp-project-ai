import type { HelpArticleData, HelpSectionId } from "../../types/helpTypes";

type HelpArticleProps = {
  article: HelpArticleData;
  onOpenRelated: (id: HelpSectionId) => void;
};

export function HelpArticle({ article, onOpenRelated }: HelpArticleProps) {
  return (
    <article className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
      <p className="text-sm font-medium text-cyan-300">Guide</p>
      <h2 className="mt-2 text-2xl font-semibold text-white">{article.title}</h2>
      <Info title="What is this?" text={article.whatIsThis} />
      <Info title="What does it do?" text={article.whatDoesItDo} />
      <Info title="When should I use it?" text={article.whenShouldIUseIt} />
      <List title="Common workflow" items={article.commonWorkflow} />
      <List title="Tips" items={article.tips} />
      <List title="Warnings" items={article.warnings} />
      <div className="mt-5">
        <h3 className="text-sm font-semibold text-slate-200">Related sections</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {article.relatedSections.map((id) => (
            <button className="btn-secondary" key={id} type="button" onClick={() => onOpenRelated(id)}>
              {id.split("-").join(" ")}
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}

function Info({ text, title }: { text: string; title: string }) {
  return (
    <section className="mt-5">
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate-400">{text}</p>
    </section>
  );
}

function List({ items, title }: { items: string[]; title: string }) {
  return (
    <section className="mt-5">
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      <ul className="mt-2 space-y-2 text-sm text-slate-400">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
