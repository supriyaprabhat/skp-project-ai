import { invoke } from "@tauri-apps/api/core";
import type { DockerProfile, DockerState } from "../types/dockerTypes";

export function getDockerState(projectPath: string) {
  return invoke<DockerState>("get_docker_state", {
    input: { projectPath },
  });
}

export function saveDockerProfile(projectPath: string, profile: DockerProfile) {
  return invoke<DockerState>("save_project_docker_profile", {
    input: { projectPath, profile },
  });
}

export function deleteDockerProfile(projectPath: string, profileId: string) {
  return invoke<DockerState>("delete_project_docker_profile", {
    input: { projectPath, profileId },
  });
}

export function setActiveDockerProfile(
  projectPath: string,
  activeProfileId: string | null,
) {
  return invoke<DockerState>("set_project_active_docker_profile", {
    input: { projectPath, activeProfileId },
  });
}

export function recordDockerEvent(
  projectPath: string,
  profileId: string,
  eventType: string,
) {
  return invoke<void>("record_project_docker_event", {
    input: { projectPath, profileId },
    eventType,
  });
}
