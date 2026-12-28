# mobile-game-init-skills

Ask questions before writing any code, then generate a Capacitor + Phaser mobile game and ship a debug APK to an Android phone — locally, with no app store account required until you're ready to publish.

Run `init.mjs --config game.json` from an empty folder: it validates your `game.json`, decides whether your idea is supported (runner genre = full template; other 2D genres = experimental blank starter; 3D/online/iOS/web/desktop = advice only), applies Android orientation, scaffolds the project, and builds the APK.

## What it is

A pack of [Agent Skills](https://skills.sh) (SKILL.md files) plus Capacitor/Vite/Phaser project templates. Load `mobile-game-router` first, then `mobile-game-init` for new games — or run `skills/mobile-game-init/init.mjs` directly.

## Requirements

| Tool | Where to get it | Notes |
|---|---|---|
| Node.js 24+ | https://nodejs.org (LTS) | Required by @capacitor/cli 9.2.1 |
| JDK 21 | https://adoptium.net (Temurin) | Capacitor 9 builds; set `JAVA_HOME` |
| Android SDK 37 | https://developer.android.com/studio#command-tools (command-line tools) | `platforms;android-37`, `build-tools;37.0.0`; set `ANDROID_HOME` |
| adb + sdkmanager | Included in the Android SDK command-line tools | Put both on PATH |
| Android phone | Any Android device | Enable USB debugging, authorize the computer on the phone for `adb install` |

iOS builds require a Mac with Xcode; this pack scaffolds Android. iOS/web/desktop are advice-only unless Android is also selected.

## Install the skill pack (once per machine)

```sh
npx skills add elmochilyas/mobile-game-init-skills -g -y
```

Then add this line to your new project's `AGENTS.md`:

```
For any mobile game development task, load the `mobile-game-router` skill first.
```

## Quick start — talk to an agent (recommended)

In a fresh project folder, say:

> "I want to make a card game"

The agent loads `mobile-game-router`, then `mobile-game-init`, asks you up to 8 questions (usually fewer — ideas are inferred and summarized for confirmation), writes `game.json`, runs `init.mjs --config`, builds the APK, and installs it if a phone is connected.

If you prefer the manual terminal interview instead of chat:

```sh
node ~/.agents/skills/mobile-game-init/interview.mjs --out game.json
node ~/.agents/skills/mobile-game-init/init.mjs --config game.json
```

## Quick start — run init.mjs directly

From your empty game folder, using the globally installed skill (Windows PowerShell):

```powershell
node $env:USERPROFILE\.agents\skills\mobile-game-init\init.mjs --app-id com.yourname.mygame --app-name "My Game"
```

macOS/Linux:

```sh
node ~/.agents/skills/mobile-game-init/init.mjs --app-id com.yourname.mygame --app-name "My Game"
```

Run from a pack checkout (substitute `<checkout>/skills` for `~/.agents/skills`):

```powershell
# Windows PowerShell
node <checkout>\skills\mobile-game-init\init.mjs --app-id com.yourname.mygame --app-name "My Game"

# macOS/Linux
node <checkout>/skills/mobile-game-init/init.mjs --app-id com.yourname.mygame --app-name "My Game"
```

Only pass `--templates` if you moved the scaffold skill; it points at the sibling `mobile-capacitor-scaffold/templates` (or `templates-blank/`) next to `init.mjs`.

## Support table

| What you want | Generated? | What you get |
|---|---|---|
| 2D runner (endless runner) | Yes — supported | Full Phaser+Capacitor template with spawn/coin logic |
| Other 2D genre (puzzle, card, shooter, platformer…) | Experimental | Blank starter: title, pause, save, back button — no gameplay yet |
| 3D game | No | Advice only: use Unity, Godot, Three.js |
| Online multiplayer | No | Advice only: needs a server backend |
| Android game (single-player/local) | Yes | Android Capacitor project built via Gradle |
| iOS-only, web-only, desktop-only, console | No | Advice only in phase 1; Android generated when `android` is selected |

## Agent table — tested with "I want to make a card game"

| Agent | Mode | Tool used | Questions display correctly? |
|---|---|---|---|
| OpenCode (v2.6.1) | `opencode run` (non-interactive) | Skill `mobile-game-init` loaded via `question` tool | Yes — after the anti-"greenfield defaults" wording; asks "Describe your game idea in one sentence." and stops; folder stays empty |
| Claude Code (2.1.332) | `claude -p` | `AskUserQuestion` available in registry | UNTESTED — not logged in on this machine (`authentication_failed`) |
| Copilot CLI | `copilot -p` | `ask_user` available | UNTESTED — monthly quota exceeded immediately |
| Codex | — | `request_user_input` | UNTESTED — not installed here (`codex` not found); docs checked |
| Cursor / Gemini CLI | — | — | UNTESTED — not installed here |
| Manual `interview.mjs` | piped stdin | none (terminal) | Pass — writes a valid experimental `game.json` |

## Known limits

- **No cheap-phone test yet** — performance targets 60 fps on low-end Android devices, but the test environment has no low-end phone to verify against.
- **Popups not verified** — in-app purchase / permission / store sign-in flows are not exercised.
- **Rough names for non-English ideas** — `deriveAppName` strips English stopwords only; ideas in other languages may produce odd titles.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `mobile-game-init` doesn't trigger; agent writes a web game itself | Another instruction (e.g. greenfield/autonomous mode) overrode asking. Re-state: "Load mobile-game-init, ask before coding." |
| Phone unauthorized / offline | Authorize the computer on the phone (USB debugging prompt), check `adb devices` shows `device`, re-run. |
| `sdkmanager` XML warning | Harmless XML logging from the Android SDK tools; the init flow still works if packages are installed. |
| app ID mismatch | `game.json` says one ID but `capacitor.config.json` has another — `init --config` exits 1 naming both. Fix one side to match (including native Android `applicationId` if `android/` exists), or use a new empty folder. |
| `com.example.mygame` / `My Mobile Game` keep appearing | Those are placeholders — `init --config` treats them as absent and derives `appName`/`appId` from your idea, logging the derivation. Set real values in `game.json` or pass `--app-id`/`--app-name`. |

## Environment checker

Inside a scaffolded project:

```sh
node scripts/check-mobile-tools.js
```

Or from the skill pack itself:

```powershell
# Windows (PowerShell)
.\skills\mobile-env-setup\check-mobile-tools.ps1

# macOS / Linux
chmod +x skills/mobile-env-setup/check-mobile-tools.sh
./skills/mobile-env-setup/check-mobile-tools.sh
```

Checks: Node 24+, npm, Git, JDK 21, adb, sdkmanager, SDK packages (`platform-tools`, `android-37`, `build-tools 37.0.0`), `JAVA_HOME`, `ANDRO_HOME`.

## Next

After init completes, your project is ready. Call `mobile-performance` or `mobile-frame-timing` to optimize for 60 fps on cheap phones. Call `mobile-publish-prep` only if you intend to ship to app stores.

## License

MIT — use it to start as many mobile games as you want.

---

*Made with [Capacitor](https://capacitorjs.com) + [Phaser](https://phaser.io) + [Agent Skills](https://skills.sh).*
