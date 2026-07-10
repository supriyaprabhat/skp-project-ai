import type { HelpArticleData, HelpFaq, HelpSectionId } from "../../types/helpTypes";
import { HelpArticle } from "../HelpArticle/HelpArticle";
import { HelpSearch } from "../HelpSearch/HelpSearch";
import { QuickStartGuide } from "../QuickStartGuide/QuickStartGuide";

type HelpCenterProps = {
  articles: HelpArticleData[];
  faqs: HelpFaq[];
  query: string;
  quickStartSteps: string[];
  selected: HelpArticleData;
  onOpenArticle: (id: HelpSectionId) => void;
  onQueryChange: (query: string) => void;
  onStartTour: () => void;
};

export function HelpCenter({
  articles,
  faqs,
  onOpenArticle,
  onQueryChange,
  onStartTour,
  query,
  quickStartSteps,
  selected,
}: HelpCenterProps) {
  return (
    <section className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-cyan-300">Help Center</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            Learn SKP
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Search guides, follow quick start steps, and launch the interactive tour.
          </p>
        </div>
        <button className="btn-primary" type="button" onClick={onStartTour}>
          Start Tour
        </button>
      </div>
      <QuickStartGuide steps={quickStartSteps} />
      <div className="grid gap-5 lg:grid-cols-[20rem_1fr]">
        <aside className="space-y-4">
          <HelpSearch query={query} onQueryChange={onQueryChange} />
          <div className="max-h-[34rem] overflow-auto rounded-lg border border-slate-800 bg-slate-900/50 p-2">
            {articles.map((article) => (
              <button
                className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${
                  article.id === selected.id
                    ? "bg-cyan-400/10 text-cyan-100"
                    : "text-slate-400 hover:bg-slate-950 hover:text-slate-100"
                }`}
                key={article.id}
                type="button"
                onClick={() => onOpenArticle(article.id)}
              >
                {article.title}
              </button>
            ))}
          </div>
        </aside>
        <div className="space-y-5">
          <HelpArticle article={selected} onOpenRelated={onOpenArticle} />
          <section className="rounded-lg border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="text-lg font-semibold text-white">FAQ</h3>
            <div className="mt-4 space-y-3">
              {faqs.map((faq) => (
                <button
                  className="block w-full rounded-lg border border-slate-800 bg-slate-950/50 p-4 text-left"
                  key={faq.question}
                  type="button"
                  onClick={() => onOpenArticle(faq.relatedSection)}
                >
                  <p className="font-semibold text-slate-100">{faq.question}</p>
                  <p className="mt-2 text-sm text-slate-400">{faq.answer}</p>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
