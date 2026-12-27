# mobile-game-init-skills — agent notes

For any mobile game development task, load the `mobile-game-router` skill first and follow the skill it points to.

## One-command setup

Say any of these:

- "init mobile game"
- "set up my mobile game"
- "create a mobile game"
- "new mobile game"

Load `mobile-game-router`, then run `mobile-game-init/init.mjs`:

**If installed locally** (skill pack in your project):
```sh
node skills/mobile-game-init/init.mjs --app-id com.yourname.mygame --app-name "My Game"
```

**If installed globally** (via `npx skills add -g`):
```sh
# Linux/macOS:
node ~/.agents/skills/elmochilyas/mobile-game-init-skills/skills/mobile-game-init/init.mjs --app-id com.yourname.mygame --app-name "My Game"

# Windows:
node %USERPROFILE%\.agents\skills\elmochilyas\mobile-game-init-skills\skills\mobile-game-init/init.mjs --app-id com.yourname.mygame --app-name "My Game"
```

It checks tools, scaffolds templates, installs dependencies, adds Android, builds the debug APK, and installs on a connected phone. All steps are idempotent — safe to re-run.

## Install the skill pack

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
| `mobile-game-init` | One-command setup (init.mjs) |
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
- One-command init: `node skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"`
- Build: `npm run build:android`
- Install on phone: `npm run test:device`

App ID: `com.example.mygame` (replace via init.mjs)
Web dir: `dist/`
