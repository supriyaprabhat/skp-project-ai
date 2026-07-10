import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

export const root = resolve(import.meta.dirname, "..", "..");
export const releaseDir = join(root, "release");
export const versionPath = join(releaseDir, "version.json");
export const version = JSON.parse(readFileSync(versionPath, "utf8")).version;
export const artifactsDir = join(releaseDir, "artifacts", version);

export function run(command, args, options = {}) {
  const resolved = resolveCommand(command);
  const result = spawnSync(resolved.executable, [...resolved.prefixArgs, ...args], {
    cwd: options.cwd ?? root,
    env: { ...process.env, ...(options.env ?? {}) },
    stdio: "inherit",
    shell: false,
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`${resolved.executable} ${[...resolved.prefixArgs, ...args].join(" ")} failed with exit code ${result.status}`);
  }
}

function resolveCommand(command) {
  if (process.platform !== "win32") {
    return { executable: command, prefixArgs: [] };
  }
  if (command === "npm" || command === "npx") {
    const node = resolveExecutable("node");
    const wrapper = resolveExecutable(command);
    const binDir = wrapper ? resolve(wrapper, "..") : "";
    const cli = join(binDir, "node_modules", "npm", "bin", command === "npm" ? "npm-cli.js" : "npx-cli.js");
    if (node && existsSync(cli)) {
      return { executable: node, prefixArgs: [cli] };
    }
  }
  return { executable: resolveExecutable(command) ?? command, prefixArgs: [] };
}

function resolveExecutable(command) {
  const names = executableNames(command);
  const pathDirs = (process.env.PATH ?? "").split(";");
  for (const dir of pathDirs) {
    for (const name of names) {
      const candidate = join(dir, name);
      if (existsSync(candidate)) {
        return candidate;
      }
    }
  }
  return command;
}

function executableNames(command) {
  if (command === "npm" || command === "npx") {
    return [`${command}.cmd`, `${command}.exe`, command];
  }
  if (command === "cargo") {
    return ["cargo.exe", "cargo.cmd", "cargo"];
  }
  if (command === "node") {
    return ["node.exe", "node"];
  }
  return [`${command}.exe`, `${command}.cmd`, command];
}

export function ensureArtifactsDir() {
  mkdirSync(artifactsDir, { recursive: true });
}

export function removeGeneratedReleaseArtifacts() {
  const generated = join(releaseDir, "artifacts");
  if (existsSync(generated)) {
    const resolved = resolve(generated);
    if (!resolved.startsWith(resolve(releaseDir))) {
      throw new Error("Refusing to clean outside release directory.");
    }
    rmSync(resolved, { recursive: true, force: true });
  }
}

export function findFiles(start, predicate) {
  const files = [];
  if (!existsSync(start)) {
    return files;
  }
  for (const entry of readdirSync(start, { withFileTypes: true })) {
    const path = join(start, entry.name);
    if (entry.isDirectory()) {
      files.push(...findFiles(path, predicate));
    } else if (predicate(path)) {
      files.push(path);
    }
  }
  return files;
}

export function writeChecksums(files) {
  ensureArtifactsDir();
  const lines = files.map((file) => {
    const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
    return `${hash}  ${relative(artifactsDir, file).replaceAll("\\", "/")}`;
  });
  writeFileSync(join(artifactsDir, "CHECKSUMS.txt"), `${lines.join("\n")}\n`);
}

export function writeBuildInfo(extra = {}) {
  ensureArtifactsDir();
  const payload = {
    version,
    generatedAt: new Date().toISOString(),
    platform: process.platform,
    architecture: process.arch,
    ...extra,
  };
  writeFileSync(join(artifactsDir, "BUILD_INFO.json"), `${JSON.stringify(payload, null, 2)}\n`);
}

export function assertFileExists(path, label) {
  if (!existsSync(path) || !statSync(path).isFile()) {
    throw new Error(`${label} missing: ${path}`);
  }
}
