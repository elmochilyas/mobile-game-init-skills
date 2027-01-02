---
name: mobile-godot
description: "Godot 4.8 on Android phone workflow. Use the command line for project creation, build, export, test and deploy, and the pinned godot-mcp server only for scenes, nodes, scripts, running the game and reading errors. Triggers on Godot, GDScript, .tscn, Godot MCP, Godot Android export."
---

# mobile-godot

Godot 4.8 workflow for this machine: create, build, export, test and deploy with the **Godot command line**; edit scenes, nodes and scripts, run the project, and read errors with **godot-mcp v3.5.0** (`tugcantopaloglu/godot-mcp`).

The MCP is an optional editing helper. Building, exporting, installing and testing a project must always work from the command line without it.

## Setup (explicit, isolated)

Run from the skill-pack checkout. Replace `<godot-exe>` with the Godot 4.8 console/editor executable; do not add it to the system PATH or change persistent environment variables unless the user asks.

```powershell
# install server + configure one fresh game folder for OpenCode (default when --agent is omitted)
node skills\mobile-godot\scripts\setup.mjs --project "C:\path\to\fresh-game" --godot "C:\path\to\Godot_v4.8-stable_win64_console.exe"

# configure the same folder for all installed / supported agents at once
node skills\mobile-godot\scripts\setup.mjs --project "C:\path\to\fresh-game" --godot "C:\path\to\Godot_v4.8-stable_win64_console.exe" --agent all

# verify config, permissions, handshake and Godot reachability
node skills\mobile-godot\scripts\doctor.mjs --project "C:\path\to\fresh-game" --agent all
```

The setup command:

- downloads the official `v3.5.0` release tarball, verifies its pinned SHA-256 from `registry/mcp-servers.json`, and installs it as an isolated local npm dependency with `npm install --ignore-scripts` (default `~/.mobile-game-init/tools/godot-mcp/3.5.0`; override with `--dir <folder>`). It never installs globally and never runs the upstream `prepare` build script (the release tarball is prebuilt and does not include the files that script needs).
- With `--project`, detects installed agents (or uses `--agent <list|auto|all>`), backs up each existing config file, then merges one project-level godot entry per agent:
  - OpenCode: `opencode.json` — read-only tools `allow`, `godot_game_eval` and every other tool `ask` (full mode).
  - Claude Code: `.mcp.json` + `.claude/settings.json` — per-tool `allow`/`ask`, plus `enabledMcpjsonServers: ["godot"]` so a trusted workspace approves the project server (ignored in an untrusted folder until you trust it).
  - Codex: `.codex/config.toml` — `default_tools_approval_mode = "prompt"`, read-only tools `approve`, everything else inherits prompt.
  - Gemini CLI: `.gemini/settings.json` — `trust: false`, `includeTools` limited to the 34 read-only tools.
  - Copilot CLI / VS Code Copilot: shared `.mcp.json` (`type: stdio`) with a `tools` allowlist limited to the 34 read-only tools.
  - Antigravity: `.agents/mcp_config.json` — `enabledTools` limited to the 34 read-only tools, `disabled: false`.
  - Cursor: MCP is skipped — Cursor's documented project-level controls are an allowlist only (tools allowed without approval); there is no project-level per-tool ask/deny or tool filter, so risky tools like `game_eval` cannot be forced to require confirmation. The skill is still linked.
- Never edits global agent configs or persistent environment variables; never writes secrets. Sets `GODOT_MCP_ALLOWED_DIRS` to that one project folder only (never the home folder, Desktop, a drive root, or an ancestor; setup refuses those).
- Uses **full tool mode** everywhere. Compact mode exposes only `godot_call`, so per-operation confirmation rules cannot be enforced; `--mode compact` is refused.
- Copies the `mobile-godot` skill into each agent's project skill folder (`.opencode/skills`, `.claude/skills`, `.agents/skills`, `.github/skills`) as a real directory (not a symlink/junction, because some agents do not follow them). A marker file records that setup manages it. Uninstall removes only copies setup created and leaves foreign skill folders untouched.

Check the setup with `doctor.mjs`: it starts the server once, lists the full tool set, calls `get_godot_version` (expects `4.8...`), rejects a folder outside the allowed project root, reads `get_project_info` when `project.godot` exists, and asserts each agent's allow/ask/hidden permission mapping.

## Uninstall

```powershell
node skills\mobile-godot\scripts\setup.mjs --project "C:\path\to\fresh-game" --uninstall --agent all
```

Removes only what setup added (godot MCP entries, permission rules, skill copies), restoring changed files from their backups. Other servers, settings and permission rules are kept. Safe to re-run.

