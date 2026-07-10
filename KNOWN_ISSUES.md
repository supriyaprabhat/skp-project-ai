# SKP 0.9.0-rc.1 Known Issues

- Installer signing is not configured by default.
- Clean-machine installation must be performed manually outside this development sandbox.
- Git may report dubious ownership when run under a different Windows user.
- Plugin execution is intentionally disabled.
- Some release resource validation uses fallback defaults if bundled resources are missing.
- App-level SQLite storage is planned but not yet active.
- npm reports a no-fix Vite/esbuild development-server advisory. This is tracked as a development-tool issue; production dependency audit omitting dev dependencies is clean.
