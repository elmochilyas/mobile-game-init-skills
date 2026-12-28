# GitHub Copilot instructions — mobile-game-init-skills

## One-command setup

Use `/init-mobile-game` when installed, or when the user says "init mobile game", "set up my mobile game", "create a mobile game", or "new mobile game". Any game idea is in scope — including 3D, online multiplayer, browser/web, desktop, iOS, and console ideas; handle unsupported ideas by asking/confirming and letting `init.mjs --config` exit 2 with advice (nothing generated), never by building a web substitute.

1. Load the `mobile-game-router` skill from `elmochilyas/mobile-game-init-skills`, then `mobile-game-init`.
2. For a new game idea, follow the question-driven flow: ask/confirm before writing code, write `game.json`, then run `init.mjs --config game.json`. Only for a direct setup with app id/name, run `mobile-game-init/init.mjs`:

**If installed locally** (skill pack in your project):
```sh
node skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"
```

**If installed globally** (via `npx skills add -g`):
```sh
# Linux/macOS:
node ~/.agents/skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"

# Windows:
node %USERPROFILE%\.agents\skills\mobile-game-init\init.mjs --app-id com.your.mygame --app-name "My Game"
```

## Install

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
node ~/.agents/skills/mobile-game-init/install-commands.mjs
```

Windows: `node $env:USERPROFILE\.agents\skills\mobile-game-init\install-commands.mjs`. Copilot CLI and Cursor invoke the explicit wrapper as `/init-mobile-game`; Codex uses `$init-mobile-game` or `/skills` (no custom slash commands). OpenCode, Claude Code, and Gemini CLI get native command files.

## Skills

`mobile-game-router` (entry point), `mobile-game-init`, `mobile-env-setup`, `mobile-capacitor-scaffold`, `mobile-android-build`, `mobile-device-test`, `mobile-asset-pipeline`, `mobile-performance`, `mobile-frame-timing`, `mobile-publish-prep`

## Key commands

- `node skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"` — one-command setup
- `npm run build:android` — build debug APK
- `npm run test:device` — install on phone
