# Risks and scope cuts

**2026-12-31.** These are design judgements. Phase 0.5 is a throwaway test, not an adapter release. A failed spike is useful if its exact failure and manual steps are recorded.

| Risk | Evidence needed | Cut or response |
|---|---|---|
| Godot 4.8 and the existing JDK/SDK do not export together | Headless debug export log, exact editor/template/SDK versions, APK hash. | Stop and request approval for only the confirmed missing SDK package or JDK 17; do not auto-install a second toolchain. |
| Phone is disconnected or not authorized | `adb devices -l` shows one authorized serial; package launches and touch changes counter 0 → 1. | Report Phase 0.5 incomplete, never call a desktop preview a phone pass. |
| Debug export works in GUI but not headless | Save preset and exact CLI output. | Record GUI step as a limitation; do not build an adapter on an unproven CLI assumption. |
| APK installs but wrong package/scene or no interaction runs | Inspect installed package/foreground app and capture before/after screen plus fresh run marker. | Fail spike; installation alone is not proof. |
| Phase 0.5 code leaks into production | Spike lives outside existing `skills/` and `templates/`; docs contain findings only. | Keep spike throwaway until reviewed, then implement a fresh minimal adapter contract in Phase 1. |
| Floating Phaser/Capacitor ranges change v1 builds | Separate v1 fix with exact package versions and copied lockfiles; fresh `npm ci`, built game tests and CI on pushed commit. | Freeze current working 3.x line; no Phaser 4 migration in this fix. |
| Old projects break during adapter work | Golden v1 CLI/config/output tests and installed-skill path checks. | Keep existing v1 route as a facade; postpone v2 fields not needed by Phaser/Godot Android. |
| Same generated app ID replaces another game | Confirm unique ID under `io.github.elmochilyas`; inspect destination and installed package before writing/installing. | Require explicit suffix when a collision is found. |
| A neutral starter is described as a full genre game | Smoke test verifies one interaction and `GAME.md` states what gameplay is missing. | Keep genre implementation outside initializer acceptance. |
| Option list contains an unbuildable engine | Ordered hard filters and a visible guided label. One viable option is allowed. | Show one or none; do not invent a second option or substitute target. |
| CI/local/device reports disagree | Preserve command output, artifact hash, commit SHA, CI run and phone evidence separately. | Keep route experimental until pushed CI and exact target run pass. |
| Scope expands into six agents, modules and many engines | Initial registry/matrix contain only five engines; Phase 1 implements Phaser/Godot Android needs. | Defer extra agents/modules and all other engines. |
| Licence, accounts and closed hardware block a suggested path | Official source dates and account/hardware gates in research/selection. | Guided advice only for Unity/Unreal/Roblox until the user approves their prerequisites. |

The attainable promise is **a neutral starter that runs and responds once on the chosen target**, plus a truthful explanation when the target cannot be built here. A full RPG, online service, console release or XR game is much larger work. “Supported” applies to the exact engine + target + tested interaction, not to a genre label or an engine's marketing platform list.

If the Godot spike fails and needs more software, stop at the documented failure and ask before installing it. If it passes, Phase 1 remains narrow: Phaser and Godot Android phone only. Later engines or features require their own evidence and approval.
