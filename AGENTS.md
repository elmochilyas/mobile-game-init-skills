# mobile-game-init-skills — agent notes

For any mobile game development task, load the `mobile-game-router` skill first and follow the skill it points to.

## One-command setup

When you say any of these:

- "init mobile game"
- "set up my mobile game"
- "create a mobile game"
- "new mobile game"

Load the `mobile-game-router` skill and run the onboarding:

| Step | What happens |
|---|---|
| 1 | Environment check — Node 24+, JDK 21, Android SDK 37 (`node scripts/check-mobile-tools.js`) |
| 2 | Scaffold — copy templates, replace `{{APP_ID}}/{{APP_NAME}}`, `npm install` |
| 3 | Build — `npm run build:android` → debug APK |
| 4 | Device test — `npm run test:device` (skipped gracefully if no phone) |
| 5+ | Optional: frame timing, performance tuning, publish prep |

## Skills available (install once)

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
```

Then add to your project's `AGENTS.md`:

```
For any mobile game development task, load the `mobile-game-router` skill first.
```

## Skill reference

| Skill | Purpose |
|---|---|
| `mobile-game-router` | Entry point — always run first |
| `mobile-env-setup` | Node 24+, JDK 21, Android SDK 37 |
| `mobile-capacitor-scaffold` | Templates + scaffold |
| `mobile-android-build` | Debug APK / release AAB-APK |
| `mobile-device-test` | Install APK on phone |
| `mobile-asset-pipeline` | Blender → glTF → `www/assets/` |
| `mobile-performance` | Profile FPS, hit 60 fps targets |
| `mobile-frame-timing` | CDP frame-timing pass/fail |
| `mobile-publish-prep` | Signing, versioning, store metadata (optional) |

## Local build & test (no publishing unless you call `mobile-publish-prep`)

- Verify env: `node scripts/check-mobile-tools.js`
- Scaffold: `node scripts/scaffold.js --app-id com.yourname.mygame --app-name "My Game"`
- Build: `npm run build:android`
- Install on phone: `npm run test:device`

App ID: `com.example.mygame` (replace via scaffold)
Web dir: `dist/`
