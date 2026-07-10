import type { OnboardingState } from "../types/onboardingTypes";
import { emptyOnboardingState } from "../types/onboardingTypes";

const storageKey = "skp.onboarding.v1";

export function loadOnboardingState(): OnboardingState {
  if (typeof window === "undefined") {
    return emptyOnboardingState;
  }

  try {
    const saved = window.localStorage.getItem(storageKey);
    return saved ? { ...emptyOnboardingState, ...JSON.parse(saved) } : emptyOnboardingState;
  } catch {
    return emptyOnboardingState;
  }
}

export function completeOnboarding() {
  const state = {
    completed: true,
    completedAt: timestamp(),
  };
  window.localStorage.setItem(storageKey, JSON.stringify(state));
  return state;
}

export function resetOnboarding() {
  window.localStorage.setItem(storageKey, JSON.stringify(emptyOnboardingState));
  return emptyOnboardingState;
}

function timestamp() {
  return String(Math.floor(Date.now() / 1000));
}
