# SKP Code Signing Preparation

Code signing is not required for RC testing, but production builds should sign both executable and installer artifacts.

## Future Requirements

- Windows code signing certificate.
- Secure certificate storage outside the repository.
- CI secret handling for certificate password.
- Timestamp server.
- Verification step after signing.

## Example Verification

```powershell
Get-AuthenticodeSignature .\SKP-Setup-0.9.0-rc.1.exe
```

Never store certificates, private keys, or passwords in this repository.
