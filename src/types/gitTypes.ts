export type GitFileChange = {
  path: string;
  indexStatus: string;
  worktreeStatus: string;
  staged: boolean;
  unstaged: boolean;
};

export type GitStatus = {
  isRepo: boolean;
  currentBranch: string | null;
  changedFiles: GitFileChange[];
  lastCommit: string | null;
};

export type GitDiffResult = {
  path: string;
  diff: string;
};

export const emptyGitStatus: GitStatus = {
  isRepo: false,
  currentBranch: null,
  changedFiles: [],
  lastCommit: null,
};
