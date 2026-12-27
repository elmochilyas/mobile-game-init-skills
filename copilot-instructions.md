# GitHub Copilot instructions — mobile-game-init-skills

## One-command setup

When the user says "init mobile game", "set up my mobile game", "create a mobile game", or "new mobile game":

1. Load the `mobile-game-router` skill from `elmochilyas/mobile-game-init-skills`
2. Run `mobile-game-init/init.mjs`:

**If installed locally** (skill pack in your project):
```sh
node skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"
```

**If installed globally** (via `npx skills add -g`):
```sh
# Linux/macOS:
node ~/.agents/skills/elmochilyas/mobile-game-init-skills/skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"

# Windows:
node %USERPROFILE%\.agents\skills\elmochilyas\mobile-game-init-skills\skills\mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"
```

## Install

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
```

## Skills

`mobile-game-router` (entry point), `mobile-game-init`, `mobile-env-setup`, `mobile-capacitor-scaffold`, `mobile-android-build`, `mobile-device-test`, `mobile-asset-pipeline`, `mobile-performance`, `mobile-frame-timing`, `mobile-publish-prep`

## Key commands

- `node skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"` — one-command setup
- `npm run build:android` — build debug APK
- `npm run test:device` — install on phone
