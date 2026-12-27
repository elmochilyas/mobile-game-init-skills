#!/usr/bin/env bash
# Checks every tool needed to build a Capacitor mobile game (macOS / Linux).
# Run:  chmod +x scripts/check-mobile-tools.sh && ./scripts/check-mobile-tools.sh

OK=0
MISSING=0

check() {
    local name="$1" cmd="$2" hint="$3"
    if command -v "$cmd" >/dev/null 2>&1; then
        echo "[OK]      $name : $(command -v "$cmd")"
        OK=$((OK + 1))
    else
        echo "[MISSING] $name - install: $hint"
        MISSING=$((MISSING + 1))
    fi
}

echo "== Mobile game dev toolchain =="
check "Node.js 20+"     node   "https://nodejs.org (LTS)"
check "npm"             npm    "https://nodejs.org (LTS)"
check "Git"             git    "https://git-scm.com"
check "JDK 21"          java   "Install Temurin JDK 21, set JAVA_HOME"
check "adb"             adb    "Install Android SDK command-line tools, set ANDROID_HOME"

echo ""
if [ -n "$JAVA_HOME" ]; then echo "[OK]      JAVA_HOME set: $JAVA_HOME"; else echo "[MISSING] JAVA_HOME env var - set it to your JDK 21 folder"; MISSING=$((MISSING + 1)); fi
if [ -n "$ANDROID_HOME" ]; then echo "[OK]      ANDROID_HOME set: $ANDROID_HOME"; else echo "[MISSING] ANDROID_HOME env var - set it to your Android SDK folder"; MISSING=$((MISSING + 1)); fi

echo ""
echo "Quick fixes:"
echo "  * JDK 21: https://adoptium.net (set JAVA_HOME after install)"
echo "  * Android SDK: https://developer.android.com/studio#command-tools (set ANDROID_HOME)"
echo "  * Test: plug in an Android phone with USB debugging, then run: adb devices"
echo "  * iOS builds need a Mac with Xcode"

echo ""
echo "Summary: $OK OK, $MISSING missing"
exit $MISSING
