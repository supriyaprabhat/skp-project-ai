export type AppLogEntry = {
  id: string;
  timestamp: string;
  type: string;
  message: string;
  level: "info" | "success" | "warning" | "error";
};
