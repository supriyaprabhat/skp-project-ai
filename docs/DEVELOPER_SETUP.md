# Developer Setup

## Requirements

- Windows 10 or newer
- Node.js 20 LTS or newer
- npm
- Rust stable toolchain
- Tauri prerequisites for Windows
- Visual Studio Build Tools with the Desktop development workload
- WebView2 Runtime

Optional tools:

- VS Code with the `code` CLI enabled
- Docker Desktop
- Ollama or LM Studio for local models

## Install

```powershell
npm install
```

## Run In Development

```powershell
npm run tauri -- dev
```

The frontend can also be tested separately:

```powershell
npm run dev
```

## Build

```powershell
npm run build
npm run tauri -- build
```

## Verification Checklist

Run these before shipping:

```powershell
npm run build
npm audit --audit-level=moderate --package-lock-only
npm run tauri -- build
```

Current known Rust warnings are dead-code warnings from earlier foundation modules. They do not block the release build.

## Sign Windows Release

After the Tauri release build, sign the generated Windows artifacts:

```powershell
npm run sign:windows
```

See [Windows Code Signing](SIGNING_WINDOWS.md) for certificate and PFX options.

## Project Layout

- `src/` React and TypeScript frontend
- `src/components/` reusable UI and feature pages
- `src/lib/` frontend types and Tauri command wrappers
- `src-tauri/src/` Rust command handlers and local services
- `src-tauri/icons/` Windows app icon
- `docs/` project documentation

## Clean Install Test

1. Clone or copy the repository to a clean folder.
2. Run `npm install`.
3. Run `npm run build`.
4. Run `npm run tauri -- build`.
5. Launch `src-tauri/target/release/skp.exe`.
6. Complete first-run onboarding.
7. Add a model provider or open Settings to verify setup guidance.
8. Create or open a project folder.
9. Confirm `.skp/` is created and `.skp/` is added to `.gitignore`.
