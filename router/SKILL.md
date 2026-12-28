---
name: mobile-game-router
description: "Use when the user wants to make, start or build a game or has any new game idea (e.g. 'I want to make a card game'), even if they don't say mobile: route to mobile-game-init first — it asks questions before any code is written, then runs init. Entry point for mobile game development tasks; for established projects it routes to individual skills (env-setup, build, device-test, asset-pipeline, performance, frame-timing, publish-prep). Always run first in a new project."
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

This runs the installed `mobile-game-init/init.mjs` (global install: `~/.agents/skills/mobile-game-init/init.mjs` on Linux/macOS, `$env:USERPROFILE\.agents\skills\mobile-game-init\init.mjs` on Windows — see that skill for exact commands), which handles everything:

1. Check tools (Node 24+, JDK 21, Android SDK 37)
2. Scaffold templates (never overwrites user files)
3. Replace `{{APP_ID}}` / `{{APP_NAME}}` placeholders
4. `npm install`
5. `npx cap add android` (if `android/` missing)
6. `npm run build:android` → debug APK
7. `npm run test:device` (if a phone is connected)

All steps are idempotent — safe to re-run.

## Question-driven start (new game idea)

If the user describes a game idea ("I want to make a card game", "turn this idea into a project"), route to `mobile-game-init` first in question-driven mode: it reads the single `questions.json`, infers genre/dimension/players/platform from the idea, shows a short summary, and confirms it with one question (asked via the agent's question tool when available, plain text otherwise) before any code is written. It then writes `game.json` and runs `init.mjs --config game.json`. Only the `runner` genre is supported (full template); other 2D genres generate an experimental blank starter (`GAME.md` says so); unsupported ideas exit 2 with advice and generate nothing. `interview.mjs` is the manual terminal equivalent.

## When to use

Starting or working on a mobile game project with Capacitor + web tech. Use this as the entry point for any mobile game dev task in this workspace.

## Steps

| You say | Loads |
|---|---|
| "init mobile game" / "set up my mobile game" | `mobile-game-init/init.mjs` (full onboarding) |
| "I have a game idea" / "turn my idea into a game" | `mobile-game-init` question-driven mode (ask in chat → `game.json` → `init.mjs --config`) |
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
