---
name: mobile-game-init
description: "One-command mobile game setup: check tools, copy templates, npm install, cap add android, build debug APK, install on device. Idempotent — safe to re-run. Works from any install path."
---

# mobile-game-init

One-command mobile game setup. This is the **single entry point** that takes you from an empty folder to a debug APK on a real phone.

## Usage

Run inside your project folder:

```sh
node skills/mobile-game-init/init.mjs --app-id com.yourname.mygame --app-name "My Game"
```

Or from any install path by passing `--templates`:

```sh
node /path/to/skills/mobile-game-init/init.mjs \
  --templates /path/to/skills/mobile-game-init/templates \
  --app-id com.yourname.mygame \
  --app-name "My Game"
```

## What it does (all steps idempotent)

| Step | Action | Skip if |
|------|--------|---------|
| 1 | Environment check — Node 24+, JDK 21, Android SDK 37, adb, sdkmanager | Already present |
| 2 | Scaffold — copy templates (never overwrites user files) | Files already exist |
| 3 | Replace `{{APP_ID}}` / `{{APP_NAME}}` placeholders | Already replaced |
| 4 | `npm install` | `node_modules/` exists |
| 5 | `npx cap add android` | `android/` exists |
| 6 | `npm run build:android` — Vite build + cap sync + Gradle debug APK | — |
| 7 | `npm run test:device` — `adb install -r` | No phone connected |

## Arguments

| Argument | Default | Description |
|----------|---------|-------------|
| `--app-id` | `com.example.mygame` | Reverse-domain bundle ID |
| `--app-name` | `My Mobile Game` | Display name |
| `--templates` | `skills/mobile-game-init/templates` (relative to script) | Path to template directory |

## Requirements

- Node.js 24+ (required by @capacitor/cli 9.2.1)
- JDK 21 (Capacitor 9 builds)
- Android SDK 37 (`platforms;android-37`, `build-tools;37.0.0`, `ANDROID_HOME` set)
- `adb` and `sdkmanager` on PATH

## Idempotent

Safe to re-run at any time. Already-completed steps are detected and skipped. Existing user files are never overwritten during template copy.

## Next

After init completes, your project is ready. Call `mobile-performance` or `mobile-frame-timing` to optimize for 60 fps on cheap phones. Call `mobile-publish-prep` only if you intend to ship to app stores.

## Capabilities

Runs the full init workflow (check tools → scaffold → install → build → device test).
