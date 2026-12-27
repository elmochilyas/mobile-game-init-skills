# Mobile Game Init — cross-agent instructions

## One-command setup

When the user says any of these:
- "init mobile game"
- "set up my mobile game"
- "create a mobile game"
- "new mobile game"

Load the `mobile-game-router` skill from the `elmochilyas/mobile-game-init-skills` skill pack, then run the one-command setup:

1. **Environment** — verify Node 24+, JDK 21, Android SDK 37 (`node scripts/check-mobile-tools.js`)
2. **Scaffold** — copy templates, replace `{{APP_ID}}/{{APP_NAME}}`, `npm install`
3. **Build** — `npm run build:android` → debug APK
4. **Device test** — `npm run test:device` (skipped gracefully if no phone)
5. **Optional** — frame timing, performance tuning, publish prep

## Install the skill pack

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
```

## Available skills

`mobile-game-router`, `mobile-env-setup`, `mobile-capacitor-scaffold`, `mobile-android-build`, `mobile-device-test`, `mobile-asset-pipeline`, `mobile-performance`, `mobile-frame-timing`, `mobile-publish-prep`

## Always run first

`mobile-game-router` is the entry point for any mobile game development task.
