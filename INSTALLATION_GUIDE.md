# SKP Installation Guide

## Install

1. Download the RC installer and `CHECKSUMS.txt` from the same trusted release source.
2. Verify the installer SHA-256 checksum.
3. Run the NSIS installer.
4. Install for the current user when prompted.
5. Launch SKP from the installer, Start Menu, or Desktop shortcut if selected.

## Verify Checksum

PowerShell:

```powershell
Get-FileHash .\SKP-Setup-0.9.0-rc.1.exe -Algorithm SHA256
```

Compare the hash with `CHECKSUMS.txt`.

## Unsigned RC Warning

This RC may show SmartScreen warnings. Review Windows Security details and verify the checksum. Do not disable Windows Security globally.

## App Data

SKP stores app-level data in the Windows per-user application data folder. Project-specific state remains in each project `.skp/` folder.

Manual cleanup, if needed, should be done only after backing up data.

## External Tools

SKP does not bundle VS Code, Node, PHP, Composer, Flutter, Git, Docker, LM Studio, or Ollama.
