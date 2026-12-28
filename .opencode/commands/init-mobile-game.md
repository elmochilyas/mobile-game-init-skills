---
name: init-mobile-game
description: One-command mobile game setup — runs skills/mobile-game-init/init.mjs (check tools, scaffold, npm install, cap add android, build, install on device). Idempotent — safe to re-run.
---

# init-mobile-game

One-command setup for a Capacitor mobile game.

**Usage:** In your agent chat, say any of:

- `/init-mobile-game` (OpenCode slash command)
- "init mobile game"
- "set up my mobile game"
- "create a mobile game"
- "new mobile game"

Your agent will load `mobile-game-router`, then run:

**If installed locally** (skill pack in your project):
```sh
node skills/mobile-game-init/init.mjs --app-id com.yourname.mygame --app-name "My Game"
```

**If installed globally** (via `npx skills add -g`):
```sh
# Linux/macOS:
node ~/.agents/skills/mobile-game-init/init.mjs --app-id com.yourname.mygame --app-name "My Game"

# Windows:
node %USERPROFILE%\.agents\skills\mobile-game-init\init.mjs --app-id com.yourname.mygame --app-name "My Game"
```

## What it does (all steps idempotent)

1. **Environment check** — Node 24+, JDK 21, Android SDK 37, adb, sdkmanager, JAVA_HOME, ANDROID_HOME
2. **Scaffold** — copies templates (never overwrites user files), replaces `{{APP_ID}}` / `{{APP_NAME}}`
3. **Install** — `npm install` (skipped if `node_modules/` exists)
4. **Android platform** — `npx cap add android` (skipped if `android/` exists)
5. **Build** — `npm run build:android` → debug APK
6. **Device test** — `npm run test:device` (only if a phone is connected)

## Arguments

- `--app-id` — reverse-domain bundle ID. Defaults to `com.example.mygame`, which `init.mjs --config` treats as a placeholder and derives from your `game.json` idea instead.
- `--app-name` — display name. Defaults to `My Mobile Game`, which `init.mjs --config` treats as a placeholder and derives from your `game.json` idea instead.

## Requirements

- Node.js 24+, JDK 21, Android SDK 37 (`ANDROID_HOME` set)

## Idempotent

Safe to re-run at any time. Already-completed steps are skipped. Existing user files are never overwritten.
