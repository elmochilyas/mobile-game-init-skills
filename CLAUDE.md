# mobile-game-init-skills

One-command mobile game setup for Capacitor + web games. Works with any agent that reads SKILL.md / AGENTS.md.

## One-command setup

When the user says any of these:

- "init mobile game"
- "set up my mobile game"
- "create a mobile game"
- "new mobile game"

Load the `mobile-game-router` skill. This runs:

1. **Environment** — Node 24+, JDK 21, Android SDK 37 (checked via `node scripts/check-mobile-tools.js`)
2. **Scaffold** — templates copied, `{{APP_ID}}/{{APP_NAME}}` replaced, `npm install`
3. **Build** — `npm run build:android` → debug APK
4. **Device test** — `npm run test:device` (skipped if no phone connected)
5. **Optional** — frame timing, performance tuning, publish prep

## Install the skill pack

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
```

Then in your project, load the `mobile-game-router` skill for any mobile game task.

## Available skills

`mobile-game-router`, `mobile-env-setup`, `mobile-capacitor-scaffold`, `mobile-android-build`, `mobile-device-test`, `mobile-asset-pipeline`, `mobile-performance`, `mobile-frame-timing`, `mobile-publish-prep`

## OpenCode users

Type `/init-mobile-game` in your agent chat for the guided slash-command flow.
