export type PreviewStatus = "not_configured" | "saved" | "running" | "not_running";

export type PreviewSettings = {
  previewUrl: string | null;
  detectedUrl: string | null;
  status: PreviewStatus;
  detectedDevCommand: string | null;
  updatedAt: string;
};

export type PreviewDetectionResult = {
  detectedUrls: string[];
  status: PreviewStatus;
};

export const emptyPreviewSettings: PreviewSettings = {
  previewUrl: null,
  detectedUrl: null,
  status: "not_configured",
  detectedDevCommand: null,
  updatedAt: "0",
};
