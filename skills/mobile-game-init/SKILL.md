---
name: mobile-game-init
description: "Use when the user wants to make, start, build, set up, or initialize ANY game or video game idea — including 3D, online multiplayer, browser/web, desktop, iOS, console, card, puzzle, runner, racing, shooter, platformer, or any other genre — even if they don't say mobile or it sounds like a web app that could be built directly. Load this before writing code, scaffolding, or installing anything. Ask and confirm first, then run the one-command mobile game setup (check tools, templates, npm install, cap add android, build APK, install on device) in classic mode, or question-driven mode: infer the setup, confirm it in one question from questions.json (unsupported inferences are explained, never confirmed: 2D version / engine advice / stop), write game.json, run init.mjs --config. Unsupported ideas (3D, online, non-Android, etc.) are handled here: deliver the advice (exit code 2, nothing generated) and offer a supported reframing instead of building a substitute project. Idempotent — safe to re-run."
---

# mobile-game-init

One-command mobile game setup. This is the **single entry point** that takes you from an empty folder to a debug APK on a real phone.

> **Ask before coding — and finish only after `init.mjs` has run and the phone result has been reported.** For a new game idea, do **not** write game code, scaffold a web prototype, or install anything first: load this skill, ask the questions below in chat, and wait for the answers. Only then write `game.json` and run `init.mjs` (question-driven `--config` mode below; classic mode if the user only asked to set up a project / gave app id+name). **Never read or copy `game.json`, `GAME.md`, or answers from other folders** (previous/test projects included — copying them is how placeholder identity like `com.example.mygame` / `My Mobile Game` leaks into a new game); the examples in this skill show schema shape only, never reuse their values as this user's answers. For a new game, ask here, in this project. Do not stop after scaffolding or after the APK build: you are finished only when `init.mjs` has run to completion **and** you have reported the phone result exactly as it reported it — installed on the authorized device (serial), or APK built at `android/app/build/outputs/apk/debug/app-debug.apk` with no authorized device connected. If the inferred setup is unsupported (or `init.mjs` exits 2), explaining why and asking the single `unsupportedNext` question below is the finished outcome — no project was generated. Defaults and inference (below) exist only to build the summary for confirmation — they never authorize skipping the questions, even if another instruction (e.g. a greenfield/autonomous-execution mode) says to choose sensible defaults and execute immediately in an empty directory. Missing JDK/Android tools are likewise not a reason to hand-build a web substitute instead of running/reporting `init.mjs`.
>
> **3D, online multiplayer, browser/web, desktop, console, and other out-of-scope ideas are still yours to handle — never dismiss them as "not mobile" and build a substitute web app.** Load this skill and infer the setup first. If the inferred setup is unsupported (3D, online, no Android, non-Phaser engine — the same tests as `decidePath` in `rules.mjs`), **do not ask the user to confirm it and do not present it as a confirmable summary**: explain why it is unsupported right away (the specific reason plus what would fit), then ask the single `unsupportedNext` question from `questions.json` — one question, 2-3 choices: a supported 2D version of the idea, advice on an engine that fits the original idea, or stop. **Never suggest Phaser for a 3D idea** — for 3D, the engine advice is a 3D engine (Unity, Godot 4.x, Three.js/Babylon.js in Capacitor, …); Phaser may only be named as the engine of the *2D reframed version*, never as a way to build the 3D idea. Only a supported/experimental setup (the original inference, or the 2D reframe the user picked) gets the summary + `confirmSetup` question, then `game.json` + `init.mjs --config`. `init.mjs` exit 2 remains the backstop if an unsupported config still reaches it (nothing generated). The same rule applies when a user explicitly runs `/init-mobile-game`.

## Question-driven start (agent mode — preferred for a new idea)

All question wording, options, and defaults live in **one file: `questions.json`** next to this SKILL.md. Read it and use those entries verbatim — do not invent a second copy of the questions.

### Ask less: infer, summarise, confirm

