# SKP Security Policy

SKP Release Candidate builds keep command execution, file access, model context,
plugins, and project paths behind explicit safety checks.

- Project files must stay within the selected workspace.
- Commands must use structured executable and argument lists.
- Secrets must be redacted from diagnostics and model context.
- Plugins are managed but not executed in this release candidate.
- Destructive Git actions remain blocked until a dedicated destructive-action flow exists.
