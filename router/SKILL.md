---
name: mobile-game-router
description: "Entry point for mobile game development tasks. Routes to env-setup, scaffold, build, device-test, asset-pipeline, performance, or publish-prep based on the user's request. Always run first in a new project."
---

# mobile-game-router

Routes mobile game development tasks to the right skill in this pack. Also serves as the orchestration brain for the one-command setup (`/init-mobile-game` slash command, or "set up my mobile game").

## Agent configuration files

The one-command entry point is defined in multiple agent config files so it works across different agents:

| File | Agent |
|---|---|
| `AGENTS.md` (root) | Universal — read by most agents |
| `CLAUDE.md` | Claude Code |
| `.opencode/commands/init-mobile-game.md` | OpenCode slash command |
| `.cursor/rules/mobile-game-init.mdc` | Cursor |

All of these point to the same workflow: load `mobile-game-router`, then run the one-command setup.

## One-command setup (recommended)

Type `/init-mobile-game` in your agent chat, or say:

> "set up my mobile game"

This runs the full onboarding sequence automatically:

| Step | Skill | What happens | Skip if |
|---|---|---|---|
| 1 | `mobile-env-setup` | Check Node 24+, JDK 21, Android SDK 37 | All tools present |
| 2 | `mobile-capacitor-scaffold` | Copy templates, replace placeholders, `npm install` | `node_modules/` exists |
| 3 | `mobile-android-build` | Vite build → `dist/`, `cap sync`, Gradle debug APK | APK already built |
| 4 | `mobile-device-test` | `adb install -r` on connected phone | No phone connected |
| 5 | `mobile-frame-timing` (optional) | Measure real FPS over CDP | Skip if just testing |
| 6 | `mobile-publish-prep` (optional) | Signing, versioning, store metadata | Only if shipping |

## When to use

Starting or working on a mobile game project with Capacitor + web tech. Use this as the entry point for any mobile game dev task in this workspace.

## Steps

| You say | Loads |
|---|---|
| "set up my mobile game" | Full onboarding (steps 1–4 above) |
| "create a new Capacitor mobile game" | `mobile-capacitor-scaffold` |
| "build the Android APK / AAB" | `mobile-android-build` |
| "test on my phone" | `mobile-device-test` |
| "add game assets (Blender → glTF)" | `mobile-asset-pipeline` |
| "make it run at 60fps on cheap phones" | `mobile-performance` |
| "measure frame timing on device" | `mobile-frame-timing` |
| "prepare for app store release" | `mobile-publish-prep` |

## Orchestration logic (for agents)

When running the full onboarding, follow this order and skip gracefully:

### Step 1 — Environment
Run `node scripts/check-mobile-tools.js` (or `.\skills\mobile-env-setup\check-mobile-tools.ps1` / `./skills/mobile-env-setup/check-mobile-tools.sh`).
- If anything is missing, tell the user exactly what to install and **stop** until it's fixed.
- Required: Node 24+, JDK 21, Android SDK 37 (`platforms;android-37`, `build-tools;37.0.0`), `adb`, `sdkmanager`.

### Step 2 — Scaffold
Copy everything from `skills/mobile-capacitor-scaffold/templates/` into the project root (including dotfiles like `.gitignore`).
- Run `node scripts/scaffold.js --app-id <id> --app-name "<name>"` to replace all `{{APP_ID}}` / `{{APP_NAME}}` placeholders.
- Run `npm install`.
- Skip if `node_modules/` already exists.

### Step 3 — Build
Run `npm run build:android` which does: `npm run build` → `npx cap sync android` → `node scripts/run-gradlew.js assembleDebug`.
- Output: `android/app/build/outputs/apk/debug/app-debug.apk`
- Skip if APK already exists and `www/` hasn't changed.

### Step 4 — Device test
Run `npm run test:device` (`adb install -r`).
- If `adb devices` shows no device, tell the user the APK is built and ready; they can install it manually when they plug in a phone.
- Do not fail the whole onboarding just because no phone is connected.

### Step 5+ — Optional
Only run `mobile-performance`, `mobile-frame-timing`, or `mobile-publish-prep` if the user explicitly asks, or after the basic flow succeeds.

## Next

Call the matched skill. If unsure, start with the one-command setup (`/init-mobile-game`).

## Capabilities

None (router + orchestration only).
