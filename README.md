# SKP

SKP is a Windows-only desktop workspace assistant built with Tauri, React, TypeScript, Tailwind CSS, SQLite, and Rust services. It manages local project folders, model providers, chats, memory, tasks, templates, plugins, Git, terminal sessions, browser previews, backups, and snapshots.

This release focuses on the first usable desktop foundation. AI agent tool execution exists as a controlled framework, but paid marketplace features and advanced autonomous coding flows are intentionally deferred.

## Features

- Dark desktop shell with sidebar navigation and top-bar runtime controls.
- Workspace Manager for creating/opening project folders and initializing `.skp/`.
- SQLite-backed app settings, projects, model providers, chat metadata, and task metadata.
- File Explorer with VS Code integration, search, reveal, and copy path actions.
- Model Provider Manager for Ollama, LM Studio, OpenAI-compatible APIs, and custom endpoints.
- Project chats stored in `.skp/chats/` with streaming response support.
- Environment Analyzer that writes `.skp/reports/environment-report.md` and `.skp/project-summary.md`.
- Project Memory Manager stored in `.skp/memory/`.
- Task Board stored in `.skp/tasks.json` and synced to SQLite.
- Agent registry, custom agents, planning workflow, permission checks, file operation engine, backups, snapshots, terminal, Git panel, templates, browser preview, Docker runtime option, multi-model routing, voice controls, and plugin foundation.
- First-run onboarding, app logs, settings export/import, empty/loading states, and a global error boundary.

## Tech Stack

- Desktop: Tauri 2
- Frontend: React 18, TypeScript, Tailwind CSS
- Backend: Rust
- Local data: SQLite via `rusqlite`
- Secure API key storage: Windows DPAPI-backed encryption helper

## Quick Start

```powershell
npm install
npm run tauri -- dev
```

For a production build:

```powershell
npm run build
npm run tauri -- build
```

The Windows bundles are generated under:

```text
src-tauri/target/release/bundle/
```

## Documentation

- [Developer Setup](docs/DEVELOPER_SETUP.md)
- [User Guide](docs/USER_GUIDE.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
- [Windows Code Signing](docs/SIGNING_WINDOWS.md)

## Local Data

SKP stores application-level data in the platform app-data directory, including:

- `skp.sqlite3`
- app logs
- imported templates
- imported plugins

Project-level data is stored in the selected project under `.skp/`.

## Release Notes

This is the first usable foundation release. It is ready for local Windows testing and clean-install validation, but agent autonomy should still be treated as guarded and reviewed.
