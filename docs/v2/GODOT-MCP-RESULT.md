# Godot MCP integration result

Status: **PASS locally (Windows 11, Node 24.20.0, OpenCode 2.7.0, Godot 4.8, Samsung SM-S911B)**. Only `tugcantopaloglu/godot-mcp` v3.5.0 was integrated. A fresh project was edited through MCP calls, run and stopped with the temporary bridge cleaned up, exported with the Godot command line, installed on the phone, and a **real physical tap** changed the counter 0 -> 1. Evidence files are in [`evidence/godot-mcp/`](evidence/godot-mcp/).

## Pinned server and install

| Item | Value |
| --- | --- |
| Server | `tugcantopaloglu/godot-mcp` v3.5.0 |
| Licence | MIT (LICENSE in the release tarball; Copyright 2025 Tugcan Topaloglu; 2025 Solomon Elias) |
| Source | <https://github.com/tugcantopaloglu/godot-mcp/tree/v3.5.0> (tag commit `ec345ca0dfb19533776ffb91495c17bc89269c73`) |
| Release page | <https://github.com/tugcantopaloglu/godot-mcp/releases/tag/v3.5.0> |
| Release asset | `tugcantopaloglu-godot-mcp-3.5.0.tgz`, 203,594 bytes |
| SHA-256 | `7dff40355454b5358b71fac28b57b6c93317dd048e85a114f5a185858969dc0b` (matched download, size and GitHub digest) |
| Runtime deps | `@modelcontextprotocol/server ^2.5.0`, `axios ^1.16.0`, `fs-extra ^11.2.0`, `saxes ^6.0.0` (npm install added 40 packages) |
| Engines | Node >= 20 (Node v24.20.0 used), Godot >= 4.4 (4.8 tested) |
| Registry | `registry/mcp-servers.json` (id `godot-mcp`) |

Explicit setup command (from the skill-pack checkout):

```powershell
node skills\mobile-godot\scripts\setup.mjs --project "C:\Users\elmoc\Desktop\godot-mcp-test\fresh-game" --godot "C:\Users\elmoc\Desktop\godot-4.8-spike\tools\Godot_v4.8-stable_win64_console.exe"
```

It downloaded and verified the tarball, then ran `npm install --ignore-scripts --no-audit --no-fund` inside the isolated folder `C:\Users\elmoc\.mobile-game-init\tools\godot-mcp\3.5.0\server` (40 packages, 11 s). Nothing was installed globally; JDK, Android SDK, PATH and persistent environment variables were not changed.

**Upstream build error:** running `npm run prepare` in an extracted copy of the release failed with `'tsc' is not recognized as an internal or external command` (exit 1): the package's `prepare` runs `npm run build` (`tsc && node scripts/build.js`), but `typescript` and `scripts/` are not in the release tarball. The tarball already ships the compiled `build/` and `build/scripts/`; installing with `--ignore-scripts` uses that shipped build. This is recorded in the registry and printed by setup.

Setup wrote `fresh-game\opencode.json` with one project-level entry `mcp.servers.godot` (`type: local`, absolute Node executable + installed entrypoint) and child-process environment:

- `GODOT_PATH` = verified Godot 4.8 console exe (reported `4.8.stable.official.6b1d9928d`)
- `GODOT_MCP_ALLOWED_DIRS` = `C:\Users\elmoc\Desktop\godot-mcp-test\fresh-game` only
- `GODOT_MCP_TOOL_MODE` = `full`

No project `opencode.json` existed before setup, so no backup was needed in the fresh folder; the unit tests cover backup of an existing config (`opencode.json.bak-<timestamp>`) and merging without losing other servers/settings. The global OpenCode config (`C:\Users\elmoc\.config\opencode\opencode.json`) was not edited. Setup refuses the home folder, Desktop, drive roots and ancestors as allowed dirs.

## Doctor

