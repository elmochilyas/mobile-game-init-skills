# Architecture — mobile-game-init-skills

One page: how a game idea becomes a debug APK on a phone.

## Flow (one page)

```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐      ┌─────────────┐
│   agent     │      │  game.json   │    rules.mjs      │  templates/   │
│  (chat)     │ ──→  │  (validated) │ ──→   decidePath   │  → main.js   │
└─────────────┘      └──────────────┘      └─────────────┘      └─────────────┘
       │                          │                   │                   │
       │                          ▼                   ▼                   ▼
       │                   idea/identity        supported / experimental   │
       │                                    /   unsupported               │
       │                                          ▼                      │
       │                                 nothing generated (exit 2)      │
       ▼                          │                                         ▼
questions.json              scaffold → replace {{APP_ID}}/{{APP_NAME}}   applyOrientation →
(10 questions, header ≤12,   never overwrites         orientation in            build:
recommended-first, max 3    user files)              AndroidManifest + web shell     npm run build:android
options each)                                             lock                                      → debug APK
                                                                                              → adb install -r (if phone)
```

### Step 0 — Questions (`questions.json`)

Single source of truth for question wording, options, and defaults:

| Question | Type | Default | Max options shown |
|---|---|---|---|
| `idea` | open (plain chat) | "A mobile game (idea to be decided)" | — |
| `confirmSetup` | choice | "Use this setup (Recommended)" | 2 |
| `unsupportedNext` | choice | "2D version (Recommended)" | 3 |
| `genre` | choice | `runner` | 3 |
| `dimension` | choice | `2d` | 2 |
| `players` | choice | `single` | 3 |
| `platform` | multi (comma-separated) | `["android"]` | 3 |
| `enginePreference` | choice | `no-preference` | 2 |
| `coreLoop` | open (plain chat) | genre default loop | — |
| `orientation` | choice | `portrait` | 2 |

Hard cap: 8 distinct questions per interview. Typed answers accept every valid enum value even when not shown among the ≤3 options; "not sure" takes the stated default. Open questions (`idea`, `coreLoop`) are asked in plain chat, never via a question tool. An unsupported inferred setup is never confirmed with `confirmSetup`: it is explained right away, then the single `unsupportedNext` question offers a supported 2D version, advice on an engine that fits (never Phaser for a 3D idea), or stop.

### Step 1 — game.json (validated)

`skills/mobile-game-init/validate-config.mjs` normalizes + validates:

- `idea` (required, ≤280 chars)
- `appName` / `appId` (optional; derived from the idea when omitted — `appName` = first two meaningful words title-cased; `appId` = `com.example.<slug>`). Never the shared `com.example.mygame` default.
- `answers.*` enums canonicalized lowercase; `platform` is a list (multi-select)
- Invalid → exit 1, nothing created

### Step 2 — rules.mjs (`decidePath`)

Pure deterministic routing (no I/O, no randomness, no dates). First match wins:

1. missing/invalid answer → unsupported (advice only)
2. `dimension: 3d` → unsupported
3. `players: online` → unsupported
4. `android` not selected → unsupported
5. engine not `phaser`/`no-preference` → unsupported
6. `genre: runner` → supported (full runner template)
7. other 2D genre → experimental (blank starter: title/pause/save/back button, no gameplay)

### Step 3 — Templates (`init.mjs --config` → scaffold)

- `templates/` — supported runner template (also used by classic no-config command)
- `templates-blank/` — experimental blank starter (selected automatically for experimental configs)
- `{{APP_ID}}` / `{{APP_NAME}}` replaced in `capacitor.config.json`, `package.json`, `AGENTS.md`, `www/index.html`
- Existing user files never overwritten; edited `GAME.md` is preserved (writes `GAME.new.md` instead)
- `GAME.md` generated from `game.json` + decision (core loop, support status, answers, advice)
- Orientation applied to `AndroidManifest.xml` (`android:screenOrientation`) and `www/main.js` canvas size + lock

### Step 4 — Build

`npm run build:android` → Vite build → `cap sync android` → Gradle debug APK at `android/app/build/outputs/apk/debug/app-debug.apk`

### Step 5 — Device test

`npm run test:device` → `adb install -r` (only if an authorized Android device is connected)

### Exit codes

| Code | Meaning |
|---|---|
| 0 | Generated/built (supported or experimental) |
| 1 | Invalid `game.json`, identity mismatch with existing `capacitor.config.json`, missing tools, or build failure |
| 2 | Valid config but unsupported idea — advice printed, nothing generated |

### Classic mode (no `--config`)

`init.mjs --app-id … --app-name …` runs the same 7 steps without the question-driven gate. Template set is always `templates/`.

### Explicit command (`/init-mobile-game`)

`skills/mobile-game-init/install-commands.mjs` installs an explicit trigger that loads `mobile-game-init` and routes any game idea through the question-driven flow above (unsupported ideas still exit 2 with advice and generate nothing):

- OpenCode: `~/.config/opencode/commands/init-mobile-game.md` (`$ARGUMENTS`)
- Claude Code: `~/.claude/commands/init-mobile-game.md` (`$ARGUMENTS`)
- Gemini CLI: `~/.gemini/commands/init-mobile-game.toml` (`{{args}}`)
- Copilot CLI / Cursor / Codex: `~/.agents/skills/init-mobile-game/SKILL.md` explicit-invocation skill wrapper (Codex has no custom slash commands; invoke as `$init-mobile-game` or `/skills`)

The installer is idempotent, backs up differing files (`.bak`, `.bak.1`, …), and accepts `--dry-run`, `--home <dir>`, `--agents <list|all>`, and `--project <dir>` for project-local copies (`.opencode/commands`, `.claude/commands`, `.gemini/commands`, `.agents/skills/init-mobile-game`). `.opencode/commands/init-mobile-game.md` in this repo is generated from the same template (tested for drift).
