---
name: init-mobile-game
description: One-command mobile game setup: check env, scaffold Capacitor+Phaser project, build debug APK, install on device. Idempotent — safe to re-run.
---

# init-mobile-game

One-command setup for a Capacitor mobile game.

**Usage:** In your agent chat, say any of:

- `/init-mobile-game` (OpenCode slash command)
- "init mobile game"
- "set up my mobile game"
- "create a mobile game"
- "new mobile game"

Your agent will load the `mobile-game-router` skill and run the onboarding sequence.

## What it does (in order)

1. **Environment check** — Verifies Node 24+, JDK 21, Android SDK 37 (`platforms;android-37`, `build-tools;37.0.0`), `adb`, `sdkmanager`. Reports exactly what's missing and how to install it.
2. **Scaffold** — Copies the Capacitor + Vite + Phaser templates into your project folder, replaces `{{APP_ID}}` / `{{APP_NAME}}` placeholders, runs `npm install`.
3. **Build** — Runs `npm run build` (Vite → `dist/`), `npx cap sync android`, then `./gradlew assembleDebug` → produces `app-debug.apk`.
4. **Device test** — If an Android phone is connected via USB (`adb devices`), installs the debug APK with `adb install -r`. If no phone is found, leaves the APK ready and tells you how to install it manually.
5. **Next steps** — Offers frame-timing measurement, performance tuning, and optional publish prep.

## Prerequisites (checked automatically)

- Node.js 24+ (required by @capacitor/cli 9.2.1)
- JDK 21 (Capacitor 9 builds)
- Android SDK 37 (`ANDROID_HOME` set)
- An empty or near-empty project folder

## How to use

### Option A: OpenCode slash command (recommended)

In your project folder, type:

```
/init-mobile-game
```

The command walks you through each step, pausing only when something needs your input (app ID/name, or installing missing tools).

### Option B: Tell your agent

Say any of:

> "init mobile game"
> "set up my mobile game"
> "create a mobile game"
> "new mobile game"

Your agent will load the `mobile-game-router` skill and run the same onboarding sequence.

### Option C: Manual (if the command isn't installed)

```sh
# 1. Check your environment
node scripts/check-mobile-tools.js

# 2. Scaffold (replace placeholders)
node scripts/scaffold.js --app-id com.yourname.mygame --app-name "My Game"

# 3. Install + build
npm install
npm run build:android

# 4. Install on phone (if connected)
npm run test:device
```

## What you need to provide

- **App ID** (e.g. `com.yourname.mygame`) — reverse-domain bundle ID
- **App name** (e.g. "My Mobile Game") — display name
- The command will prompt for these if they're still placeholders.

## Idempotent

Safe to re-run at any time. Already-completed steps are detected and skipped:
- If `node_modules/` exists, `npm install` is skipped
- If `android/` exists, `npx cap add android` is skipped
- If the APK already exists, rebuild only if `www/` changed

## Troubleshooting

| Problem | Fix |
|---|---|
| `Node.js 24+ missing` | Install from https://nodejs.org (LTS v24+) |
| `JDK 21 missing` | Install Temurin JDK 21, set `JAVA_HOME` |
| `Android SDK 37 missing` | Install `platforms;android-37` and `build-tools;37.0.0` via `sdkmanager`, set `ANDROID_HOME` |
| `No Android device found` | APK is still built. Plug in a phone with USB debugging, then run `npm run test:device` |
| `Build fails` | Run `node scripts/check-mobile-tools.js` first, then retry `npm run build:android` |

## After setup

Your project will have:

| File | Purpose |
|---|---|
| `capacitor.config.json` | Capacitor config, `webDir: "dist"` |
| `package.json` | Capacitor 9 + Vite + Phaser + cross-platform scripts |
| `www/main.js` | Phaser game: touch controls, pause/resume, haptics, audio unlock, back button |
| `www/index.html` | Game shell with score / FPS / hint UI |
| `android/` | Native Gradle project |
| `dist/` | Vite build output (synced to Android) |
| `scripts/check-mobile-tools.js` | Re-run anytime to verify your toolchain |
| `scripts/scaffold.js` | Re-run to update placeholders |

Next: run `npm run check:tools` anytime, or call `mobile-performance` / `mobile-frame-timing` to optimize for 60 fps on cheap phones.
