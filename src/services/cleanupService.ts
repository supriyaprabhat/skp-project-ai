import { cleanupOldBackups } from "./performanceService";

export function cleanupExpiredBackups(projectPath: string, retentionDays: number) {
  return cleanupOldBackups(projectPath, retentionDays);
}
