export type PerformanceMetrics = {
  projectFileCount: number;
  snapshotStorageBytes: number;
  backupStorageBytes: number;
  timelineEventCount: number;
  memoryUsageBytes: number | null;
};

export type CleanupResult = {
  removedBackups: number;
  freedBytes: number;
};

export const emptyPerformanceMetrics: PerformanceMetrics = {
  projectFileCount: 0,
  snapshotStorageBytes: 0,
  backupStorageBytes: 0,
  timelineEventCount: 0,
  memoryUsageBytes: null,
};
