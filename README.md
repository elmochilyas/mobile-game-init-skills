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

Then install the explicit `/init-mobile-game` command for your agents. This is idempotent; preview it with `--dry-run`, pick agents with `--agents opencode,claude-code,...`, and add `--project .` to also write project-local copies:

```sh
node ~/.agents/skills/mobile-game-init/install-commands.mjs
```

Windows PowerShell:

```powershell
node $env:USERPROFILE\.agents\skills\mobile-game-init\install-commands.mjs
```

| Agent | Installed target | Invoke |
|---|---|---|
| OpenCode | `~/.config/opencode/commands/init-mobile-game.md` | `/init-mobile-game` |
| Claude Code | `~/.claude/commands/init-mobile-game.md` | `/init-mobile-game` |
| Gemini CLI | `~/.gemini/commands/init-mobile-game.toml` | `/init-mobile-game` |
| Copilot CLI, Cursor | `~/.agents/skills/init-mobile-game/SKILL.md` (explicit-invocation skill wrapper) | `/init-mobile-game` |
| Codex | `~/.agents/skills/init-mobile-game/SKILL.md` (same wrapper) | `$init-mobile-game` or `/skills` |

Codex has no custom slash commands since 0.118.0, so its explicit trigger is the wrapper skill rather than a literal `/init-mobile-game` command. Project-local copies use `.opencode/commands/`, `.claude/commands/`, `.gemini/commands/`, and `.agents/skills/init-mobile-game/SKILL.md`.

Then add this line to your new project's `AGENTS.md`:

```
For any new game idea or game development task — including 3D, online multiplayer, browser/web, desktop, iOS, and console ideas — load the `mobile-game-router` skill first. Unsupported ideas still go through `mobile-game-init` and its advice-only exit, never a substitute web project.
```

## Quick start — talk to an agent (recommended)

In a fresh project folder, say:

> "I want to make a card game"

or type `/init-mobile-game` (after running the command installer). Any game idea works — including 3D, online multiplayer, browser/web, desktop, iOS, and console ideas. For a new idea, the agent loads `mobile-game-router`, then `mobile-game-init`, asks you up to 8 questions (usually fewer — ideas are inferred and summarized for confirmation), writes `game.json`, runs `init.mjs --config`, builds the APK, and installs it if a phone is connected. For an unsupported idea (for example 3D or online multiplayer), the agent explains why right away instead of asking you to confirm it, then offers one question — a supported 2D version, advice on an engine that fits (never Phaser for a 3D idea), or stop; if an unsupported config still reaches `init.mjs`, it exits 2 with advice and generates nothing — no substitute web project is built.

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

`install-commands.mjs` writes the explicit command for all six agents above. Only the OpenCode path is executed on this machine; the other agents' files are covered by tests, not live agent runs. Copilot CLI and Cursor invoke the wrapper as `/init-mobile-game`; Codex uses `$init-mobile-game` or `/skills`.

## Status

- **Tested:** one physical Android phone (Samsung SM-S911B) and OpenCode (v2.6.1) — end-to-end setup, build, install, and the question flow.
- **Not yet tested:** cheap/low-end Android phones, other agents (Claude Code, Copilot CLI, Codex, Cursor, Gemini CLI), and other users on other machines.

## Known limits

- **No cheap-phone test yet** — performance targets 60 fps on low-end Android devices, but the test environment has no low-end phone to verify against.
- **Popups not verified** — in-app purchase / permission / store sign-in flows are not exercised.
- **Rough names for non-English ideas** — `deriveAppName` strips English stopwords only; ideas in other languages may produce odd titles.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `mobile-game-init` doesn't trigger; agent writes a web game itself | Another instruction (e.g. greenfield/autonomous mode) overrode asking, or the installed pack is stale. Update/reinstall the pack, run `install-commands.mjs`, or re-state: "Load mobile-game-init, ask before coding." 3D, online, and browser-sounding ideas are in scope too, not a reason to skip the skill. |
| Setup questions are skipped or overridden by a plugin | Plugins that act automatically in empty folders (such as Vercel's) may override the setup questions. Disable that plugin for the project folder, or use `/init-mobile-game` to start the question-first flow explicitly. |
| `/init-mobile-game` is not recognized | Run `node ~/.agents/skills/mobile-game-init/install-commands.mjs`, then restart or reload the agent. On Codex use `$init-mobile-game` or `/skills` — Codex has no custom slash commands. |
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

## Godot 4.8 (optional MCP editing)

`mobile-godot` uses the Godot command line for project creation, build/export, phone test and deploy, and optionally the pinned `tugcantopaloglu/godot-mcp` v3.5.0 (MIT, recorded with source and SHA-256 in `registry/mcp-servers.json`) for scenes, nodes, scripts, running the game and reading errors. Run these from a skill-pack checkout:

```powershell
# install server + configure one fresh game folder for OpenCode (default)
node skills\mobile-godot\scripts\setup.mjs --project "C:\path\to\fresh-game" --godot "C:\path\to\Godot_v4.8-stable_win64_console.exe"

# configure the same folder for all supported agents at once (--agent opencode,claude-code,codex,...)
node skills\mobile-godot\scripts\setup.mjs --project "C:\path\to\fresh-game" --godot "C:\path\to\Godot_v4.8-stable_win64_console.exe" --agent all

# verify config, permissions, handshake and Godot reachability for each agent
node skills\mobile-godot\scripts\doctor.mjs --project "C:\path\to\fresh-game" --agent all
```

Setup writes one project-level godot entry per selected agent (OpenCode `opencode.json`, Claude Code `.mcp.json` + `.claude/settings.json`, Codex `.codex/config.toml`, Gemini CLI `.gemini/settings.json`, Copilot CLI/VS Code shared `.mcp.json`, Antigravity `.agents/mcp_config.json`; Cursor MCP is skipped). Each agent's config enforces the same policy: the 34 read-only tools are allowed/exposed, `godot_game_eval` and every mutating tool require confirmation or are hidden. Full tool mode is required; compact mode is refused. The `mobile-godot` skill is copied into each agent's project skill folder. Backups are written before any change and uninstall removes only what setup added. Building and testing a Godot project never require the MCP.

## Next

After init completes, your project is ready. Call `mobile-performance` or `mobile-frame-timing` to optimize for 60 fps on cheap phones. Call `mobile-publish-prep` only if you intend to ship to app stores.

## License

MIT — use it to start as many mobile games as you want.

---

*Made with [Capacitor](https://capacitorjs.com) + [Phaser](https://phaser.io) + [Agent Skills](https://skills.sh).*
