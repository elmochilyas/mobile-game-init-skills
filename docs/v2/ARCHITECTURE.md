# Minimum architecture after the Godot spike

**Design, 2026-12-31; no adapter code exists.** Phase 0.5 first tests Godot manually on the Android phone. Its result determines which steps belong in a reusable adapter. Phase 1 implements only the shared behavior that Phaser and Godot actually need. The separate v1 version/lockfile fix is described in [ROADMAP.md](ROADMAP.md).

## Flow and ownership

```text
idea -> infer and confirm needed facts -> ordered eligibility rules
     -> one or two feasible choices (or clear no-build answer)
     -> chosen engine + minimal game.json v2
     -> adapter doctor/create/run/build/test/deploy
     -> evidence: command, artifact, identity, interaction, device, CI
```

Do not create a project while choosing. A guided result provides advice only. Unsupported or unbuildable input returns exit 2 and creates nothing; malformed config returns exit 1. An option can be **buildable**, **experimental**, or **guided** for a named target. One viable option is enough; never invent a second choice. “Deploy” initially means **local install/launch on the phone**, never store publication.

Proposed Phase 1 tree, subject to the spike findings:

```text
skills/mobile-game-init/              # existing v1 CLI and question flow retained
skills/mobile-capacitor-scaffold/      # existing v1 templates retained
core/config/                           # validate v1 unchanged; minimal v2 validator
core/select/                           # ordered rules, reason codes, no score
core/runner/                           # invoke chosen adapter, collect evidence
registry/engines.json                  # only Phaser, Godot, Unity, Unreal, Roblox
adapters/phaser-capacitor/              # existing behavior behind contract
adapters/godot/                         # only after Phase 0.5 proves export path
templates/godot-neutral/               # Android 2D starter with one interaction
tests/selection/                       # no-file negative cases
tests/generated/                       # actual output identity and interaction
docs/v2/
```

Unity, Unreal and Roblox initially have **data and guided notes only**, no adapter. Phaser 4 is a researched version, not a second Phaser adapter. No `modules/` framework, ad/purchase integration, ranking weights or six-agent rewrite in Phase 1. Keep the existing OpenCode command/skill route working; test other agents when their integration is actually changed.

## Adapter contract

Each buildable engine uses the same actions: `doctor`, `create`, `run`, `build`, `test`, `deploy`. Input is an immutable normalized config, selected exact engine version, target, project path and optional device serial. Every action returns `{status, command, exitCode, artifacts, observations, limitations}`. The orchestrator checks results and records an evidence report; no action may silently turn a skipped device test into a pass.

| Action | Required proof for Android phone |
|---|---|
| `doctor` | Exact engine/tool version, SDK path, export-template presence and phone availability; no implicit installation. |
| `create` | Fresh project with neutral 2D scene, `GAME.md`, `game.json`, exact package ID, balance/config file, README, `.gitignore`, smoke test and pinned dependency record. |
| `run` | Start a local preview and show scene readiness, where feasible. |
| `build` | Produce a debug APK and record path, SHA-256, engine/tool versions and package ID. |
| `test` | Execute the **real built project**, assert engine/project/scene/config identity and counter or button state change. Never infer success from a source-text search. |
| `deploy` | Install and launch the exact APK on the named phone; verify foreground package and one touch interaction. |

The Phase 0.5 procedure is manual and documents any Godot step that is not reliably scriptable. Phase 1 may automate only proven steps. Existing user files are preserved; interrupted creation cannot leave a half-success report. Commands run with arguments safely, with exit codes/timeouts and no secrets in output. Android phone support needs physical-device evidence on a pushed-green-CI commit; CI's Android APK build alone is experimental evidence.

## Initial registry: data, five entries only

One record per engine contains: `id`, `testedVersion` (exact or null), `latestResearchedVersion`, `versionSource`, `checkedOn`, `licenceSource`, `costGate`, `hostRequirements`, `targetCapabilities`, `adapter` (path or null), `supportByTarget`, and evidence references (commit/CI/device run). Phaser v1 exact dependency pins and lockfiles remain in its own templates; registry data must agree with them and reject drift. Godot records the exact editor/export-template pair that passes Phase 0.5. A `null` tested version means the engine stays guided. Do not duplicate version numbers in question text.

Example **shape only**, not a claim of completed Godot support:

```json
{
  "id": "godot",
  "testedVersion": null,
  "latestResearchedVersion": "4.8",
  "versionSource": "https://godotengine.org/download/archive/4.8-stable/",
  "checkedOn": "2026-12-31",
  "licenceSource": "https://godotengine.org/license/",
  "costGate": "free",
  "hostRequirements": ["windows"],
  "targetCapabilities": ["android-phone", "web", "windows"],
  "adapter": null,
  "supportByTarget": {"android-phone": "guided"},
  "evidence": {"ciRun": null, "deviceRun": null}
}
```

The matrix describes the **initializer's** status, not every export the upstream engine offers. Promotions are per engine + target + representative feature set. An Android phone result does not promote tablet, iPhone, browser, console or online multiplayer.

## Minimal `game.json` v2 proposal

Use v2 only for new two-engine decisions. v1 files and `init.mjs --config` semantics remain accepted. This proposal keeps only fields needed to build or reject an Android neutral starter:

```json
{
  "version": 2,
  "idea": "A small touch game",
  "appName": "Small Touch Game",
  "appId": "io.github.elmochilyas.smalltouchgame",
  "genre": "other",
  "dimension": "2d",
  "players": "single",
  "target": "android-phone",
  "input": "touch",
  "engine": "godot"
}
```

`appId` is derived as a **suggestion** under `io.github.elmochilyas`, checked against the destination/native project and confirmed before writing; a name collision must be resolved. Accepted v2 values for the first build are 2D, solo/local, Android phone and touch. The interview can understand other ideas, but the selection result remains guided or unsupported until proven. No speculative `requirements`, ads, analytics, online-server or content-generation fields. Store engine/tool pins in the registry and generated lock/manifest, not as conflicting user-editable config fields. A small balance/config file may contain the tap target/counter settings; it is not a generic module system.

Migration is explicit: preserve the original v1 file, map only common fields if the user chooses to convert, display the proposed v2 diff and ask for any new facts. No automatic overwrite or fallback engine. The classic `--app-id`/`--app-name` path continues to work. The separate v1 maintenance fix removes floating dependency ranges without changing this schema.
