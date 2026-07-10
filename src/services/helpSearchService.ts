import type { HelpArticleData } from "../types/helpTypes";

export function searchHelp(articles: HelpArticleData[], query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return articles;
  }
  return articles.filter((article) =>
    [
      article.title,
      article.whatIsThis,
      article.whatDoesItDo,
      article.whenShouldIUseIt,
      ...article.keywords,
      ...article.commonWorkflow,
      ...article.tips,
    ].some((value) => value.toLowerCase().includes(normalized)),
  );
}
