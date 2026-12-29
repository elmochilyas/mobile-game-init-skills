# Checks every tool needed to build a Capacitor mobile game and verifies versions.
# Run:  .\skills\mobile-env-setup\check-mobile-tools.ps1
$ErrorActionPreference = 'Continue'

$exitCode = 0

function Invoke-Tool($cmd, $arg) {
    return ((& $cmd $arg 2>&1 | ForEach-Object { "$_" }) -join "`n")
}

function Check-Cmd($name, $cmd, $hint) {
    $found = Get-Command $cmd -ErrorAction SilentlyContinue
    if ($found) { Write-Host "[OK]      $name : $($found.Source)" -ForegroundColor Green }
    else        { Write-Host "[MISSING] $name - install: $hint" -ForegroundColor Yellow; $script:exitCode = 1 }
    return $found
}

function Check-Ver($name, $cmd, $arg, $pattern, $hint) {
    $found = Get-Command $cmd -ErrorAction SilentlyContinue
    if (-not $found) {
        Write-Host "[MISSING] $name - install: $hint" -ForegroundColor Yellow
        $script:exitCode = 1
        return
    }
    $out = Invoke-Tool $cmd $arg
    if ($out -match $pattern) {
        Write-Host "[OK]      $name : $($matches[0])" -ForegroundColor Green
    } else {
        Write-Host "[WARN]    $name : found but version didn't match $pattern`n         output: $out" -ForegroundColor Yellow
        $script:exitCode = 1
    }
}

function Check-NodeVer($hint) {
    $found = Get-Command node -ErrorAction SilentlyContinue
    if (-not $found) {
        Write-Host "[MISSING] Node.js - install: $hint" -ForegroundColor Yellow
        $script:exitCode = 1
        return
    }
    $out = Invoke-Tool node "--version"
    $firstLine = ($out -split "`r?`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ } | Select-Object -First 1)
    if (-not $firstLine) { $firstLine = "" }
    if ($firstLine -match 'v?(\d+)\.\d+\.\d+') {
        $ver = $matches[0]
        $major = [int]$matches[1]
        if ($major -ge 24) {
            Write-Host "[OK]      Node.js : $firstLine" -ForegroundColor Green
        } else {
            Write-Host "[WARN]    Node.js : found $ver, but Node.js 24 or higher is required - install: $hint" -ForegroundColor Yellow
            $script:exitCode = 1
        }
    } else {
        Write-Host "[WARN]    Node.js : could not parse version from '$firstLine' - Node.js 24 or higher is required - install: $hint" -ForegroundColor Yellow
        $script:exitCode = 1
    }
}

function Check-JdkVer($hint) {
    $found = Get-Command java -ErrorAction SilentlyContinue
    if (-not $found) {
        Write-Host "[MISSING] JDK - install: $hint" -ForegroundColor Yellow
        $script:exitCode = 1
        return
    }
    $out = Invoke-Tool java "-version"
    $firstLine = ($out -split "`r?`n" | ForEach-Object { $_.Trim() } | Where-Object { $_ } | Select-Object -First 1)
    if (-not $firstLine) { $firstLine = "" }
    $ver = $null
    if ($out -match '(?i)\bversion\s+"([^"]+)"') {
        $ver = $matches[1]
    } elseif ($firstLine -match '(?i)^(?:(?:openjdk|java)\s+)?(\d+(?:\.\d+)*(?:[-+]\S*)?)(?:\s|$)') {
        $ver = $matches[1]
    }
    if (-not $ver) {
        Write-Host "[WARN]    JDK : could not parse JDK version from '$firstLine' - JDK 21 is required - install: $hint" -ForegroundColor Yellow
        $script:exitCode = 1
    } elseif ($ver -match '^21(?:\.\d+)*(?:[-+].*)?$') {
        Write-Host "[OK]      JDK : $firstLine" -ForegroundColor Green
    } else {
        Write-Host "[WARN]    JDK : found JDK $ver, but JDK 21 is required - install: $hint" -ForegroundColor Yellow
        $script:exitCode = 1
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
Check-NodeVer "https://nodejs.org (LTS v24+)"
Check-JdkVer "Install Temurin JDK 21"
Check-Ver "adb" adb "version" "Android Debug Bridge version 1\.\d+\.\d+" "Install Android SDK platform-tools"

# SDK package checks
Write-Host ""
Write-Host "-- SDK packages --" -ForegroundColor Cyan
if (Get-Command sdkmanager -ErrorAction SilentlyContinue) {
    $pkgs = Invoke-Tool sdkmanager "--list_installed"
    foreach ($pkg in @("platform-tools", "platforms;android-37", "build-tools;37.0.0")) {
        if ($pkgs -match [regex]::Escape($pkg)) {
            Write-Host "[OK]      SDK $pkg installed" -ForegroundColor Green
        } else {
            Write-Host "[MISSING] SDK $pkg not installed - run: sdkmanager `"$pkg`"" -ForegroundColor Yellow
            $script:exitCode = 1
        }
    }
}

# Env vars
Write-Host ""
if ($env:JAVA_HOME) { Write-Host "[OK]      JAVA_HOME set: $env:JAVA_HOME" -ForegroundColor Green }
else                { Write-Host "[MISSING] JAVA_HOME env var - set it to your JDK 21 folder" -ForegroundColor Yellow; $script:exitCode = 1 }
if ($env:ANDROID_HOME) { Write-Host "[OK]      ANDROID_HOME set: $env:ANDROID_HOME" -ForegroundColor Green }
else                  { Write-Host "[MISSING] ANDROID_HOME env var - set it to your Android SDK folder" -ForegroundColor Yellow; $script:exitCode = 1 }

Write-Host ""
Write-Host "Quick fixes:"
Write-Host "  * JDK 21: https://adoptium.net (set JAVA_HOME after install)"
Write-Host "  * Android SDK: https://developer.android.com/studio#command-tools (set ANDROID_HOME)"
Write-Host "  * Test: plug in an Android phone with USB debugging, then run: adb devices"
Write-Host "  * iOS builds need a Mac with Xcode"

exit $exitCode
