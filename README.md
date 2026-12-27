# mobile-game-init-skills

Agent skills and templates to **initialize a Capacitor mobile game development environment** — build, test, and optimize on real phones before you ever touch a store dashboard.

> **Build and test first. Publishing is optional.** This skill pack walks you from empty folder to debug APK on a physical device, with no app store account required until you're ready to ship.

## What it is

A collection of [Agent Skills](https://skills.sh) (SKILL.md files) plus project templates for bootstrapping mobile games with **Capacitor + web tech** (HTML/JS/CSS). It works with any agent that reads SKILL.md — OpenCode, Claude Code, Cursor, Codex, Windsurf, and more.

Start a new chat in your project and say:

> "set up my machine for mobile game dev"

The `mobile-game-router` skill picks the right next step for you: install the JDK/Android SDK, scaffold the Capacitor project, build the debug APK, install it on your phone, and optimize for 60 fps on cheap Android devices.

## Quick start

### 1. Install the skill pack (once per machine)

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
```

### 2. Add the router to your new project

In your empty game folder, create `AGENTS.md` (or copy it from the scaffold templates):

```markdown
# My Mobile Game — agent notes

For any mobile game development task, load the `mobile-game-router` skill first and follow the skill it points to.
```

### 3. Run the one-command setup

Type `/init-mobile-game` in your agent chat, or say:

> "set up my mobile game"

This runs the full onboarding automatically:

1. **Environment** — Node 24+, JDK 21, Android SDK 37 (checked, not auto-installed)
2. **Scaffold** — Capacitor project + Vite + Phaser game shell (placeholders replaced)
3. **Build** — debug APK (`npm run build:android`)
4. **Test** — `adb install` to your phone (`npm run test:device`; skipped gracefully if no phone)
5. **Assets** — Blender → optimized glTF → `www/assets/` (optional)
6. **Performance** — profile FPS on device, fix bottlenecks (optional)
7. **Frame timing** — pass/fail vs target FPS over `adb` (optional)
8. **Publish prep** — signing, versioning, store metadata *(optional, opt-in)*

## Skill reference

| Skill | Purpose | When to run |
|---|---|---|
| `mobile-game-router` | Entry point — picks the right next skill | Always first |
| `mobile-env-setup` | Install Node 24+, JDK 21, Android SDK 37 | Fresh machine |
| `mobile-capacitor-scaffold` | Capacitor project + Vite + Phaser game shell | New game |
| `mobile-android-build` | Build debug APK / release AAB-APK | After code changes |
| `mobile-device-test` | Install APK on phone + verify | Before shipping |
| `mobile-asset-pipeline` | Blender → glTF → web assets | Adding art/models |
| `mobile-performance` | Profile FPS on device, hit 60 fps targets | Lag/jank reported |
| `mobile-frame-timing` | adb frame-timing pass/fail vs target | Objective frame check |
| `mobile-publish-prep` | Signing, versioning, store metadata | Ready for stores |

## Templates included

Copy these from `skills/mobile-capacitor-scaffold/templates/` into your new project:

| File | What it is |
|------|------------|
| `capacitor.config.json` | Capacitor config with `{{APP_ID}}` / `{{APP_NAME}}` placeholders, `webDir: "dist"` |
| `package.json` | Capacitor 9 + Vite + Phaser + cross-platform npm scripts |
| `vite.config.js` | Vite config, build output to `dist/` |
| `www/index.html` | Game shell HTML with score/FPS/hint UI |
| `www/main.js` | Phaser game: touch controls, pause-on-bg, local save, audio unlock, haptics, orientation lock, back button |
| `www/style.css` | Mobile-safe CSS with `env(safe-area-inset-*)` |
| `.gitignore` | Ignores `node_modules`, builds, keystores |
| `AGENTS.md` | Router instruction line for your agent |

## Verification scripts

Run anytime to confirm your machine is ready (verified versions, not just command existence). The checker is cross-platform Node, so it works on Windows, macOS and Linux:

Inside a scaffolded project:

```sh
node scripts/check-mobile-tools.js
```

Or from the skill pack itself:

```sh
# Windows (PowerShell)
.\skills\mobile-env-setup\check-mobile-tools.ps1

# macOS / Linux
chmod +x skills/mobile-env-setup/check-mobile-tools.sh
./skills/mobile-env-setup/check-mobile-tools.sh
```

Checks: Node 24+, npm, Git, JDK 21, adb, sdkmanager, SDK packages (platform-tools, android-37, build-tools 37.0.0).

## Requirements

- **Node.js 24+** (LTS from https://nodejs.org — required by @capacitor/cli 9.2.1)
- **JDK 21** (Temurin/Eclipse Adoptium — Capacitor 9 needs 21)
- **Android SDK** command-line tools (`platform-tools`, `platforms;android-37`, `build-tools;37.0.0`)
- **Android phone** with USB debugging enabled (for `adb install` and testing)

> iOS builds require a Mac with Xcode. This skill pack focuses on Android; iOS scaffolding is generated but building/signing needs macOS.

## Philosophy

- **Local-first.** Get a debug APK on your phone before worrying about the Play Store.
- **No publishing by default.** Store accounts ($25 Google / $99 Apple) are only needed for `mobile-publish-prep`, which is opt-in.
- **Cheap-phone friendly.** Performance targets 60 fps on low-end Android devices, not just flagship hardware.
- **Web-based.** Your game lives in `www/` — HTML, JS, CSS, Phaser — wrapped by Capacitor.

## Install in a new project

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
```

Then add to your project's `AGENTS.md`:

```text
For any mobile game development task, load the `mobile-game-router` skill first.
```

Start a new chat and say *"set up my mobile game."* Or, in OpenCode, type `/init-mobile-game` to run the one-command setup.

## Contributing

We welcome contributions! See [CONTRIBUTING.md](CONTRIBUTING.md) for how to get started, and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for our community guidelines.

Quick ways to help:

- Fix typos or clarify wording in any SKILL.md or template
- Add a new skill (e.g. iOS build, Firebase integration, analytics)
- Fix bugs in scaffold scripts (`check-mobile-tools.js`, `run-gradlew.js`, `scaffold.js`)
- Improve the CI workflow (`.github/workflows/ci.yml`)

## License

MIT — use it to start as many mobile games as you want.

---

*Made with [Capacitor](https://capacitorjs.com) + [Agent Skills](https://skills.sh) + [Phaser](https://phaser.io).*
