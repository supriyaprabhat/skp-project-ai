import { invoke } from "@tauri-apps/api/core";

export function recordTimeline(
  projectPath: string,
  eventType: string,
  summary: string,
) {
  return invoke<void>("record_timeline", {
    input: {
      projectPath,
      eventType,
      summary,
    },
  });
}

export type TimelinePage = {
  events: unknown[];
  total: number;
  page: number;
  pageSize: number;
};

export type TimelineArchiveResult = {
  archivedCount: number;
  archivePath: string | null;
};

export function getTimelinePage(projectPath: string, page: number, pageSize: number) {
  return invoke<TimelinePage>("get_timeline_page", {
    input: { projectPath, page, pageSize },
  });
}

export function archiveTimelineEvents(projectPath: string, keepLatest: number) {
  return invoke<TimelineArchiveResult>("archive_timeline_events", {
    input: { projectPath, keepLatest },
  });
}
