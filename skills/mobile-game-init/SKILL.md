---
name: mobile-game-init
description: "Trigger phrases: 'I want to make a card game', 'new mobile game', 'turn my game idea into a project', 'build a runner game'. Use when the user wants to make, start, or build any game — card, puzzle, runner... — even if they don't say mobile. Ask questions before writing any code. Runs the one-command mobile game setup (check tools, copy templates, npm install, cap add android, build debug APK, install on device) in classic mode, or question-driven mode: ask up to 8 questions in chat, write game.json, run init.mjs --config (runner = supported, other 2D genres = experimental blank starter, unsupported = advice only with exit code 2). Idempotent — safe to re-run."
---

# mobile-game-init

One-command mobile game setup. This is the **single entry point** that takes you from an empty folder to a debug APK on a real phone.

> **Ask before coding — and finish only after `init.mjs` has run and the phone result has been reported.** For a new game idea, do **not** write game code, scaffold a web prototype, or install anything first: load this skill, ask the questions below in chat, and wait for the answers. Only then write `game.json` and run `init.mjs` (question-driven `--config` mode below; classic mode if the user only asked to set up a project / gave app id+name). Do not stop after scaffolding or after the APK build: you are finished only when `init.mjs` has run to completion **and** you have reported the phone result exactly as it reported it — installed on the authorized device (serial), or APK built at `android/app/build/outputs/apk/debug/app-debug.apk` with no authorized device connected. If `init.mjs` exits 2 (unsupported), reporting its advice and asking about a supported reframing is the finished outcome — no project was generated.

## Question-driven start (agent mode — preferred for a new idea)

When the user describes a game idea (or asks you to turn an idea into a project), **you (the agent) ask the questions in chat**, write `game.json` yourself, and run `init.mjs --config`. Ask at most **8 questions**; accept "not sure" on any of them (the stated default is used); re-ask when an answer is invalid (e.g. an unknown genre) instead of guessing.

