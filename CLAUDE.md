# mobile-game-init-skills

One-command mobile game setup for Capacitor + web games. Works with any agent that reads SKILL.md / AGENTS.md.

## One-command setup

When the user says any of these:

- "init mobile game"
- "set up my mobile game"
- "create a mobile game"
- "new mobile game"

Load the `mobile-game-router` skill, then run `mobile-game-init/init.mjs`:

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

> With `init.mjs --config`, `appName` "My Mobile Game" and `appId` "com.example.mygame" in `game.json` are treated as placeholders — init derives `appName`/`appId` from your idea and logs the derivation. Set real values in `game.json` or pass `--app-id`/`--app-name` to override.

## Install the skill pack

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
```

Then in your project, load the `mobile-game-router` skill for any mobile game task.

## Available skills

`mobile-game-router`, `mobile-game-init`, `mobile-env-setup`, `mobile-capacitor-scaffold`, `mobile-android-build`, `mobile-device-test`, `mobile-asset-pipeline`, `mobile-performance`, `mobile-frame-timing`, `mobile-publish-prep`

## OpenCode users

Type `/init-mobile-game` in your agent chat for the guided slash-command flow.
