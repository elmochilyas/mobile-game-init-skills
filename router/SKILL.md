---
name: mobile-game-router
description: "Entry point for mobile game development tasks. Runs `mobile-game-init/init.mjs` for one-command setup, or routes to individual skills (env-setup, build, device-test, asset-pipeline, performance, frame-timing, publish-prep) based on the user's request. Always run first in a new project."
---

# mobile-game-router

Routes mobile game development tasks to the right skill in this pack.

## One-command setup (recommended)

Say any of these:

> "init mobile game"
> "set up my mobile game"
> "create a mobile game"
> "new mobile game"

Or type `/init-mobile-game` (OpenCode slash command).

This runs `skills/mobile-game-init/init.mjs`, which handles everything:

1. Check tools (Node 24+, JDK 21, Android SDK 37)
2. Scaffold templates (never overwrites user files)
3. Replace `{{APP_ID}}` / `{{APP_NAME}}` placeholders
4. `npm install`
5. `npx cap add android` (if `android/` missing)
6. `npm run build:android` → debug APK
7. `npm run test:device` (if a phone is connected)

All steps are idempotent — safe to re-run.

All steps are idempotent — safe to re-run.

## When to use

Starting or working on a mobile game project with Capacitor + web tech. Use this as the entry point for any mobile game dev task in this workspace.

## Steps

| You say | Loads |
|---|---|
| "init mobile game" / "set up my mobile game" | `mobile-game-init/init.mjs` (full onboarding) |
| "create a new Capacitor mobile game" | `mobile-capacitor-scaffold` |
| "build the Android APK / AAB" | `mobile-android-build` |
| "test on my phone" | `mobile-device-test` |
| "add game assets (Blender → glTF)" | `mobile-asset-pipeline` |
| "make it run at 60fps on cheap phones" | `mobile-performance` |
| "measure frame timing on device" | `mobile-frame-timing` |
| "prepare for app store release" | `mobile-publish-prep` |

## Next

Call the matched skill. If unsure, start with the one-command setup (`mobile-game-init`).

## Capabilities

Routes to individual skills; `mobile-game-init` runs the full onboarding workflow.
