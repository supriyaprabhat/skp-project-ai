import type { EnvironmentReport } from "../environment/environmentTypes";

const fallbackCommands = [
  "npm run dev",
  "npm start",
  "php artisan serve",
  "flutter run",
  "vite --host 127.0.0.1",
];

export function suggestedDevCommand(report: EnvironmentReport | null) {
  if (report?.devCommand) {
    return report.devCommand;
  }

  const projectType = `${report?.projectType ?? ""} ${report?.frameworks.join(" ") ?? ""}`.toLowerCase();
  if (projectType.includes("laravel")) {
    return "php artisan serve";
  }
  if (projectType.includes("flutter")) {
    return "flutter run";
  }
  if (projectType.includes("vite")) {
    return "npm run dev";
  }
  if (projectType.includes("node")) {
    return "npm start";
  }
  return fallbackCommands[0];
}

export function commonPreviewUrls() {
  return [
    "http://127.0.0.1:3000",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "http://localhost:5173",
    "http://127.0.0.1:8000",
    "http://localhost:8000",
    "http://127.0.0.1:8080",
    "http://localhost:8080",
  ];
}
