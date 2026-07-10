# Troubleshooting

## App Does Not Start

- Confirm WebView2 Runtime is installed.
- Run the app from a path without unusual permissions.
- Rebuild with `npm run tauri -- build`.

## `npm install` Fails

- Confirm Node.js 20 LTS or newer is installed.
- Delete `node_modules` and run `npm install` again.
- Check corporate proxy or antivirus restrictions.

## Tauri Build Fails

- Confirm Rust stable is installed.
- Install Visual Studio Build Tools with Desktop development support.
- Run `rustup update`.
- Run `npm run build` first to isolate frontend TypeScript errors.

## VS Code Button Does Not Work

- Install VS Code.
- Open VS Code Command Palette.
- Run `Shell Command: Install 'code' command in PATH` if available.
- Restart SKP.

## Model Provider Test Fails

- For Ollama, confirm Ollama is running and the base URL is `http://localhost:11434`.
- For LM Studio, start the local server and copy the shown base URL.
- For cloud APIs, confirm the API key and base URL.
- Confirm the default model name exists.

## Docker Sandbox Is Unavailable

- Install Docker Desktop.
- Start Docker Desktop before opening SKP.
- Keep runtime mode as Real System if Docker is not needed.

## Settings Import Did Not Restore API Keys

This is expected. Settings exports intentionally exclude API keys. Re-enter API keys in Settings after import.

## Where Are Logs?

Open Settings > Release Support and review App logs. The log file path is shown above the log viewer.
