import { readFileSync } from "node:fs";
import { join } from "node:path";
import { assertFileExists, root, version, versionPath } from "./common.mjs";

const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const tauriConfig = JSON.parse(readFileSync(join(root, "src-tauri", "tauri.conf.json"), "utf8"));
const cargoToml = readFileSync(join(root, "src-tauri", "Cargo.toml"), "utf8");
const versionMetadata = JSON.parse(readFileSync(versionPath, "utf8"));

if (packageJson.version !== version) {
  throw new Error(`package.json version mismatch: ${packageJson.version} !== ${version}`);
}
if (tauriConfig.version !== version) {
  throw new Error(`tauri.conf.json version mismatch: ${tauriConfig.version} !== ${version}`);
}
if (!cargoToml.includes(`version = "${version}"`)) {
  throw new Error(`Cargo.toml version mismatch: expected ${version}`);
}
if (versionMetadata.productName !== tauriConfig.productName) {
  throw new Error("Product name mismatch between release metadata and Tauri config.");
}

for (const [path, label] of [
  [join(root, "resources", "help", "getting-started.md"), "Help resources"],
  [join(root, "resources", "agents", "builtin-agents.json"), "Built-in agents"],
  [join(root, "resources", "templates", "builtin-templates.json"), "Built-in templates"],
  [join(root, "resources", "policies", "command-allowlist.json"), "Command allowlist"],
  [join(root, "RELEASE_NOTES_RC1.md"), "Release notes"],
  [join(root, "INSTALLATION_GUIDE.md"), "Installation guide"],
  [join(root, "KNOWN_ISSUES.md"), "Known issues"],
  [join(root, "THIRD_PARTY_LICENSES.md"), "Third-party licenses"],
]) {
  assertFileExists(path, label);
}

console.log(`Release verification passed for ${version}.`);
