import type { WalkthroughState } from "../types/helpTypes";

const key = "skp.help.walkthrough.v1";

export const walkthroughSteps = [
  { target: "Dashboard", title: "Dashboard", text: "Start here for project status, environment, tasks, docs, updates, and plugins." },
  { target: "Projects", title: "Projects", text: "Open or create a local workspace. SKP stores metadata in `.skp/`." },
  { target: "Chat", title: "Chat", text: "Talk to agents after configuring a model provider." },
  { target: "Task Board", title: "Task Board", text: "Convert plans into tasks, track status, and run approved work." },
  { target: "Agents", title: "Agents", text: "Choose built-in or custom roles for planning, debugging, review, and more." },
  { target: "Settings", title: "Settings", text: "Configure providers, access mode, runtime mode, voice, updates, and onboarding." },
];

export function loadWalkthroughState(): WalkthroughState {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? '{"completed":false,"skipped":false}');
  } catch {
    return { completed: false, skipped: false };
  }
}

export function saveWalkthroughState(state: WalkthroughState) {
  window.localStorage.setItem(key, JSON.stringify(state));
  return state;
}
