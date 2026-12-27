# Checks every tool needed to build a Capacitor mobile game and verifies versions.
# Run:  .\skills\mobile-env-setup\check-mobile-tools.ps1
$ErrorActionPreference = 'SilentlyContinue'

$exitCode = 0

function Check-Cmd($name, $cmd, $hint) {
    $found = Get-Command $cmd -ErrorAction SilentlyContinue
    if ($found) { Write-Host "[OK]      $name : $($found.Source)" -ForegroundColor Green }
    else        { Write-Host "[MISSING] $name - install: $hint" -ForegroundColor Yellow; $exitCode = 1 }
    return $found
}

function Check-Ver($name, $cmd, $arg, $pattern, $hint) {
    $found = Get-Command $cmd -ErrorAction SilentlyContinue
    if (-not $found) {
        Write-Host "[MISSING] $name - install: $hint" -ForegroundColor Yellow
        $exitCode = 1
        return
    }
    $out = & $cmd $arg 2>&1 | Out-String
    if ($out -match $pattern) {
        Write-Host "[OK]      $name : $($matches[0])" -ForegroundColor Green
    } else {
        Write-Host "[WARN]    $name : found but version didn't match $pattern`n         output: $out" -ForegroundColor Yellow
        $exitCode = 1
    }
}

Write-Host "== Mobile game dev toolchain ==" -ForegroundColor Cyan

# Command existence checks
$null = Check-Cmd "Node.js 24+" node "https://nodejs.org (LTS)"
$null = Check-Cmd "npm" npm "https://nodejs.org (LTS)"
$null = Check-Cmd "Git" git "https://git-scm.com"
$null = Check-Cmd "JDK 21" java "Install Temurin JDK 21, set JAVA_HOME"
$null = Check-Cmd "adb" adb "Install Android SDK command-line tools, set ANDROID_HOME"
$null = Check-Cmd "sdkmanager" sdkmanager "Install Android SDK command-line tools, set ANDROID_HOME"

# Version checks
Write-Host ""
Write-Host "-- Version checks --" -ForegroundColor Cyan
Check-Ver "Node.js" node "--version" "\b24\.\d+\.\d+\b" "https://nodejs.org (LTS v24+)"
Check-Ver "JDK" java "-version" "21\.\d+\.\d+" "Install Temurin JDK 21"
Check-Ver "adb" adb "version" "Android Debug Bridge version 1\.\d+\.\d+" "Install Android SDK platform-tools"

# SDK package checks
Write-Host ""
Write-Host "-- SDK packages --" -ForegroundColor Cyan
if (Get-Command sdkmanager -ErrorAction SilentlyContinue) {
    $pkgs = & sdkmanager --list_installed 2>&1 | Out-String
    foreach ($pkg in @("platform-tools", "platforms;android-34", "build-tools;34.0.0")) {
        if ($pkgs -match [regex]::Escape($pkg)) {
            Write-Host "[OK]      SDK $pkg installed" -ForegroundColor Green
        } else {
            Write-Host "[MISSING] SDK $pkg not installed - run: sdkmanager `"$pkg`"" -ForegroundColor Yellow
            $exitCode = 1
        }
    }
}

# Env vars
Write-Host ""
if ($env:JAVA_HOME) { Write-Host "[OK]      JAVA_HOME set: $env:JAVA_HOME" -ForegroundColor Green }
else                { Write-Host "[MISSING] JAVA_HOME env var - set it to your JDK 21 folder" -ForegroundColor Yellow; $exitCode = 1 }
if ($env:ANDROID_HOME) { Write-Host "[OK]      ANDROID_HOME set: $env:ANDROID_HOME" -ForegroundColor Green }
else                  { Write-Host "[MISSING] ANDROID_HOME env var - set it to your Android SDK folder" -ForegroundColor Yellow; $exitCode = 1 }

Write-Host ""
Write-Host "Quick fixes:"
Write-Host "  * JDK 21: https://adoptium.net (set JAVA_HOME after install)"
Write-Host "  * Android SDK: https://developer.android.com/studio#command-tools (set ANDROID_HOME)"
Write-Host "  * Test: plug in an Android phone with USB debugging, then run: adb devices"
Write-Host "  * iOS builds need a Mac with Xcode"

exit $exitCode