`node skills\mobile-godot\scripts\doctor.mjs --project "C:\Users\elmoc\Desktop\godot-mcp-test\fresh-game"` -> **23 checks passed** (full output in [`doctor.txt`](evidence/godot-mcp/doctor.txt)):

- `opencode.json` entry, version 3.5.0, allowed dir is only the fresh folder, full mode, 78 permission rules.
- Real MCP stdio handshake: `godot-mcp 3.5.0` (protocol `2025-06-18`), 170 tools listed.
- `game_eval` is its own tool; every live tool resolves to `allow` for the 34 read-only tools or `ask` for everything else.
- `get_godot_version` returns `4.8.stable.official.6b1d9928d` from the real Godot binary.
- `list_projects` on the parent folder is rejected: `directory is outside the allowed roots (GODOT_MCP_ALLOWED_DIRS).`
- `get_project_info` reads the fresh project.

## Full vs compact tool mode, and permission enforcement

| Mode | tools/list | OpenCode permission consequence |
| --- | --- | --- |
| `full` (selected) | 170 tools, 100,001 bytes JSON | Each operation has its own action name (`godot_game_eval`, `godot_delete_file`, ...), so read-only tools can be allowed while `game_eval` and every mutating tool require confirmation |
| `compact` | 2 tools (`godot_catalog`, `godot_call`), 690 bytes JSON | Every operation (including `game_eval`, writes, deletes) goes through `godot_call`; a `godot_game_eval` rule matches nothing, so only a blanket ask on every `godot_call` is possible, including read-only calls |

Compact was rejected: `setup.mjs --mode compact` and doctor both fail with an explanation, and the registry selects `full`.

The config starts with `godot_* -> ask`, then allows 34 read-only tools, then explicitly asks for 43 tools (the upstream destructive set plus `game_eval`, including `delete_file`, `write_file`, `save_scene`, `modify_scene_node`, `remove_scene_node`, `create_scene`, `batch_scene_operations`, `editor_edit`, `run_project` via catch-all, etc.). Rules follow OpenCode's documented last-match-wins order; no global permission rules exist to override them.

**Live OpenCode 2.7.0 check** (`opencode --standalone run --archived --format json -m opencode/deepseek-v4.1-flash-free` in the fresh folder; transcripts in `oc-perm-*.txt`):

1. Asking the agent to call `tools.godot.get_godot_version()` executed and returned `4.8.stable.official.6b1d9928d` (read-only allow works through Code Mode `execute`).
2. Asking for `tools.godot.game_eval({code:"return 1 + 1"})` produced `! permission requested: godot_game_eval (*); auto-rejecting`; the tool returned "Error: This non-interactive run cannot ask the user for permission, so the request was rejected." The model replied `BLOCKED`.
3. Asking for `tools.godot.run_project(...)` (not in the explicit ask list, only matched by the `godot_*` catch-all) produced `! permission requested: godot_run_project (*); auto-rejecting` and was blocked.

`opencode mcp list` in the fresh folder reports `✓ godot connected`. In non-interactive `opencode run`, an `ask` is auto-rejected; in an interactive OpenCode session the same rule asks the user. The interactive prompt UI itself was not clicked through; enforcement was verified through the real OpenCode permission system above.

## Fresh-folder MCP proof

The fresh project was created without Computer Use. `project.godot` and `export_presets.cfg` were written as text from the command line, then imported with `Godot --headless --path <fresh> --editor --quit` (exit 0; it logged `Cannot open file 'res://main.tscn'` because the scene did not exist yet). All scene, node, script and run operations then went through the configured MCP server via stdio (`steps-1..3.json`, `log-1..3.json`):

