#!/usr/bin/env bash
# Checks every tool needed to build a Capacitor mobile game and verifies versions.
# Run:  chmod +x skills/mobile-env-setup/check-mobile-tools.sh && ./skills/mobile-env-setup/check-mobile-tools.sh

set -u
exit_code=0

check_cmd() {
    local name="$1" cmd="$2" hint="$3"
    if command -v "$cmd" >/dev/null 2>&1; then
        echo "[OK]      $name : $(command -v "$cmd")"
    else
        echo "[MISSING] $name - install: $hint"
        exit_code=1
    fi
}

check_ver() {
    local name="$1" cmd="$2" arg="$3" pattern="$4" hint="$5"
    if ! command -v "$cmd" >/dev/null 2>&1; then
        echo "[MISSING] $name - install: $hint"
        exit_code=1
        return
    fi
    local out
    out=$("$cmd" "$arg" 2>&1) || true
    if echo "$out" | grep -Eq "$pattern"; then
        echo "[OK]      $name : $(echo "$out" | head -1)"
    else
        echo "[WARN]    $name : found but version didn't match '$pattern'"
        echo "         output: $out"
        exit_code=1
    fi
}

check_node_ver() {
    local hint="$1"
    if ! command -v node >/dev/null 2>&1; then
        echo "[MISSING] Node.js - install: $hint"
        exit_code=1
        return
    fi
    local out first_line ver major
    out=$(node --version 2>&1) || true
    out="${out//$'\r'/}"
    first_line=$(printf '%s\n' "$out" | sed -n '/[^[:space:]]/{p;q;}')
    if [[ "$first_line" =~ v?([0-9]+)\.[0-9]+\.[0-9]+ ]]; then
        ver="${BASH_REMATCH[0]}"
        major=$((10#${BASH_REMATCH[1]}))
        if (( major >= 24 )); then
            echo "[OK]      Node.js : $first_line"
        else
            echo "[WARN]    Node.js : found $ver, but Node.js 24 or higher is required - install: $hint"
            exit_code=1
        fi
    else
        echo "[WARN]    Node.js : could not parse version from '$first_line' — Node.js 24 or higher is required - install: $hint"
        exit_code=1
    fi
}

check_jdk_ver() {
    local hint="$1"
    if ! command -v java >/dev/null 2>&1; then
        echo "[MISSING] JDK - install: $hint"
        exit_code=1
        return
    fi
    local out first_line ver=""
    out=$(java -version 2>&1) || true
    out="${out//$'\r'/}"
    first_line=$(printf '%s\n' "$out" | sed -n '/[^[:space:]]/{p;q;}')
    if [[ "$out" =~ [Vv][Ee][Rr][Ss][Ii][Oo][Nn][[:space:]]+\"([^\"]+)\" ]]; then
        ver="${BASH_REMATCH[1]}"
    elif [[ "$first_line" =~ ^(([Oo][Pp][Ee][Nn][Jj][Dd][Kk]|[Jj][Aa][Vv][Aa])[[:space:]]+)?([0-9]+(\.[0-9]+)*([-+][^[:space:]]*)?)([[:space:]]|$) ]]; then
        ver="${BASH_REMATCH[3]}"
    fi
    if [ -z "$ver" ]; then
        echo "[WARN]    JDK : could not parse JDK version from '$first_line' — JDK 21 is required - install: $hint"
        exit_code=1
    elif [[ "$ver" =~ ^21(\.[0-9]+)*([-+].*)?$ ]]; then
        echo "[OK]      JDK : $first_line"
    else
        echo "[WARN]    JDK : found JDK $ver, but JDK 21 is required - install: $hint"
        exit_code=1
    fi
}

echo "== Mobile game dev toolchain =="

check_cmd "Node.js 24+"     node   "https://nodejs.org (LTS v24+)"
check_cmd "npm"             npm    "https://nodejs.org (LTS v24+)"
check_cmd "Git"             git    "https://git-scm.com"
check_cmd "JDK 21"          java   "Install Temurin JDK 21, set JAVA_HOME"
check_cmd "adb"             adb    "Install Android SDK platform-tools, set ANDROID_HOME"
check_cmd "sdkmanager"      sdkmanager "Install Android SDK command-line tools, set ANDROID_HOME"

echo ""
echo "-- Version checks --"
check_node_ver "https://nodejs.org (LTS v24+)"
check_jdk_ver "Install Temurin JDK 21"
check_ver "adb" adb "version" "Android Debug Bridge version 1\.[0-9]+\.[0-9]+" "Install Android SDK platform-tools"

echo ""
echo "-- SDK packages --"
if command -v sdkmanager >/dev/null 2>&1; then
    pkgs=$(sdkmanager --list_installed 2>&1) || true
    for pkg in "platform-tools" "platforms;android-37" "build-tools;37.0.0"; do
        if echo "$pkgs" | grep -qF "$pkg"; then
            echo "[OK]      SDK $pkg installed"
        else
            echo "[MISSING] SDK $pkg not installed - run: sdkmanager \"$pkg\""
            exit_code=1
        fi
    done
fi

echo ""
if [ -n "${JAVA_HOME:-}" ]; then echo "[OK]      JAVA_HOME set: $JAVA_HOME"; else echo "[MISSING] JAVA_HOME env var - set it to your JDK 21 folder"; exit_code=1; fi
if [ -n "${ANDROID_HOME:-}" ]; then echo "[OK]      ANDROID_HOME set: $ANDROID_HOME"; else echo "[MISSING] ANDROID_HOME env var - set it to your Android SDK folder"; exit_code=1; fi

echo ""
echo "Quick fixes:"
echo "  * JDK 21: https://adoptium.net (set JAVA_HOME after install)"
echo "  * Android SDK: https://developer.android.com/studio#command-tools (set ANDROID_HOME)"
echo "  * Test: plug in an Android phone with USB debugging, then run: adb devices"
echo "  * iOS builds need a Mac with Xcode"

echo ""
exit $exit_code