## Division of work

| Task | Use | Why |
|---|---|---|
| Create project folder/files | **Command line** | Predictable project.godot + export preset; no MCP dependency |
| Scenes and nodes | MCP | `read_scene`, `create_scene`, `add_node`, `modify_scene_node`, `remove_scene_node`, `attach_script`, `set_main_scene` |
| Scripts | MCP | `create_script` / `write_file`, `attach_script`, `validate_script`, `get_project_diagnostics` |
| Run the game and read output/errors | MCP | `run_project` (`headless: true`, `waitForBridge: true`), `game_get_logs`, `game_get_errors`, `get_debug_output`, `stop_project`; runtime inspection `game_get_scene_tree`, `game_get_ui`; `game_eval` only after the user confirms |
| Build / export APK | **Command line** | `--export-debug Android <apk>` is deterministic and works without MCP |
| Test / deploy on phone | **Command line** | `adb install`, launch, `logcat`, `screencap`, real tap |

`run_project` temporarily adds a runtime bridge/autoload and removes it on stop. After `stop_project`, confirm `project.godot` has no leftover `McpInteractionServer` autoload and no temporary bridge script before exporting from the command line.

## 1. Create (command line)

Create a fresh folder and write the project text files from the command line, for example `project.godot` (4.8, GL Compatibility, 720x1280, ETC2/ASTC for Android) and `export_presets.cfg` with an `Android` preset (`gradle_build/use_gradle_build=false`, package `io.github.elmochilyas.<name>`). Then import once:

```powershell
& $Godot --headless --path $Project --editor --quit
```

Reuse only package IDs the user has confirmed; check the phone for an existing package before installing.

## 2. Scenes, nodes and scripts (MCP)

Start the MCP session from the configured project folder and call only the scene/node/script/run/error tools. Typical sequence for a tap counter:

1. `create_scene` -> `main.tscn` root `Control`.
2. `add_node` -> `CounterLabel` (`Label`) and `TapButton` (`Button`) with text/position/font properties.
3. `create_script` (or `write_file`) -> `counter.gd`, then `attach_script` to the root and `validate_script`.
4. `set_main_scene` -> `main.tscn`, then `read_scene` to verify the tree.
5. `run_project` (`headless: true`, `waitForBridge: true`), then `game_get_logs` / `game_get_errors`; exercise input with `game_get_scene_tree`/`game_eval` (confirmed) or `game_click`; `stop_project` and read the final output.
6. Check the project folder for temporary bridge leftovers before exporting.

If a tool call deletes or overwrites something, or `game_eval` would run code, wait for the user's confirmation in OpenCode. Never bypass `ask` rules.

## 3. Build / export (command line)

```powershell
New-Item -ItemType Directory -Force -Path "$Project\build" | Out-Null
& $Godot --headless --path $Project --export-debug Android "$Project\build\proof-debug.apk"
if ($LASTEXITCODE -ne 0) { throw "Godot export failed" }
Get-FileHash -Algorithm SHA256 "$Project\build\proof-debug.apk"
```

Required locally (already installed): JDK 21, Android SDK with build-tools 36.1.0 and platform 36, Godot 4.8 export templates. Do not install SDK packages or change JDK without approval.

## 4. Test and deploy (command line)

```powershell
# desktop/headless smoke without MCP
& $Godot --headless --path $Project --quit-after 10

# phone
adb devices -l
adb -s $Serial install --user 0 -r "$Project\build\proof-debug.apk"
adb -s $Serial shell am force-stop $Package
adb -s $Serial logcat -c
adb -s $Serial shell am start -n "$Package/com.godot.game.GodotAppLauncher"
adb -s $Serial exec-out screencap -p > "$Project\build\before.png"
# user physically taps the target (or adb shell input tap x y for an automated check)
adb -s $Serial exec-out screencap -p > "$Project\build\after.png"
adb -s $Serial logcat -d -s godot | Select-String "PROOF_TAP"
```

Pass criteria: the APK exists with the expected package (`aapt dump badging`), installs and launches, the before screen shows 0, the user's real tap changes it to 1, and a fresh log line from the same run marker shows `count=1`. An install alone, an injected tap, or a stale log line is not proof.

## Limits

- Verified locally on Windows with Godot 4.8, Node 24, JDK 21, Android SDK and a Samsung SM-S911B. CI covers setup + doctor on Linux (no phone, no OpenCode interactive prompts, no Android export).
- Do not use MCP `create_project`, `export_project`, or deploy tools in place of the command-line steps above.
- No store publishing, release signing, iOS or other engines here.
