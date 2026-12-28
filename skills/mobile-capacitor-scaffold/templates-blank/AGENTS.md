# {{APP_NAME}} — agent notes

For any mobile game development task, load the `mobile-game-router` skill first and follow the skill it points to.

## One-command setup

Type `/init-mobile-game` in your agent chat, or say:

> "set up my mobile game"

This runs: env check → scaffold → build → device test → optional performance/publish prep.

## Local build & test (no publishing unless you call `mobile-publish-prep`)

- Verify env: `node scripts/check-mobile-tools.js`
- Replace placeholders: `node scripts/scaffold.js --app-id {{APP_ID}} --app-name "{{APP_NAME}}"`
- Build web + sync + debug APK: `npm run build:android`
- Install on phone: `npm run test:device`
- Env: JDK 21 (`JAVA_HOME`), Android SDK 37 (`ANDROID_HOME`)

App ID: {{APP_ID}}
Web dir: dist/

## Skills available in this project

| Skill | Purpose |
|---|---|
| `mobile-game-router` | Entry point — always run first |
| `mobile-env-setup` | Node 24+, JDK 21, Android SDK 37 |
| `mobile-capacitor-scaffold` | Templates + scaffold (already applied) |
| `mobile-android-build` | Debug APK / release AAB-APK |
| `mobile-device-test` | Install APK on phone |
| `mobile-asset-pipeline` | Blender → glTF → `www/assets/` |
| `mobile-performance` | Profile FPS, hit 60 fps targets |
| `mobile-frame-timing` | CDP frame-timing pass/fail |
| `mobile-publish-prep` | Signing, versioning, store metadata (optional) |

## Blank starter note

This project was generated from the experimental blank starter (`templates-blank/`): `www/main.js` has a title scene, pause/save, and the Android back button — and no gameplay yet. See `GAME.md` for the intended core loop.

## Philosophy

- Build and test first. Publishing is optional.
- No app store account needed until you're ready to ship.
- Targets 60 fps on low-end Android phones.
