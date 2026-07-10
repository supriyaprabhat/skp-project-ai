import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { basename, join } from "node:path";
import { artifactsDir, ensureArtifactsDir, findFiles, root, run, version, writeBuildInfo, writeChecksums } from "./common.mjs";

run("npm", ["run", "release:check"]);
run("npm", ["run", "tauri", "--", "build"]);

ensureArtifactsDir();
const bundleRoot = join(root, "src-tauri", "target", "release", "bundle");
const artifacts = findFiles(bundleRoot, (path) => /\.(exe|msi)$/i.test(path));
for (const artifact of artifacts) {
  const lower = basename(artifact).toLowerCase();
  const name = lower.endsWith(".msi")
    ? `SKP-${version}.msi`
    : `SKP-Setup-${version}.exe`;
  copyFileSync(artifact, join(artifactsDir, name));
}
for (const doc of [
  "RELEASE_NOTES_RC1.md",
  "INSTALLATION_GUIDE.md",
  "KNOWN_ISSUES.md",
  "THIRD_PARTY_LICENSES.md",
  "PACKAGING_REPORT.md",
  "INSTALLER_TEST_REPORT.md",
  "UPGRADE_TEST_REPORT.md",
  "RELEASE_SECURITY_REPORT.md",
  "RELEASE_CANDIDATE_CHECKLIST.md",
]) {
  const source = join(root, doc);
  if (existsSync(source)) {
    copyFileSync(source, join(artifactsDir, doc));
  }
}
mkdirSync(artifactsDir, { recursive: true });
writeBuildInfo({ profile: "release-candidate", installerArtifacts: artifacts.length });
writeChecksums(findFiles(artifactsDir, (path) => /\.(exe|msi|json|md)$/i.test(path)));
