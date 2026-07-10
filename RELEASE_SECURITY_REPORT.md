# SKP Release Security Report

Status: Ready with Known Issues

## Checks

- Command policy blocks destructive Git and unsafe command patterns.
- Protected files are blocked from generic agent/file operations.
- Diagnostics export excludes API keys, environment values, private keys, and source code.
- Plugin execution remains disabled.
- Tauri capabilities remain at `core:default`; further least-privilege splitting is recommended.

## High/Critical Issues

No unresolved High or Critical application issues are known in this packaging pass.

## Known Security Warnings

- RC may be unsigned and may trigger SmartScreen.
- Full signing workflow is documented but not active.
- Complete clean-machine packaged security audit remains manual.
- `npm audit` reports a High advisory in the Vite/esbuild development-server toolchain with no fix available. Production dependency audit with `--omit=dev` reports zero vulnerabilities, and RC packaging must not ship or depend on the development server.
