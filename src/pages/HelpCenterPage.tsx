import { useEffect, useMemo, useState } from "react";
import { HelpCenter } from "../components/HelpCenter/HelpCenter";
import {
  getHelpArticle,
  helpArticles,
  helpFaqs,
  quickStartSteps,
  saveRecentHelpGuide,
} from "../services/helpService";
import { searchHelp } from "../services/helpSearchService";
import type { HelpSectionId } from "../types/helpTypes";

type HelpCenterPageProps = {
  selectedArticleId: HelpSectionId;
  onArticleViewed: (id: HelpSectionId) => void;
  onSearchUsed: (query: string) => void;
  onStartTour: () => void;
};

export function HelpCenterPage({
  onArticleViewed,
  onSearchUsed,
  onStartTour,
  selectedArticleId,
}: HelpCenterPageProps) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(selectedArticleId);
  const filtered = useMemo(() => searchHelp(helpArticles, query), [query]);
  const article = getHelpArticle(selected);

  useEffect(() => setSelected(selectedArticleId), [selectedArticleId]);

  function openArticle(id: HelpSectionId) {
    setSelected(id);
    saveRecentHelpGuide(id);
    onArticleViewed(id);
  }

  function changeQuery(nextQuery: string) {
    setQuery(nextQuery);
    if (nextQuery.trim()) {
      onSearchUsed(nextQuery);
    }
  }

  return (
    <HelpCenter
      articles={filtered}
      faqs={helpFaqs}
      query={query}
      quickStartSteps={quickStartSteps}
      selected={article}
      onOpenArticle={openArticle}
      onQueryChange={changeQuery}
      onStartTour={onStartTour}
    />
  );
}
