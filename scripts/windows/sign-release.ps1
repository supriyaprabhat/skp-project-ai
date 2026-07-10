param(
    [string]$CertificateThumbprint = $env:SIGN_CERT_THUMBPRINT,
    [string]$PfxPath = $env:SIGN_PFX_PATH,
    [string]$PfxPassword = $env:SIGN_PFX_PASSWORD,
    [string]$TimestampUrl = "http://timestamp.digicert.com",
    [string]$Configuration = "release",
    [switch]$SkipVerify
)

$ErrorActionPreference = "Stop"

function Get-RepoRoot {
    $scriptRoot = Split-Path -Parent $PSCommandPath
    Resolve-Path (Join-Path $scriptRoot "..\..")
}

function Find-SignTool {
    $fromPath = Get-Command signtool.exe -ErrorAction SilentlyContinue
    if ($fromPath) {
        return $fromPath.Source
    }

    $kitRoots = @(
        "${env:ProgramFiles(x86)}\Windows Kits\10\bin",
        "${env:ProgramFiles}\Windows Kits\10\bin"
    )

    foreach ($root in $kitRoots) {
        if (-not (Test-Path $root)) {
            continue
        }

        $candidate = Get-ChildItem -Path $root -Recurse -Filter signtool.exe -ErrorAction SilentlyContinue |
            Where-Object { $_.FullName -match "\\x64\\signtool\.exe$" } |
            Sort-Object FullName -Descending |
            Select-Object -First 1

        if ($candidate) {
            return $candidate.FullName
        }
    }

    throw "signtool.exe was not found. Install Windows SDK or Visual Studio Build Tools with Windows SDK."
}

function Get-ReleaseFiles {
    param([string]$RepoRoot, [string]$Configuration)

    $releaseRoot = Join-Path $RepoRoot "src-tauri\target\$Configuration"
    $files = @(
        Join-Path $releaseRoot "skp.exe"
        Join-Path $releaseRoot "bundle\nsis\SKP_0.1.0_x64-setup.exe"
        Join-Path $releaseRoot "bundle\msi\SKP_0.1.0_x64_en-US.msi"
    )

    $existing = $files | Where-Object { Test-Path $_ }
    if ($existing.Count -eq 0) {
        throw "No release artifacts found. Run 'npm run tauri -- build' first."
    }

    $existing
}

function Invoke-SignTool {
    param(
        [string]$SignTool,
        [string[]]$Arguments
    )

    & $SignTool @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "signtool failed with exit code $LASTEXITCODE."
    }
}

$repoRoot = Get-RepoRoot
$signTool = Find-SignTool
$files = Get-ReleaseFiles -RepoRoot $repoRoot -Configuration $Configuration

Write-Host "Using signtool: $signTool"
Write-Host "Timestamp URL: $TimestampUrl"

foreach ($file in $files) {
    Write-Host "Signing $file"

    $arguments = @("sign", "/fd", "SHA256", "/tr", $TimestampUrl, "/td", "SHA256")

    if ($PfxPath) {
        if (-not (Test-Path $PfxPath)) {
            throw "PFX file was not found: $PfxPath"
        }
        $arguments += @("/f", $PfxPath)
        if ($PfxPassword) {
            $arguments += @("/p", $PfxPassword)
        }
    }
    elseif ($CertificateThumbprint) {
        $arguments += @("/sha1", $CertificateThumbprint)
    }
    else {
        $arguments += @("/a")
    }

    $arguments += $file
    Invoke-SignTool -SignTool $signTool -Arguments $arguments
}

if (-not $SkipVerify) {
    foreach ($file in $files) {
        Write-Host "Verifying $file"
        Invoke-SignTool -SignTool $signTool -Arguments @("verify", "/pa", "/v", $file)
    }
}

Write-Host "Windows release signing complete."
