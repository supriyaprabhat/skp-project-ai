import { invoke } from "@tauri-apps/api/core";
import type { GitDiffResult, GitStatus } from "../types/gitTypes";

export function getGitStatus(projectPath: string) {
  return invoke<GitStatus>("get_git_status", {
    input: { projectPath },
  });
}

export function getGitDiff(projectPath: string, path: string) {
  return invoke<GitDiffResult>("get_git_diff", {
    input: { projectPath, path },
  });
}

export function initializeGitRepo(projectPath: string) {
  return invoke<GitStatus>("initialize_git_repo", {
    input: { projectPath },
  });
}

export function createGitBranch(projectPath: string, branchName: string) {
  return invoke<GitStatus>("create_git_branch", {
    input: { projectPath, branchName },
  });
}

export function checkoutGitBranch(projectPath: string, branchName: string) {
  return invoke<GitStatus>("checkout_git_branch", {
    input: { projectPath, branchName },
  });
}

export function commitGitChanges(projectPath: string, message: string) {
  return invoke<GitStatus>("commit_git_changes", {
    input: { projectPath, message },
  });
}

export function restoreGitFile(projectPath: string, path: string) {
  return invoke<GitStatus>("restore_git_file", {
    input: { projectPath, path },
  });
}
