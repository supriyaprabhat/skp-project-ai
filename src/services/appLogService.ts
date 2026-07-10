import type { AppLogEntry } from "../types/appLogTypes";

const storageKey = "skp.app-logs.v1";

export function loadAppLogs() {
  if (typeof window === "undefined") {
    return [] as AppLogEntry[];
  }
  try {
    const saved = window.localStorage.getItem(storageKey);
    return saved ? (JSON.parse(saved) as AppLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function createAppLog(
  type: string,
  message: string,
  level: AppLogEntry["level"] = "info",
) {
  const entry: AppLogEntry = {
    id: `log-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    timestamp: String(Math.floor(Date.now() / 1000)),
    type,
    message,
    level,
  };
  const logs = [entry, ...loadAppLogs()].slice(0, 500);
  window.localStorage.setItem(storageKey, JSON.stringify(logs));
  return entry;
}

export function clearAppLogs() {
  window.localStorage.removeItem(storageKey);
  return [];
}
