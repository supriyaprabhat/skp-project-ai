export type DockerStatus = {
  dockerInstalled: boolean;
  dockerRunning: boolean;
  composeAvailable: boolean;
  dockerVersion: string | null;
  composeVersion: string | null;
  setupInstructions: string[];
};

export type DockerProfile = {
  id: string;
  name: string;
  projectType: string;
  image: string;
  containerName: string;
  workingDirectory: string;
  ports: string[];
  volumes: string[];
  environmentVariables: string[];
  startCommand: string;
  createdAt: string;
  updatedAt: string;
};

export type DockerState = {
  status: DockerStatus;
  profiles: DockerProfile[];
  activeProfileId: string | null;
};

export const emptyDockerState: DockerState = {
  status: {
    dockerInstalled: false,
    dockerRunning: false,
    composeAvailable: false,
    dockerVersion: null,
    composeVersion: null,
    setupInstructions: [
      "Install Docker Desktop for Windows.",
      "Start Docker Desktop before using sandbox commands.",
      "Run generated Docker commands from the VS Code terminal.",
    ],
  },
  profiles: [],
  activeProfileId: null,
};
