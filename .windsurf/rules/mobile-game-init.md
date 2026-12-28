# Mobile Game Init

## Description
One-command mobile game setup for Capacitor + Phaser web games, with question-first handling for any game idea (including 3D, online, browser/web, desktop, and console ideas).

## Rules
- Use `/init-mobile-game` when installed, or when the user says "init mobile game", "set up my mobile game", "create a mobile game", "new mobile game", or describes any new game idea. Load the `mobile-game-router` skill, then `mobile-game-init`.
- For a new game idea, do not write code or scaffold first: infer the setup, confirm, write `game.json`, then run `init.mjs --config game.json`. Unsupported ideas (3D, online multiplayer, non-Android, etc.) exit 2 with advice and generate nothing — never build a web substitute.
- Only for direct setup with an app id/name, run `mobile-game-init/init.mjs`:
  - **If installed locally**: `node skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"`
  - **If installed globally** (Linux/macOS): `node ~/.agents/skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"`
  - **If installed globally** (Windows): `node %USERPROFILE%\.agents\skills\mobile-game-init\init.mjs --app-id com.your.mygame --app-name "My Game"`
- `mobile-game-router` is always the entry point for game dev tasks.
- Skill pack: `elmochilyas/mobile-game-init-skills`
- Install: `npx skills add elmochilyas/mobile-game-init-skills -g -y`, then `node ~/.agents/skills/mobile-game-init/install-commands.mjs` to write `/init-mobile-game` (Windows: `%USERPROFILE%\.agents\skills\...`). Windsurf/Devin Desktop uses the explicit `init-mobile-game` skill wrapper at `~/.agents/skills/init-mobile-game/SKILL.md`.

## One-command workflow
For a new idea: load the explicit `init-mobile-game` skill (question-driven flow). For a direct setup: `node skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"`

## Skills
`mobile-game-router`, `mobile-game-init`, `mobile-env-setup`, `mobile-capacitor-scaffold`, `mobile-android-build`, `mobile-device-test`, `mobile-asset-pipeline`, `mobile-performance`, `mobile-frame-timing`, `mobile-publish-prep`
