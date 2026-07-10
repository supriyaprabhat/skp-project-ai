import type { UpdateMetadata } from "../types/updateTypes";

export function summarizeUpdate(metadata: UpdateMetadata, currentVersion: string) {
  const changes = metadata.changelog.map((item) => `- ${item}`).join("\n");
  return [
    `SKP ${metadata.latestVersion} is available for the ${metadata.channel} channel.`,
    `Current version: ${currentVersion}. Release date: ${metadata.releaseDate}.`,
    "",
    "What changed:",
    changes,
    "",
    "Before updating, back up important projects and keep the `.skp/` metadata folder intact.",
    "This update flow is manual: SKP will open the release page, and you decide whether to download/install.",
  ].join("\n");
}

export function noUpdateSummary(currentVersion: string) {
  return `SKP is current at version ${currentVersion}. No manual update is needed.`;
}
