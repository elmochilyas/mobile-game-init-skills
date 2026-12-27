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

In your empty game folder, create `AGENTS.md`:

```markdown
# My Mobile Game — agent notes

For any mobile game development task, load the `mobile-game-router` skill first and follow the skill it points to.
```

### 3. Run the onboarding

Open your agent and ask:

> "set up my machine for mobile game dev"

The router will guide you through:
1. **Environment** — JDK 21, Android SDK 37, Node 20+
2. **Scaffold** — Capacitor project, `www/` game shell
3. **Build** — debug APK (`assembleDebug`)
4. **Test** — `adb install` to your phone, Playwright mobile viewport checks
5. **Assets** — Blender → optimized glTF → `www/assets/`
6. **Performance** — measure FPS on device, fix bottlenecks
7. **Publish prep** — keystore, signing, version bump, store assets *(optional)*

## Skill reference

| Skill | Purpose | When to run |
|-------|---------|-------------|
| `mobile-game-router` | Entry point — picks the right next skill | Always first |
| `mobile-env-setup` | Install JDK 21, Android SDK, Node 20+ | Fresh machine |
| `mobile-capacitor-scaffold` | Create Capacitor project + native platforms | New game |
| `mobile-android-build` | Build debug/release APK with Gradle | After code changes |
| `mobile-device-test` | Install APK on phone + Playwright mobile QA | Before shipping |
| `mobile-asset-pipeline` | Blender → glTF → web assets, mobile-optimized | Adding art/models |
| `mobile-performance` | Profile FPS on device, hit 60 fps targets | Lag/jank reported |
| `mobile-publish-prep` | Signing, versioning, store metadata | Ready for stores |

## Templates included

Copy these from `templates/` into your new project:

| File | What it is |
|------|------------|
| `capacitor.config.json` | Capacitor config with `{{APP_ID}}` / `{{APP_NAME}}` placeholders |
| `package.json` | Capacitor 9 dependencies + npm scripts |
| `.gitignore` | Ignores `node_modules`, builds, keystores |
| `AGENTS.md` | Router instruction line for your agent |

## Verification scripts

Run anytime to confirm your machine is ready:

**Windows (PowerShell):**

```powershell
.\scripts\check-mobile-tools.ps1
```

**macOS / Linux:**

```bash
chmod +x scripts/check-mobile-tools.sh
./scripts/check-mobile-tools.sh
```

Checks: Node.js, npm, Git, JDK 21, Android SDK (`adb`).

## Requirements

- **Node.js 20+** (LTS from https://nodejs.org)
- **JDK 21** (Temurin/Eclipse Adoptium recommended — Capacitor 9 needs 21, not 17)
- **Android SDK** command-line tools (`platform-tools`, `platforms;android-37.0`, `build-tools;37.0.0`)
- **Android phone** with USB debugging enabled (for `adb install` and testing)

> iOS builds require a Mac with Xcode. This skill pack focuses on Android; iOS scaffolding is generated but building/signing needs macOS.

## Philosophy

- **Local-first.** Get a debug APK on your phone before worrying about the Play Store.
- **No publishing by default.** Store accounts ($25 Google / $99 Apple) are only needed for `mobile-publish-prep`, which is opt-in.
- **Cheap-phone friendly.** Performance targets 60 fps on low-end Android devices, not just flagship hardware.
- **Web-based.** Your game lives in `www/` — HTML, JS, CSS, Three.js, PixiJS, or plain canvas — wrapped by Capacitor.

## Install in a new project

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
```

Then add to your project's `AGENTS.md`:

```text
For any mobile game development task, load the `mobile-game-router` skill first.
```

Start a new chat and say *"set up my machine for mobile game dev."*

## License

MIT — use it to start as many mobile games as you want.

---

*Made with [Capacitor](https://capacitorjs.com) + [Agent Skills](https://skills.sh).*
