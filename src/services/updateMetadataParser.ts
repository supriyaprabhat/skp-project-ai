import type { UpdateChannel, UpdateMetadata } from "../types/updateTypes";

export function parseUpdateMetadata(raw: string, expectedChannel: UpdateChannel) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Update metadata is not valid JSON.");
  }

  if (!isRecord(parsed)) {
    throw new Error("Update metadata must be a JSON object.");
  }
  const source = parsed;

  const channel = source.channel === "beta" ? "beta" : "stable";
  if (channel !== expectedChannel) {
    throw new Error(`Metadata channel is ${channel}, but ${expectedChannel} is selected.`);
  }

  const latestVersion = stringField(source, "latestVersion");
  const releaseDate = stringField(source, "releaseDate");
  const downloadUrl = stringField(source, "downloadUrl");
  const changelog = Array.isArray(source.changelog)
    ? source.changelog.map(String).filter(Boolean)
    : [];

  if (changelog.length === 0) {
    throw new Error("Update metadata must include at least one changelog item.");
  }

  return {
    latestVersion,
    channel,
    releaseDate,
    downloadUrl,
    changelog,
  } satisfies UpdateMetadata;
}

export function isNewerVersion(candidate: string, current: string) {
  const left = toParts(candidate);
  const right = toParts(current);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const a = left[index] ?? 0;
    const b = right[index] ?? 0;
    if (a > b) {
      return true;
    }
    if (a < b) {
      return false;
    }
  }
  return false;
}

function stringField(source: Record<string, unknown>, key: string) {
  const value = source[key];
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Update metadata field ${key} is required.`);
  }
  return value.trim();
}

function toParts(version: string) {
  return version
    .replace(/^v/i, "")
    .split(".")
    .map((part) => Number.parseInt(part, 10))
    .map((part) => (Number.isFinite(part) ? part : 0));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
