import type { GitFileChange } from "../types/gitTypes";

export function summarizeGitChange(change: GitFileChange) {
  const labels = [];
  if (change.staged) {
    labels.push(`staged ${change.indexStatus}`);
  }
  if (change.unstaged) {
    labels.push(`unstaged ${change.worktreeStatus}`);
  }
  return labels.length > 0 ? labels.join(", ") : "clean";
}

export function gitRepoLabel(isRepo: boolean) {
  return isRepo ? "Git repository" : "Not initialized";
}
