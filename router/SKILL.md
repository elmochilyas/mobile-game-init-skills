---
name: mobile-game-router
description: "Use FIRST whenever the user wants to make, start, build, set up, or initialize any game or video game idea — including 3D, online multiplayer, browser/web, desktop, iOS, console, card, puzzle, runner, racing, or any genre — even if they don't say mobile or it sounds like a web app. Route to mobile-game-init for new ideas (question-driven: ask and confirm before any code; unsupported ideas are handled with advice, nothing generated), then to individual skills for established projects (env-setup, build, device-test, asset-pipeline, performance, frame-timing, publish-prep). Always run first in a new project."
---

# mobile-game-router

Routes any new game idea or game development task to the right skill in this pack.

## One-command setup (recommended)

Type `/init-mobile-game` (install it once with `node ~/.agents/skills/mobile-game-init/install-commands.mjs`; see README for per-agent targets), or say any of these:

> "init mobile game"
> "set up my mobile game"
> "create a mobile game"
> "new mobile game"

For a new game idea, `/init-mobile-game` starts the question-driven flow below: it asks/confirms before writing code, writes `game.json`, then runs `init.mjs --config game.json`. If the user only asks for a direct setup and gives an app id/name, it uses the classic `mobile-game-init/init.mjs` flow (global install: `~/.agents/skills/mobile-game-init/init.mjs` on Linux/macOS, `$env:USERPROFILE\.agents\skills\mobile-game-init\init.mjs` on Windows — see that skill for exact commands), which handles everything:

1. Check tools (Node 24+, JDK 21, Android SDK 37)
2. Scaffold templates (never overwrites user files)
3. Replace `{{APP_ID}}` / `{{APP_NAME}}` placeholders
4. `npm install`
5. `npx cap add android` (if `android/` missing)
6. `npm run build:android` → debug APK
7. `npm run test:device` (if a phone is connected)

All steps are idempotent — safe to re-run.

## Question-driven start (new game idea)

If the user describes any game idea ("I want to make a card game", "I want to make a 3D online racing game", "turn this idea into a project"), route to `mobile-game-init` first in question-driven mode: it reads the single `questions.json`, infers genre/dimension/players/platform from the idea, shows a short summary, and confirms it with one question (asked via the agent's question tool when available, plain text otherwise) before any code is written. It then writes `game.json` and runs `init.mjs --config game.json`. Only the `runner` genre is supported (full template); other 2D genres generate an experimental blank starter (`GAME.md` says so); unsupported ideas (3D, online multiplayer, non-Android, etc.) exit 2 with advice and generate nothing — never build a web substitute. `interview.mjs` is the manual terminal equivalent.

## When to use

Starting or working on any game project, or handling any new game idea — including 3D, online multiplayer, browser/web, desktop, iOS, console, and non-Android ideas. Use this as the entry point for any game dev task in this workspace; unsupported ideas are handled here with advice instead of a substitute project.

## Steps

| You say | Loads |
|---|---|
| "init mobile game" / "set up my mobile game" / `/init-mobile-game` | `mobile-game-init` (question-driven for new ideas; classic `init.mjs` setup when app id+name are given) |
| "I have a game idea" / "turn my idea into a game" / "I want to make a 3D online racing game" | `mobile-game-init` question-driven mode (ask in chat → confirm → `game.json` → `init.mjs --config`; unsupported ideas exit 2 with advice) |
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