| MCP tool | Result |
| --- | --- |
| `get_project_info` | project name/version/path read |
| `create_scene` | `main.tscn` root `Control` created |
| `read_scene` | scene tree returned |
| `modify_scene_node` | root set to full-rect layout |
| `add_node` (Label `CounterLabel`) | added with text `Counter: 0` |
| `add_node` (Button `TapButton`) | added with text `TAP` |
| `create_script`, `attach_script` | `counter.gd` written, attached to root |
| `set_main_scene` | `run/main_scene="res://main.tscn"` |
| `validate_script` | `{"valid":true,"errorCount":0,"errors":[]}` |
| `run_project` (`headless:true`, `waitForBridge:true`) | `{"running":true,"interactionReady":true,"port":57922}` |
| `game_get_scene_tree` | `McpInteractionServer`, `root/CounterLabel` (Label), `root/TapButton` (Button) |
| `game_get_ui` | `Counter: 0` at (40,320) 640x160; `TAP` at (110,560) 500x260 |
| `game_get_logs` | `GODOT_MCP_PROOF_READY marker=1798880280.882 count=0` |
| `game_get_errors` | `count: 0` |
| `get_debug_output` | 5 output lines, `errors: []`, `running: true` |
| `stop_project` | stopped (`SIGTERM`) |
| `get_debug_output` after stop | `running: false`, `interactionConnected: false` |

**Cleanup check after `stop_project`:** no Godot process was left; the fresh folder contained only `project.godot`, `export_presets.cfg`, `main.tscn`, `counter.gd`, `opencode.json` and `.godot/`; no file matched `McpInteractionServer` or `mcp_interaction`; `project.godot` had no added autoload.

## Command-line export, phone install and real tap

Export (command line, MCP not used):

```powershell
& $Godot --headless --path $Project --export-debug Android "$Project\build\proof-debug.apk"
```

Exit 0. Godot logged a non-fatal `ERROR: No project icon specified` warning, then signed and verified the APK. APK: 27,447,894 bytes, SHA-256 `A1A91BDF317C252779731578ED86C05A861129CB839DFF7C6ACB143DF5CC4BD4`; `aapt dump badging`: package `io.github.elmochilyas.godotmcpproof`, versionCode 1, versionName 1.0.0, targetSdkVersion 36, native-code `arm64-v8a`.

Phone (`RFCTC0J9FST`, Samsung SM-S911B, Android 17):

1. `pm list packages --user 0 io.github.elmochilyas.godotmcpproof` was empty beforehand, so the install did not overwrite an existing app.
2. `adb -s RFCTC0J9FST install --user 0 -r proof-debug.apk` -> `Success`; `pm path --user 0` resolved `base.apk`.
3. `am force-stop`, `logcat -c`, then `am start -n io.github.elmochilyas.godotmcpproof/com.godot.game.GodotAppLauncher` -> `Starting: Intent { ... }`; `pidof` = 10704.
4. `before.png`: visible `Counter: 0` and `TAP` button. Logcat: `01-02 09:07:26.899 10704 10738 I godot : GODOT_MCP_PROOF_READY marker=1798880846.8993 count=0`.
5. The user physically tapped the TAP button once.
6. `after.png`: visible `Counter: 1`. `pidof` still 10704. Logcat: `01-02 09:09:11.007 10704 10738 I godot : GODOT_MCP_PROOF_TAP marker=1798880846.8993 count=1` (same PID and run marker).

MCP-free smoke run after stopping the MCP session: `Godot --headless --path <fresh> --quit-after 5` exited 0 and logged `GODOT_MCP_PROOF_READY marker=1798880973.293 count=0`. The CLI export/install flow works without MCP.

## Missing or failing functions

- **No called MCP tool failed.** All 19 tool calls across the three proof sessions returned `isError=false`; `game_get_errors` and `get_debug_output.errors` were empty.
- **Upstream failure:** the release tarball's `prepare` script fails (`tsc` not recognized); avoided by installing the shipped build with `--ignore-scripts`.
- **Compact mode limitation:** per-operation permission rules cannot be enforced when every operation is hidden behind `godot_call`, so compact mode is not used.
- **Intentionally not executed through MCP:** `game_eval` and delete/overwrite tools (blocked by the permission policy above), and `create_project` / `export_project` (the workflow requires the Godot command line for creation/export). They are present in the 170-tool list; none is missing for the required workflow.

