export const defaultIgnoredScanFolders = [
  "node_modules",
  "vendor",
  ".git",
  "dist",
  "build",
  ".skp",
];

export function shouldWarnForFileLimit(fileCount: number, maxFilesToScan: number) {
  return fileCount >= maxFilesToScan;
}
