# GitHub Copilot instructions — mobile-game-init-skills

## One-command setup

When the user says "init mobile game", "set up my mobile game", "create a mobile game", or "new mobile game":

1. Load the `mobile-game-router` skill from `elmochilyas/mobile-game-init-skills`
2. Run the one-command workflow: env check → scaffold → build → device test

## Install

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
```

## Skills

`mobile-game-router` (entry point), `mobile-env-setup`, `mobile-capacitor-scaffold`, `mobile-android-build`, `mobile-device-test`, `mobile-asset-pipeline`, `mobile-performance`, `mobile-frame-timing`, `mobile-publish-prep`

## Key commands

- `node scripts/check-mobile-tools.js` — verify toolchain
- `node scripts/scaffold.js --app-id com.your.mygame --app-name "My Game"` — scaffold
- `npm run build:android` — build debug APK
- `npm run test:device` — install on phone
