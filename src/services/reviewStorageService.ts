import { invoke } from "@tauri-apps/api/core";
import type { CodeReviewDraft, CodeReviewState } from "../types/codeReviewTypes";

export function getCodeReviewState(projectPath: string) {
  return invoke<CodeReviewState>("get_code_review_state", {
    input: { projectPath },
  });
}

export function createCodeReview(projectPath: string, draft: CodeReviewDraft) {
  return invoke<CodeReviewState>("create_project_code_review", {
    input: { projectPath, ...draft },
  });
}

export function openCodeReview(projectPath: string, reviewId: string) {
  return invoke<CodeReviewState>("open_project_code_review", {
    input: { projectPath, reviewId },
  });
}

export function acceptCodeReview(projectPath: string, reviewId: string) {
  return invoke<CodeReviewState>("accept_project_code_review", {
    input: { projectPath, reviewId },
  });
}

export function rejectCodeReview(projectPath: string, reviewId: string) {
  return invoke<CodeReviewState>("reject_project_code_review", {
    input: { projectPath, reviewId },
  });
}

export function restoreCodeReview(projectPath: string, reviewId: string) {
  return invoke<CodeReviewState>("restore_project_code_review", {
    input: { projectPath, reviewId },
  });
}
