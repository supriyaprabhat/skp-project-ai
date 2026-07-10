import type { EnvironmentReport } from "../environment/environmentTypes";
import type { DockerProfile } from "../types/dockerTypes";

export function defaultDockerProfiles(report: EnvironmentReport | null): DockerProfile[] {
  const projectName = safeName(report?.projectName ?? "skp-project");
  return [
    createProfile("node", "Node.js", "Node.js", "node:20-alpine", projectName, ["3000:3000"], "npm start"),
    createProfile("react-vite", "React/Vite", "React/Vite", "node:20-alpine", projectName, ["5173:5173"], "npm run dev -- --host 0.0.0.0"),
    createProfile("laravel", "Laravel/PHP", "Laravel", "php:8.4-cli", projectName, ["8000:8000"], "php artisan serve --host 0.0.0.0 --port 8000"),
    createProfile("flutter", "Flutter placeholder", "Flutter", "ghcr.io/cirruslabs/flutter:stable", projectName, [], "flutter run"),
  ];
}

export function createProfile(
  idSuffix: string,
  name: string,
  projectType: string,
  image: string,
  projectName: string,
  ports: string[],
  startCommand: string,
): DockerProfile {
  return {
    id: `profile-${idSuffix}-${Date.now()}`,
    name,
    projectType,
    image,
    containerName: `${projectName}-${idSuffix}`.toLowerCase(),
    workingDirectory: "/workspace",
    ports,
    volumes: [".:/workspace"],
    environmentVariables: [],
    startCommand,
    createdAt: "0",
    updatedAt: "0",
  };
}

function safeName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") || "skp-project";
}
