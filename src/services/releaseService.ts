import { invoke } from "@tauri-apps/api/core";
import type { AppDataStatus, DiagnosticsExport, ReleaseInfo } from "../types/releaseTypes";

export function getReleaseInfo() {
  return invoke<ReleaseInfo>("get_release_info");
}

export function getAppDataStatus() {
  return invoke<AppDataStatus>("get_app_data_status");
}

export function openAppDataFolder() {
  return invoke<void>("open_skp_app_data_folder");
}

export function exportDiagnostics() {
  return invoke<DiagnosticsExport>("export_skp_diagnostics");
}
