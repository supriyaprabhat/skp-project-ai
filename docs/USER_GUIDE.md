# User Guide

## First Run

When SKP opens for the first time, the onboarding screen asks you to:

1. Choose a model provider if one is configured.
2. Choose the default access mode.
3. Choose the runtime mode.
4. Open an existing folder or create a new project folder.

You can change these choices later from Settings or the top bar.

## Projects

Use Dashboard to create or open a local project folder. SKP creates a `.skp/` workspace folder containing chats, plans, logs, memory, snapshots, backups, agents, reports, tasks, timeline, settings, and summary files.

## Model Providers

Open Settings to add providers:

- Ollama
- LM Studio
- OpenAI-compatible cloud API
- Custom endpoint

API keys are encrypted locally where possible. Exported settings do not include API keys.

## Chat

Open Chat after selecting a project and model provider. Chats are project-based and stored in `.skp/chats/`. You can attach project context, use project memory, and send selected file context from the File Explorer.

## Memory

Open Memory to edit project memory files such as goals, architecture, commands, decisions, known issues, and user preferences.

## Task Board

Use Task Board to create, edit, delete, and move tasks across Todo, In Progress, Done, Blocked, and Failed.

## Files And VS Code

The File Explorer is read-oriented. Use right-click actions to open files in VS Code, reveal files in Explorer, or copy paths. SKP does not edit source files through the explorer.

## Backups And Snapshots

File operations create backups and snapshots before changes. Use Snapshots to review history and restore files.

## Settings Export/Import

Settings can be exported and imported from Settings > Release Support. API keys are intentionally excluded and must be re-entered after import.

## Plugins

Plugins can be installed from local ZIP or folder packages. Keep plugins disabled until you trust the author and understand the requested permissions.
