# mobile-game-init-skills

One-command mobile game setup for Capacitor + web games. Works with any agent that reads SKILL.md / AGENTS.md — including for 3D, online multiplayer, browser/web, desktop, iOS, and console game ideas, which are handled with advice instead of a substitute project.

## One-command setup

Type `/init-mobile-game` (after running the command installer), or when the user says any of these:

- "init mobile game"
- "set up my mobile game"
- "create a mobile game"
- "new mobile game"

For a new game idea, load `mobile-game-router`, then `mobile-game-init`, and follow the question-driven flow (ask/confirm before writing code → `game.json` → `init.mjs --config game.json`). For a classic direct setup with app id/name, run `mobile-game-init/init.mjs`:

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

It checks tools, scaffolds templates, installs dependencies, adds Android, builds the debug APK, and installs on a connected phone. All steps are idempotent.

> With `init.mjs --config`, `appName` "My Mobile Game" and `appId` "com.example.mygame" in `game.json` are treated as placeholders - init derives `appName`/`appId` from your idea and logs the derivation. Set real values in `game.json` or pass `--app-id`/`--app-name` to override.

## Install the skill pack

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
node ~/.agents/skills/mobile-game-init/install-commands.mjs
```

Windows: `node $env:USERPROFILE\.agents\skills\mobile-game-init\install-commands.mjs`. The installer writes `/init-mobile-game` for OpenCode, Claude Code, and Gemini CLI, plus an explicit `init-mobile-game` skill wrapper for Copilot CLI, Cursor, and Codex (Codex invokes it as `$init-mobile-game` or `/skills`; it has no custom slash commands). Options: `--dry-run`, `--agents <list>`, `--home <dir>`, `--project <dir>`.

Then in your project, load the `mobile-game-router` skill for any game idea or mobile game task.

## Available skills

`mobile-game-router`, `mobile-game-init`, `mobile-env-setup`, `mobile-capacitor-scaffold`, `mobile-android-build`, `mobile-device-test`, `mobile-asset-pipeline`, `mobile-performance`, `mobile-frame-timing`, `mobile-publish-prep`

## Explicit command

Type `/init-mobile-game` in your agent chat for the guided question-first flow (or the classic direct setup when you give an app id and name). If it is not recognized, run `node ~/.agents/skills/mobile-game-init/install-commands.mjs` and restart/reload the agent. On Codex use `$init-mobile-game` or `/skills`.