## Multi-agent setup results

Docs were reviewed on 2027-01-02 for all eight agents in `registry/mcp-servers.json`. One source file (`registry/mcp-servers.json`) defines the pinned server, the 170-tool permission policy (34 read-only / 136 require confirmation) and per-agent metadata. `setup.mjs --agent all` writes one project-level config per agent; `doctor.mjs --agent all` validates each one and starts the MCP server once. Anything marked **UNTESTED** was not run through a real agent (agent not installed, not logged in, or no headless MCP path) and must not be relied upon.

| Agent | Config written | Skill loads | MCP call works | Permissions enforced | Status |
|---|---|---|---|---|---|
| OpenCode | `opencode.json` (local server, full mode) | `.opencode/skills/mobile-godot` | Yes — `get_godot_version` → `4.8.stable.official.6b1d9928d` | Read-only allow (34); `game_eval` and `run_project` blocked (ask, auto-rejected non-interactively) | PASS (run) |
| Claude Code | `.mcp.json` (stdio) + `.claude/settings.json` | `.claude/skills/mobile-godot` | Not run — `claude -p` requires login | Per-tool allow/ask; `enabledMcpjsonServers: ["godot"]` (honored only in trusted folders) | Static parse only; real call UNTESTED |
| Codex | `.codex/config.toml` (`prompt` default, read-only `approve`) | `.agents/skills/mobile-godot` | Not run — not installed | Read-only approve; everything else prompt | UNTESTED |
| Gemini CLI | `.gemini/settings.json` (`trust: false`, `includeTools` = read-only) | `.agents/skills/mobile-godot` | Not run — not installed | Only 34 read-only exposed; `game_eval`/mutating hidden | UNTESTED |
| Copilot CLI | shared `.mcp.json` (`type: stdio`, tools allowlist = read-only) | `.github/skills/mobile-godot` | Yes — `get_godot_version` → `4.8.stable.official.6b1d9928d`; `game_eval` denied | Tools allowlist limits exposure; folder trust via `--trust-folder` | PASS (run) |
| VS Code Copilot | shared `.mcp.json` (same as Copilot CLI) | `.github/skills/mobile-godot` | Not run — no Copilot/Chat extension installed | Tools allowlist limits exposure | UNTESTED |
| Antigravity | `.agents/mcp_config.json` (`enabledTools` = read-only) | `.agents/skills/mobile-godot` | Yes — `get_godot_version` → `4.8.stable.official.6b1d9928d`; tool list = 34 read-only; `game_eval` → `GAME_EVAL_NOT_AVAILABLE` | enabledTools allowlist; workspace trust required | PASS (run, isolated `--settings` profile) |
| Cursor | None — MCP skipped | `.agents/skills/mobile-godot` (linked) | Not applicable | Skipped: no project-level per-tool ask/deny or tool filter documented | By design (skip) |

### Per-agent notes

