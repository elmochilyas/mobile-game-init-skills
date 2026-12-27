# Checks every tool needed to build a Capacitor mobile game.
# Run:  .\scripts\check-mobile-tools.ps1
$ErrorActionPreference = 'SilentlyContinue'

function Check($name, $cmd, $hint) {
    $found = Get-Command $cmd -ErrorAction SilentlyContinue
    if ($found) { Write-Host "[OK]      $name : $($found.Source)" -ForegroundColor Green }
    else        { Write-Host "[MISSING] $name - install: $hint" -ForegroundColor Yellow }
    return [bool]$found
}

Write-Host "== Mobile game dev toolchain ==" -ForegroundColor Cyan
$null = Check "Node.js 20+"                node   "https://nodejs.org (LTS)"
$null = Check "npm"                        npm    "https://nodejs.org (LTS)"
$null = Check "Git"                        git    "https://git-scm.com"
$null = Check "JDK 21 (Capacitor 9 builds)" java   "Install Temurin JDK 21, set JAVA_HOME"
$null = Check "adb (Android platform-tools)" adb   "Install Android SDK command-line tools, set ANDROID_HOME"

if ($env:JAVA_HOME)     { Write-Host "[OK]      JAVA_HOME set: $env:JAVA_HOME" -ForegroundColor Green }
else                    { Write-Host "[MISSING] JAVA_HOME env var - set it to your JDK 21 folder" -ForegroundColor Yellow }
if ($env:ANDROID_HOME)  { Write-Host "[OK]      ANDROID_HOME set: $env:ANDROID_HOME" -ForegroundColor Green }
else                    { Write-Host "[MISSING] ANDROID_HOME env var - set it to your Android SDK folder" -ForegroundColor Yellow }

Write-Host "`nQuick fixes:"
Write-Host "  * JDK 21: https://adoptium.net (set JAVA_HOME after install)"
Write-Host "  * Android SDK: https://developer.android.com/studio#command-tools (set ANDROID_HOME)"
Write-Host "  * Test: plug in an Android phone with USB debugging, then run: adb devices"
Write-Host "  * iOS builds need a Mac with Xcode (not available on Windows)"