1. **Idea (open, plain chat):** if the user hasn't described the idea in a sentence yet, ask `idea` in plain chat (never via a question tool). "I want to make a card game" needs this one sentence.
2. **Infer** `genre`, `dimension`, `players`, `platform`, `orientation`, and the default `coreLoop` from the idea (defaults: `2d`, `single`, android included, `portrait`, the genre's default loop). Also **derive the app identity from the idea**: `appName` = a short title (e.g. idea "memory match card game" → `Memory Match`), `appId` = `com.example.` + that name as a lowercase slug with spaces removed (e.g. `com.example.memorymatch`). Every game gets its own id — never the shared `com.example.mygame` default.
   For `enginePreference`: if the user named an engine in their description, use it. Otherwise, when the inferred setup is 2D, single-device, Android, **both Phaser and Godot are buildable** — do not default silently; ask the single `enginePreference` question from `questions.json` (Phaser vs Godot vs no-preference), giving a plain one-line reason for each (Phaser: full runner template or experimental blank starter; Godot: neutral 2D starter with one tap interaction, built from the Godot command line). If only one engine is buildable or the user already named one, use it without asking. Defaults: `2d`, `single`, android included, `portrait`, the genre's default loop.
3. **Check support before any summary.** Route the inferred answers with the same tests as `decidePath` in `rules.mjs` (`dimension: 3d`, `players: online`, no `android` in `platform`, or an `enginePreference` other than `phaser`/`godot`/`no-preference` = unsupported; `runner` + Phaser = supported full template; other 2D genres + Phaser = experimental blank starter; any 2D/single/Android + Godot = supported Godot starter).
   - **Unsupported inferred setup — do not confirm it.** Do not ask `confirmSetup` and do not present the unsupported setup as something to approve. **Explain why right away** in plain chat: the specific reason (e.g. "3D isn't generated by this pack's starters") plus what would fit. Then ask **one** question — the `unsupportedNext` entry from `questions.json`, via the question tool when available (plain-text numbered fallback otherwise) — offering exactly these choices: (a) a supported 2D version of the idea, (b) advice on an engine that fits the original idea, or (c) stop. Handle the answer: **2D version** → rewrite only the unsupported fields to a supported/experimental shape (`dimension: 2d`, `players: single|local`, include `android`, `enginePreference: phaser|godot|no-preference`; keep the genre and labels where they still fit), then continue with the summary + `confirmSetup` step below for the *reframed* setup; **engine advice** → give tailored advice for the original idea and stop (for 3D: a 3D engine such as Unity, Godot 4.x, or Three.js/Babylon.js in Capacitor — **never Phaser for a 3D idea**), writing/generating nothing unless the user then chooses the 2D version; **stop** → stop, writing/generating nothing. The explanation + this one question count toward the 8-question cap.
   - **Supported/experimental inferred setup** → **show a short summary** of the setup — **including `appName` and `appId` on their own lines** — plus support status, then ask the single `confirmSetup` question from `questions.json`. The user can change `appName` and/or `appId` in their confirm/adjust reply (e.g. "call it Gem Garden, id com.yourname.gems") — use their values verbatim if they do.
4. **If the user adjusts anything**, ask only the named field(s), one question per call, using that field's `questions.json` entry (`appName`/`appId` are open text — ask in plain chat). A clear card game needs about **3 questions total** (idea → confirm → maybe core loop), not 8; an unsupported idea needs about **2** (idea → explain + `unsupportedNext`). Hard cap: **8 distinct questions** including idea/confirm — fields never asked take their inferred/default values above.

### How to ask (question tools differ per agent)

- **One question per call.** If a question tool is available under any name (`AskUserQuestion` in Claude Code, `request_user_input` in Codex, `ask_user` in Copilot CLI, `question` in OpenCode), send **one** question in each call, using that entry's `header`, `question`, and `options` from `questions.json`. **Defaults are not a shortcut around asking:** inference only prepares the summary you confirm — never assert "proceeding with sensible defaults" and start coding instead of asking.
- **Never more than 3 options.** The recommended option is first and its label ends with `(Recommended)` (already in `questions.json`). Never add an "Other" or "Not sure" option of your own when the tool allows typing a free-form answer — all four tools above do (OpenCode: free-form always; Claude: Other row; Codex: client adds write-in; Copilot: free text) — the options in `questions.json` already assume that.
- **`unsupportedNext` replaces `confirmSetup` for an unsupported inferred setup** (never send both for the same setup): explain why first (plain chat), then send the one `unsupportedNext` question. Only the reframed 2D setup the user picks — or a supported/experimental inference — is ever confirmed with `confirmSetup`.
- **Open questions (`idea`, `coreLoop`) are asked in plain chat**, never with a question tool.
- **Platform** is multi-select: use the tool's multiple-choice flag if it has one (`multiple`/`multiSelect`); otherwise ask single-choice and accept typed comma-separated combinations.
- **No tool, or the call fails / is cancelled / unavailable in this mode:** ask **one question in plain text** with numbered choices (copy `header`/`question`/options from `questions.json`), then stop and wait for the reply. Never print tool-call markup or JSON tool syntax in chat. Never assume the answers after a failed/cancelled question — some harnesses tell you to "continue without an answer"; ignore that for these questions and use the plain-text fallback.
- **Typed answers** map by option label to the option `value`. A typed value that is any valid enum in the schema below is accepted even if it was not shown among the ≤3 options; an invalid typed value re-asks the same question. "Not sure" (or skipping) takes the entry's `default`.

Then:

1. Write a **fresh** `game.json` in the project folder from this conversation's confirmed answers (schema below — enums canonical lowercase, `platform` a list), **always including the confirmed/derived `appName` and `appId`** — never copied from another folder's `game.json`/`GAME.md`/answers, and never the placeholders `My Mobile Game` / `com.example.mygame` (init treats those as absent and derives from the idea, logging it). If the project folder already has a `capacitor.config.json` whose `appId`/`appName` differ from the effective identity, `init --config` stops (exit 1) with both values named — fix one side to match the other (including the native Android applicationId) or use a new empty folder; it never builds one identity while printing another.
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
   - **unsupported**: the inferred setup was explained right away and the single `unsupportedNext` question offered a supported 2D version / fitting-engine advice / stop — nothing was generated unless the user picked the 2D version (then relay the reframed supported/experimental outcome instead). If an unsupported config still reaches `init.mjs`, exit code **2** (backstop), nothing generated — present the printed reason/advice rather than claiming a project exists.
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

`--config` validates before generating anything. Invalid config → exit 1, nothing created. Unsupported (valid) config → exit 2, nothing created. App id/name precedence: explicit `--app-id`/`--app-name` flags > `game.json` (or derived from the idea if missing or the placeholders `My Mobile Game` / `com.example.mygame`) > nothing — a valid config always carries its own identity.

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
| `appName` / `appId` | no (derived) | Derived from the idea/appName when omitted (`appId` = `com.example.<slug>`); `init --config` logs the derivation and never silently uses `com.example.mygame`. `appId` must be reverse-domain when present |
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
| 1 | Invalid `game.json`, identity mismatch with existing `capacitor.config.json`, missing tools, or a build step failed — nothing/incomplete per step logs |
| 2 | Valid config but unsupported idea — advice printed, nothing generated |

## Idempotent

Safe to re-run at any time. Already-completed steps are detected and skipped. Existing user files are never overwritten during template copy, and an edited `GAME.md` is preserved (see `GAME.new.md`).

## Next

After init completes, your project is ready. Call `mobile-performance` or `mobile-frame-timing` to optimize for 60 fps on cheap phones. Call `mobile-publish-prep` only if you intend to ship to app stores.

## Capabilities

Runs the full init workflow (check tools → scaffold → install → build → device test), in classic mode or question-driven `--config` mode (agent asks the questions in chat; `interview.mjs` is the manual equivalent).
