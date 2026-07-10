const planningPatterns = [
  /\bplan this project\b/i,
  /\bcreate (a )?project plan\b/i,
  /\bbreak this into phases\b/i,
  /\bcreate tasks\b/i,
  /\bprepare (a )?development roadmap\b/i,
  /\bbuild this step by step\b/i,
  /\bdevelopment plan\b/i,
  /\broadmap\b/i,
  /\bphase(d|s)?\b/i,
];

export function isPlanningIntent(prompt: string) {
  const normalized = prompt.trim();
  return planningPatterns.some((pattern) => pattern.test(normalized));
}