| # | id | Ask | Choices / default for "not sure" |
|---|---|---|---|
| 1 | `idea` | Describe your game idea in one sentence | free text (default: an idea to be decided) |
| 2 | `genre` | What kind of game? (only `runner` is fully supported; other 2D genres get an experimental blank starter) | `runner, platformer, puzzle, shooter, racing, tower-defense, rpg, card, other` (default: `runner`) |
| 3 | `dimension` | 2D or 3D? | `2d, 3d` (default: `2d`) |
| 4 | `players` | Single-player, local same-device, or online multiplayer? | `single, local, online` (default: `single`) |
| 5 | `platform` | Which platform(s)? Several may be listed, comma-separated | `android, ios, web, desktop, console` — multi-select (default: `android`) |
| 6 | `enginePreference` | Any engine preference? (Phaser is the supported path here) | `phaser, unity, godot, threejs, native, no-preference` (default: `no-preference`) |
| 7 | `coreLoop` | What does the player do moment-to-moment, and how do they win/lose or progress? (asked only if a project will be generated) | free text (default: the genre's default loop) |
| 8 | `orientation` | Portrait or landscape on the phone? (asked only if a project will be generated) | `portrait, landscape` (default: `portrait`) |

Then:

1. Write `game.json` in the project folder (schema below — enums canonical lowercase, `platform` a list).
2. Run the **globally installed** `init.mjs` (install once with `npx skills add <this repo or elmochilyas/mobile-game-init-skills> -g`; from a pack checkout, substitute `<checkout>/skills` for `~/.agents/skills`):

   ```sh
   # Linux/macOS:
   node ~/.agents/skills/mobile-game-init/init.mjs --config game.json
   # Windows (PowerShell):
   node $env:USERPROFILE\.agents\skills\mobile-game-init\init.mjs --config game.json
   ```
3. Relay the outcome honestly:
   - **supported** (`genre: runner`): the full Phaser+Capacitor runner template was generated, plus `GAME.md` with the core loop.
   - **experimental** (any other 2D genre that fits): the **blank starter** was generated (title, pause, save, back button — **no runner gameplay**) plus `GAME.md`. Say so clearly.
   - **unsupported**: exit code **2**, nothing was generated — present the printed reason/advice and ask whether to reframe (e.g. 2D, single-device, Android) rather than claiming a project exists.
   - Platform note: if `android` is selected the Android project is generated; every other selected platform (iOS/web/desktop/console) is advice-only in phase 1 and appears in the printed advice / `GAME.md`.

Manual equivalent (same questions, same `game.json`; Linux/macOS paths shown — on Windows replace `~/.agents/skills` with `$env:USERPROFILE\.agents\skills`): `node ~/.agents/skills/mobile-game-init/interview.mjs --out game.json`, then `node ~/.agents/skills/mobile-game-init/init.mjs --config game.json`.

## Usage (classic command — unchanged)

Run inside your project folder, using the **globally installed** skill (`npx skills add <this repo or elmochilyas/mobile-game-init-skills> -g` once). No `--templates` is needed: `init.mjs` resolves the sibling `mobile-capacitor-scaffold/templates` (or `templates-blank/`) next to itself. From a pack checkout, substitute `<checkout>/skills` for `~/.agents/skills`.

```sh
# Linux/macOS:
node ~/.agents/skills/mobile-game-init/init.mjs --app-id com.yourname.mygame --app-name "My Game"
# Windows (PowerShell):
node $env:USERPROFILE\.agents\skills\mobile-game-init\init.mjs --app-id com.yourname.mygame --app-name "My Game"
```

Only pass `--templates` if you moved the scaffold skill; it points at the **scaffold** templates, never at a `templates` folder inside `mobile-game-init` (there is none):

```sh
node ~/.agents/skills/mobile-game-init/init.mjs \
  --templates ~/.agents/skills/mobile-capacitor-scaffold/templates \
  --app-id com.yourname.mygame \
  --app-name "My Game"
```

Question-driven: `node ~/.agents/skills/mobile-game-init/init.mjs --config game.json` (Windows: `$env:USERPROFILE\.agents\skills\mobile-game-init\init.mjs`).

## game.json schema

`--config` validates before generating anything. Invalid config → exit 1, nothing created. Unsupported (valid) config → exit 2, nothing created. App id/name precedence: explicit `--app-id`/`--app-name` flags > `game.json` > defaults (`com.example.mygame`, `My Mobile Game`).

Supported example — a runner (full template):

```json
{
  "version": 1,
  "idea": "Tap to jump over neon obstacles and grab coins in an endless runner",
  "appName": "Neon Runner",
  "appId": "com.example.neonrunner",
  "answers": {
    "genre": "runner",
    "dimension": "2d",
    "players": "single",
    "platform": ["android"],
    "enginePreference": "phaser",
    "coreLoop": "Tap or press Space to jump and double-jump, dodge obstacles, collect coins; speed rises over time and crashing ends the run.",
    "orientation": "portrait"
  }
}
```

Experimental example — a puzzle (blank starter, landscape, iOS advice-only):

```json
{
  "version": 1,
  "idea": "Swap colorful gems to match three or more and clear the garden board",
  "appName": "Gem Garden",
  "appId": "com.example.gemgarden",
  "answers": {
    "genre": "puzzle",
    "dimension": "2d",
    "players": "single",
    "platform": ["android", "ios"],
    "enginePreference": "no-preference",
    "coreLoop": "Swap adjacent gems to match three or more; cascades score combos and reaching the target score clears the level.",
    "orientation": "landscape"
  }
}
```

| Field | Required | Notes |
|---|---|---|
| `version` | no (=1) | Only version 1 exists |
| `idea` | yes | One sentence; used in `GAME.md` |
| `appName` / `appId` | no | `appId` must be reverse-domain when present |
| `answers.genre` | yes | `runner` is the only supported genre; other 2D genres are experimental |
| `answers.dimension` / `answers.players` | yes | `3d` / `online` are unsupported (advice only) |
| `answers.platform` | yes | List, multi-select; must include `android` to generate |
| `answers.enginePreference` | no (default `no-preference`) | Non-Phaser engines are advice-only |
| `answers.coreLoop` | no | Defaults per-genre in `GAME.md` when omitted |
| `answers.orientation` | no (default `portrait`) | Applied to the generated Android project (`android:screenOrientation` on MainActivity) and the web shell canvas/lock |

`GAME.md` is generated from `game.json` on `--config` runs. If you edited `GAME.md`, init **never overwrites it** — it writes `GAME.new.md` instead and tells you.

## What it does (all steps idempotent)

| Step | Action | Skip if |
|------|--------|---------|
| 0 | `--config` only: validate `game.json`, route with `rules.mjs` (unsupported exits 2, nothing generated) | No `--config` |
| 1 | Environment check — Node 24+, JDK 21, Android SDK 37, adb, sdkmanager | Already present |
| 2 | Scaffold — copy templates (never overwrites user files); `--config` also writes `GAME.md`/`GAME.new.md` | Files already exist |
| 3 | Replace `{{APP_ID}}` / `{{APP_NAME}}` placeholders | Already replaced |
| 4 | `npm install` | `node_modules/` exists |
| 5 | `npx cap add android` | `android/` exists |
| 5b | `--config` only: apply `orientation` to the Android manifest + web shell | No `--config` |
| 6 | `npm run build:android` — Vite build + cap sync + Gradle debug APK | — |
| 7 | `npm run test:device` — `adb install -r` | No phone connected |

Template set: default/no-config and supported use `mobile-capacitor-scaffold/templates/`; experimental uses `mobile-capacitor-scaffold/templates-blank/`. An explicit `--templates` always wins.

## Arguments

| Argument | Default | Description |
|----------|---------|-------------|
| `--config` | — | Path to `game.json` (question-driven mode) |
| `--app-id` | `com.example.mygame` (or `game.json`) | Reverse-domain bundle ID |
| `--app-name` | `My Mobile Game` (or `game.json`) | Display name |
| `--project` | current directory | Project root to scaffold into |
| `--templates` | Sibling `mobile-capacitor-scaffold/templates` next to the installed `init.mjs` (e.g. `~/.agents/skills/mobile-capacitor-scaffold/templates`) | Path to template directory; normally unnecessary |

## Requirements

- Node.js 24+ (required by @capacitor/cli 9.2.1)
- JDK 21 (Capacitor 9 builds)
- Android SDK 37 (`platforms;android-37`, `build-tools;37.0.0`, `ANDROID_HOME` set)
- `adb` and `sdkmanager` on PATH

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Project generated/built (supported or experimental) |
| 1 | Invalid `game.json`, missing tools, or a build step failed — nothing/incomplete per step logs |
| 2 | Valid config but unsupported idea — advice printed, nothing generated |

## Idempotent

Safe to re-run at any time. Already-completed steps are detected and skipped. Existing user files are never overwritten during template copy, and an edited `GAME.md` is preserved (see `GAME.new.md`).

## Next

After init completes, your project is ready. Call `mobile-performance` or `mobile-frame-timing` to optimize for 60 fps on cheap phones. Call `mobile-publish-prep` only if you intend to ship to app stores.

## Capabilities

Runs the full init workflow (check tools → scaffold → install → build → device test), in classic mode or question-driven `--config` mode (agent asks the questions in chat; `interview.mjs` is the manual equivalent).
