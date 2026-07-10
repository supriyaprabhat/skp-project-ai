const storageKey = "skp.memory-preferences.v1";

export type MemoryPreferences = {
  useProjectMemoryInChat: boolean;
};

export const defaultMemoryPreferences: MemoryPreferences = {
  useProjectMemoryInChat: false,
};

export function loadMemoryPreferences(): MemoryPreferences {
  if (typeof window === "undefined") {
    return defaultMemoryPreferences;
  }

  const saved = window.localStorage.getItem(storageKey);

  if (!saved) {
    return defaultMemoryPreferences;
  }

  try {
    return { ...defaultMemoryPreferences, ...JSON.parse(saved) };
  } catch {
    return defaultMemoryPreferences;
  }
}

export function saveMemoryPreferences(preferences: MemoryPreferences) {
  window.localStorage.setItem(storageKey, JSON.stringify(preferences));
}
