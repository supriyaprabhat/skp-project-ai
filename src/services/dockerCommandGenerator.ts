import type { DockerProfile } from "../types/dockerTypes";

export function dockerRunCommand(profile: DockerProfile) {
  const args = [
    "docker run --rm -it",
    `--name ${quote(profile.containerName)}`,
    ...profile.ports.map((port) => `-p ${quote(port)}`),
    ...profile.volumes.map((volume) => `-v ${quote(volume)}`),
    ...profile.environmentVariables.map((env) => `-e ${quote(env)}`),
    `-w ${quote(profile.workingDirectory)}`,
    quote(profile.image),
    profile.startCommand,
  ];
  return args.filter(Boolean).join(" ");
}

export function dockerComposeSuggestion(profile: DockerProfile) {
  return [
    "services:",
    `  ${composeServiceName(profile)}:`,
    `    image: ${profile.image}`,
    `    container_name: ${profile.containerName}`,
    `    working_dir: ${profile.workingDirectory}`,
    profile.startCommand ? `    command: ${profile.startCommand}` : "",
    profile.ports.length ? "    ports:" : "",
    ...profile.ports.map((port) => `      - "${port}"`),
    profile.volumes.length ? "    volumes:" : "",
    ...profile.volumes.map((volume) => `      - "${volume}"`),
    profile.environmentVariables.length ? "    environment:" : "",
    ...profile.environmentVariables.map((env) => `      - ${env}`),
  ]
    .filter(Boolean)
    .join("\n");
}

function composeServiceName(profile: DockerProfile) {
  return profile.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "app";
}

function quote(value: string) {
  return `"${value.replace(/"/g, '\\"')}"`;
}
