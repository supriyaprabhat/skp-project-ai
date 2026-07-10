export type OnboardingState = {
  completed: boolean;
  completedAt: string | null;
};

export const emptyOnboardingState: OnboardingState = {
  completed: false,
  completedAt: null,
};
