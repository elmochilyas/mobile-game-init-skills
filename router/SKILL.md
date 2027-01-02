---
name: mobile-game-router
description: "Use FIRST whenever the user wants to make, start, build, set up, or initialize any game or video game idea — including 3D, online multiplayer, browser/web, desktop, iOS, console, card, puzzle, runner, racing, or any genre — even if they don't say mobile or it sounds like a web app. Route to mobile-game-init for new ideas (question-driven: infer then confirm before any code; an unsupported inferred setup is explained right away — never confirmed — then one question offers a 2D version, fitting-engine advice, or stop; nothing generated), then to individual skills for established projects (env-setup, build, device-test, asset-pipeline, performance, frame-timing, publish-prep). Always run first in a new project."
---

# mobile-game-router

Routes any new game idea or game development task to the right skill in this pack.

## One-command setup (recommended)

Type `/init-mobile-game` (install it once with `node ~/.agents/skills/mobile-game-init/install-commands.mjs`; see README for per-agent targets), or say any of these:

> "init mobile game"
> "set up my mobile game"
> "create a mobile game"
> "new mobile game"

For a new game idea, `/init-mobile-game` starts the question-driven flow below: it infers the setup, explains an unsupported inference right away instead of confirming it (then asks the one `unsupportedNext` question), and confirms a supported/experimental setup before writing code; then it writes `game.json` and runs `init.mjs --config game.json`. If the user only asks for a direct setup and gives an app id/name, it uses the classic `mobile-game-init/init.mjs` flow (global install: `~/.agents/skills/mobile-game-init/init.mjs` on Linux/macOS, `$env:USERPROFILE\.agents\skills\mobile-game-init\init.mjs` on Windows — see that skill for exact commands), which handles everything:

1. Check tools (Node 24+, JDK 21, Android SDK 37)
2. Scaffold templates (never overwrites user files)
3. Replace `{{APP_ID}}` / `{{APP_NAME}}` placeholders
4. `npm install`
5. `npx cap add android` (if `android/` missing)
6. `npm run build:android` → debug APK
7. `npm run test:device` (if a phone is connected)

All steps are idempotent — safe to re-run.

## Question-driven start (new game idea)

If the user describes any game idea ("I want to make a card game", "I want to make a 3D online racing game", "turn this idea into a project"), route to `mobile-game-init` first in question-driven mode: it reads the single `questions.json` and infers genre/dimension/players/platform/engine from the idea. If the inferred setup is **unsupported**, it explains why right away — it never asks the user to confirm an unsupported setup — then asks one question (`unsupportedNext`, via the agent's question tool when available, plain text otherwise): a supported 2D version of the idea, advice on an engine that fits the original idea (never Phaser for a 3D idea), or stop; nothing is generated in that branch unless the user picks the 2D version, which then goes through the summary + confirmation step. A supported/experimental inference is shown in a short summary and confirmed with one question (`confirmSetup`) before any code is written, then `game.json` is written and `init.mjs --config game.json` runs. For a 2D, single-device, Android idea both Phaser (runner template / experimental blank starter) and Godot (neutral 2D starter with one tap interaction) are buildable — the skill offers them with plain reasons and asks the user to choose. Only the `runner` genre is the Phaser full template; other 2D Phaser genres generate an experimental blank starter (`GAME.md` says so); unsupported ideas (3D, online multiplayer, non-Android, non-Phaser/non-Godot engine, etc.) generate nothing (and `init.mjs` exit 2 remains the backstop) — never build a web substitute. `interview.mjs` is the manual terminal equivalent.

## When to use

Starting or working on any game project, or handling any new game idea — including 3D, online multiplayer, browser/web, desktop, iOS, console, and non-Android ideas. Use this as the entry point for any game dev task in this workspace; unsupported ideas are handled here with advice instead of a substitute project.

## Steps

| You say | Loads |
|---|---|
| "init mobile game" / "set up my mobile game" / `/init-mobile-game` | `mobile-game-init` (question-driven for new ideas; classic `init.mjs` setup when app id+name are given) |
| "I have a game idea" / "turn my idea into a game" / "I want to make a 3D online racing game" | `mobile-game-init` question-driven mode (ask in chat → infer → explain-or-confirm → `game.json` → `init.mjs --config`; unsupported inferred setups are explained right away + one 2D-version/engine-advice/stop question, never confirmed) |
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
