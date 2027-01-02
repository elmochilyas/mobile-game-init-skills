# mobile-game-init-skills — agent notes

For any new game idea or game development task — including 3D, online multiplayer, browser/web, desktop, iOS, and console ideas — load the `mobile-game-router` skill first and follow the skill it points to. Unsupported ideas are handled by `mobile-game-init` (question-driven flow, then `init.mjs --config` exits 2 with advice and generates nothing) — never skip the skill or build a substitute web project.

## One-command setup

Type `/init-mobile-game` (after running `node ~/.agents/skills/mobile-game-init/install-commands.mjs`), or say any of these:

- "init mobile game"
- "set up my mobile game"
- "create a mobile game"
- "new mobile game"

For a new game idea, load `mobile-game-init` and follow its question-driven flow (ask/confirm before writing code, write `game.json`, run `init.mjs --config game.json`). If you only want the classic direct setup with an app id/name, load `mobile-game-router`, then run `mobile-game-init/init.mjs`:

**If installed locally** (skill pack in your project):
```sh
node skills/mobile-game-init/init.mjs --app-id com.yourname.mygame --app-name "My Game"
```

**If installed globally** (via `npx skills add -g`):
```sh
# Linux/macOS:
node ~/.agents/skills/mobile-game-init/init.mjs --app-id com.yourname.mygame --app-name "My Game"

# Windows:
node %USERPROFILE%\.agents\skills\mobile-game-init\init.mjs --app-id com.yourname.mygame --app-name "My Game"
```

It checks tools, scaffolds templates, installs dependencies, adds Android, builds the debug APK, and installs on a connected phone. All steps are idempotent — safe to re-run.

## Install the skill pack

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
node ~/.agents/skills/mobile-game-init/install-commands.mjs
```

Windows: `node $env:USERPROFILE\.agents\skills\mobile-game-init\install-commands.mjs`. This installs `/init-mobile-game` for OpenCode, Claude Code, and Gemini CLI, and an explicit `init-mobile-game` skill wrapper for Copilot CLI, Cursor, and Codex (Codex invokes it as `$init-mobile-game` or `/skills` — it has no custom slash commands). Options: `--dry-run`, `--agents <list>`, `--home <dir>`, `--project <dir>`.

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
| `mobile-godot` | Godot 4.8: CLI create/build/export/test/deploy; optional pinned `godot-mcp` for scenes/nodes/scripts/run/errors |

## Local build & test (no publishing unless you call `mobile-publish-prep`)

- Verify env: `node scripts/check-mobile-tools.js`
- One-command init: `node skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"`
- Build: `npm run build:android`
- Install on phone: `npm run test:device`

App ID: derived from your game idea in `game.json` (never silently `com.example.mygame`); pass `--app-id`/`--app-name` to override.
Web dir: `dist/`