- **OpenCode** (real call, PASS): `opencode --standalone run --archived --format json -m opencode/deepseek-v4.1-flash-free "Use the godot MCP tool get_godot_version ..."` in the configured fresh folder returned `4.8.stable.official.6b1d9928d`. `game_eval` and `run_project` were auto-rejected (`! permission requested: godot_game_eval (*); auto-rejecting`). `opencode mcp list` reports `godot connected`. Evidence: `docs/v2/evidence/godot-mcp/oc-perm-*.txt`.
- **Copilot CLI** (real call, PASS): with an isolated temp profile (`USERPROFILE`/`HOME`/`COPILOT_HOME` pointing at a temp folder), `copilot --trust-folder -p "Use the godot MCP tool get_godot_version ..." --allow-tool "godot(get_godot_version)"` returned `get_godot_version (MCP: godot) 4.8.stable.official.6b1d9928d`, exit 0. The tool-listing prompt returned exactly the 34 read-only tools. A `game_eval` call with `--allow-tool 'godot(game_eval)'` replied `GAME_EVAL_NOT_AVAILABLE` (allowlist enforced). `copilot skill list --trust-folder` shows `mobile-godot` under Project skills. Folder trust is required; `copilot mcp get` did not honor `--trust-folder` (known CLI quirk) but `-p` runs loaded the workspace config.
- **Antigravity** (real call, PASS): `agy --settings '{"trustedWorkspaces":["<temp-project>"],"permissions":{"allow":["mcp(godot/get_godot_version)"]}}' -p "Use the godot MCP tool get_godot_version..."` returned `4.8.stable.official.6b1d9928d`. The tool list showed exactly the 34 read-only tools (no `game_eval`, no mutating tools); `game_eval` replied `GAME_EVAL_NOT_AVAILABLE`. Workspace `.agents/mcp_config.json` was written by setup; no global settings were modified. The global `trustedWorkspaces` list already contained unrelated folders and was not changed by setup. Real workspace trust through the App UI was not clicked through; CLI session-only `--settings` was used instead.
- **Claude Code** (static parse only): `claude mcp get godot` parses `.mcp.json` (`Type: stdio`, command/args/env, `Scope: Project config`, `Status: Pending approval`). `claude mcp list` shows `Pending approval (run claude to approve)` because the folder is untrusted and not logged in. `enabledMcpjsonServers: ["godot"]` is written to `.claude/settings.json` but is ignored in an untrusted folder; `claude -p` loads project servers without asking while per-tool ask rules still apply. Real MCP call **UNTESTED** (not logged in; creating/logging into an account was not done without asking).
- **VS Code** (UNTESTED): VS Code 1.151.1 is installed but no GitHub Copilot/Chat/Anthropic/OpenAI extension is present. `code --help` has no headless chat/MCP-call CLI. Installing an extension requires asking the user; not done.
- **Codex** (UNTESTED): not installed. Config generation is unit-tested; a real MCP call was not attempted. Installing requires asking the user.
- **Gemini CLI** (UNTESTED): not installed. Config generation is unit-tested; a real MCP call was not attempted. Installing requires asking the user.
- **Cursor** (skipped by design): setup does not write any Cursor MCP config. The skill is copied into `.agents/skills/mobile-godot` (Cursor also reads `.agents/skills`). Cursor's documented controls are an MCP allowlist only; `game_eval` cannot be forced to require confirmation at the project level.

### Evidence

Real-agent transcripts and JSON are saved under `docs/v2/evidence/godot-mcp/`:
- `oc-perm-allow.txt` — OpenCode `get_godot_version` allowed
- `oc-perm-eval.txt` — OpenCode `game_eval` blocked
- `oc-perm-run.txt` — OpenCode `run_project` blocked
- `doctor.txt` — OpenCode doctor run (23 checks passed)

Unrun agents are intentionally listed as **UNTESTED** above; no agent was installed and no account was created or logged into without asking.

## CI and what it does not cover

The `godot-mcp` CI job downloads real Godot 4.8 Linux x86_64 (SHA-512 verified), runs `setup.mjs --agent all` (downloads the pinned tarball, checks SHA-256, installs with `--ignore-scripts`) and `doctor.mjs --agent all` (handshake, 170 tools, permissions, `get_godot_version`, outside-folder rejection, `get_project_info` for every selected agent). The `tests` job runs `tests/test-godot-mcp.mjs` (registry pin, skill content, permission logic, compact refusal, allowed-dir guards, config backup/merge, CLI guards) and `tests/test-godot-mcp-agents.mjs` (per-agent config generation, merge preserves unrelated settings, exact-byte backups, idempotency, skill copies, Cursor skip, uninstall, CLI guards). CI does not cover the Windows Godot/OpenCode run, real OpenCode permission prompts (only config/unit logic), Android export, phone install, or a physical tap; those are covered only by the local evidence above.
