# SKP Release Candidate 1

Version: 0.9.0-rc.1  
Release date: 2026-07-10  
Channel: Release Candidate

## Overview

SKP is a Windows-only, offline-first, single-user desktop coding agent. VS Code remains the primary editor and terminal. This RC is intended for validation before wider distribution.

## Major Features

- Tauri Windows desktop app with React, TypeScript, and Tailwind CSS UI.
- Local/cloud OpenAI-compatible model provider support.
- Project bootstrap workflows using official framework initializers.
- Controlled Command Runner with policy checks and visible status.
- Project environment analyzer and readiness checks.
- Project memory, task board, agents, planning, debugging, documentation, Git, preview, plugins, voice, and help center foundations.
- Security Center, protected-file handling, backup/snapshot support, and code review workflows.
- Release Candidate About page, diagnostics export, app data folder action, and RC banner.

## System Requirements

- Windows 10 or Windows 11, x64.
- Microsoft Edge WebView2 Runtime.
- 8 GB RAM recommended.
- 1 GB free disk space for SKP; additional space for projects and toolchains.
- VS Code recommended.
- Git recommended.
- Node.js/npm required for Node/React projects.
- PHP/Composer required for Laravel projects.
- Flutter SDK required for Flutter projects.
- Docker optional.
- LM Studio or Ollama optional for local AI.

## Installation

Use the NSIS installer. MSI is deferred for RC builds because Windows Installer version rules do not accept the `0.9.0-rc.1` prerelease identifier. The RC installer is unsigned unless a signing certificate is configured by the distributor.

Expected unsigned RC warning:
- Windows SmartScreen may warn about unknown publisher or low reputation.
- Verify the SHA-256 checksum before running the installer.
- Do not disable Windows Security globally.
- Only install SKP from a trusted release location.

## First Run

On first launch SKP should:
- Create app data folders.
- Open onboarding.
- Detect VS Code, model providers, toolchains, and optional Docker.
- Create default local settings.

## Known Limitations

- RC builds may be unsigned.
- Clean-machine installer validation must be performed manually.
- SQLite app database is planned; current app state is JSON/local storage based.
- Plugin code execution remains disabled.
- Destructive Git flows remain blocked.

## Feedback

Use About > Export Diagnostics and include the generated redacted diagnostics JSON when reporting issues.
