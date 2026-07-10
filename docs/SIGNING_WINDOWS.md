# Windows Code Signing

This project includes a Windows signing script for SKP release artifacts.

## What You Need

To reduce Windows Smart App Control and SmartScreen friction for other users, use a code-signing certificate from a trusted Certificate Authority or a trusted signing service.

Good options:

- Microsoft Trusted Signing / Azure Artifact Signing
- DigiCert
- Sectigo
- GlobalSign
- Entrust

A self-signed certificate can help with local developer testing, but it will not make SKP trusted on other machines.

## Build First

```powershell
npm run tauri -- build
```

This produces:

```text
src-tauri/target/release/skp.exe
src-tauri/target/release/bundle/nsis/SKP_0.1.0_x64-setup.exe
src-tauri/target/release/bundle/msi/SKP_0.1.0_x64_en-US.msi
```

## Sign With An Installed Certificate

If your certificate is installed in the Windows certificate store:

```powershell
$env:SIGN_CERT_THUMBPRINT="YOUR_CERT_THUMBPRINT"
npm run sign:windows
```

If there is only one valid code-signing certificate available, you can let `signtool` auto-select it:

```powershell
npm run sign:windows
```

## Sign With A PFX File

```powershell
$env:SIGN_PFX_PATH="C:\secure\skp-code-signing.pfx"
$env:SIGN_PFX_PASSWORD="your-pfx-password"
npm run sign:windows
```

## Direct Script Usage

```powershell
powershell -ExecutionPolicy Bypass -File scripts/windows/sign-release.ps1
```

Optional parameters:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/windows/sign-release.ps1 `
  -CertificateThumbprint "YOUR_CERT_THUMBPRINT" `
  -TimestampUrl "http://timestamp.digicert.com"
```

## Verify Signature

The script verifies signatures automatically. You can also verify manually:

```powershell
signtool verify /pa /v src-tauri/target/release/bundle/nsis/SKP_0.1.0_x64-setup.exe
```

## SmartScreen Notes

Signing is required for trust, but it does not guarantee that Microsoft Defender SmartScreen will show no warning on the first public release. New apps and new certificates may need reputation to build. Keep signing future releases with the same certificate and distribute the signed installer consistently.
