export type UpdateChannel = "stable" | "beta";

export type UpdateSettings = {
  checkOnStartup: boolean;
  channel: UpdateChannel;
  showReleaseNotes: boolean;
  metadataUrl: string;
  githubReleasesUrl: string;
  manualMetadataJson: string;
};

export type UpdateMetadata = {
  latestVersion: string;
  channel: UpdateChannel;
  releaseDate: string;
  downloadUrl: string;
  changelog: string[];
};

export type UpdateState = {
  currentVersion: string;
  latestAvailableVersion: string | null;
  updateAvailable: boolean;
  lastCheckedAt: string | null;
  channel: UpdateChannel;
  status: "not_checked" | "checking" | "available" | "current" | "failed" | "skipped";
  error: string | null;
  metadata: UpdateMetadata | null;
  skippedVersions: string[];
};

export const currentAppVersion = "0.1.0";

export const emptyUpdateSettings: UpdateSettings = {
  checkOnStartup: false,
  channel: "stable",
  showReleaseNotes: true,
  metadataUrl: "",
  githubReleasesUrl: "https://github.com/example/skp/releases",
  manualMetadataJson: JSON.stringify(
    {
      latestVersion: "0.1.1",
      channel: "stable",
      releaseDate: "2026-07-09",
      downloadUrl: "https://github.com/example/skp/releases",
      changelog: [
        "Fixed model detection",
        "Improved task board",
        "Added documentation manager",
      ],
    },
    null,
    2,
  ),
};

export const emptyUpdateState: UpdateState = {
  currentVersion: currentAppVersion,
  latestAvailableVersion: null,
  updateAvailable: false,
  lastCheckedAt: null,
  channel: "stable",
  status: "not_checked",
  error: null,
  metadata: null,
  skippedVersions: [],
};
