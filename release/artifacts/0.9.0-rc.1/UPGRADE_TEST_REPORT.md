# SKP Upgrade Test Report

Status: Pending RC2 Build

## Planned Upgrade Path

- From: 0.9.0-rc.1
- To: 0.9.0-rc.2

## Validation Items

- Settings preserved.
- Recent projects preserved.
- API keys remain protected.
- Custom agents remain available.
- Imported templates remain available.
- Plugin metadata remains available.
- Project `.skp` folders are not deleted.
- Help Center updates correctly.

## Rollback

1. Export diagnostics.
2. Back up app data.
3. Uninstall the newer RC.
4. Reinstall the previous RC.
5. Restore settings only if required.
