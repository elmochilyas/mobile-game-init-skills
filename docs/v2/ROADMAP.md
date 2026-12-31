# Revised roadmap

**2026-12-31.** Stop after each phase for review. The first target is the user's **Android phone**. The first generated game is a **neutral starter with one real interaction**, not a genre-specific game. The mobile package namespace is **`io.github.elmochilyas`**. No software, SDK package, account, paid service or adapter is installed or built by these documents.

## Phase 0 — research and design (this commit)

Deliver the six `docs/v2/` documents. Verify source links, existing code behavior and the local prerequisite inventory. Approval of Phase 0 means permission to begin Phase 0.5 **only after reviewing its install list**; it does not authorize any download by itself.

## Phase 0.5 — throwaway Godot feasibility spike (next, approval required)

**Question:** Can Godot 4.8 on this Windows machine create a tiny 2D Android project, export a debug APK headlessly, and prove a touch interaction on the Samsung phone? This is a learning experiment outside the repo's production code. It does **not** add a Godot adapter, registry logic or generic initializer.

**Install list to approve before starting:**

1. Official **Godot 4.8 Windows x86_64 standard editor** and matching **4.8 export templates** from the [release page](https://godotengine.org/download/archive/4.8-stable/). Use GDScript; no .NET SDK. Download size and hashes must be checked at the source before download. Keep the executable in a clearly named local tools folder or a throwaway spike folder and record the exact path.
2. **Nothing else initially.** Reuse installed Temurin JDK 21 and Android SDK/adb. Configure Godot to point at them and attempt the headless prebuilt debug APK export.
3. **Only if the export requires it:** request a second approval for the missing Android SDK packages listed in the [Godot 4.8 Android guide](https://docs.godotengine.org/en/4.8/tutorials/export/exporting_for_android.html): build-tools 36.1.0, Android platform 36, NDK 29.0.14206865 and CMake 3.22.1. If JDK 21 causes a confirmed incompatibility, request approval for JDK 17. Do not use Godot's automatic setup without approval; it downloads tools.

No Godot executable was found on PATH; export-template installation was not checked. The documented Android SDK 36 packages were not listed by `sdkmanager --list_installed`. `adb devices -l` currently reports no device, so the user must connect the Samsung and authorize USB debugging. There is ample reported free disk (~172 GiB on C:), but exact download sizes are unconfirmed. No paid account or store setup is needed for a local debug APK.

**Procedure after approval, in PowerShell 5.1 (one command per line):**

1. Record download URLs, versions, hashes, install/extract locations, every GUI setting and prompt, commands, output, time and errors in a dated `docs/v2/GODOT-SPIKE-RESULT.md`. Record manual retries rather than silently changing the plan. Keep the experiment project under a separate temporary path, outside `skills/` and `templates/`.
2. Create a minimal Godot 2D GDScript project: one scene, visible label/button or tap target, and an on-screen tap counter that changes from 0 to 1. Log a unique run marker and the new count. Set Android package ID **`io.github.elmochilyas.godotspike`**, checking for an existing package before installing. Add a named Android debug export preset. Keep any debug signing material outside the repo.
3. Check `godot --version`, Java/SDK paths and export template version. Use the [official CLI pattern](https://docs.godotengine.org/en/4.8/tutorials/editor/command_line_tutorial.html): `& $GodotExe --headless --path $SpikeRoot --export-debug Android "$SpikeRoot\build\spike-debug.apk"` after creating the output folder. Capture exit code, logs, APK path and SHA-256. A GUI export alone does not pass this gate.
4. Connect/authorize the phone and record `adb devices -l`, model and Android version. Install with `adb -s <serial> install -r <apk>`, verify the exact package is installed, launch it, and confirm it is foreground. Capture a before screenshot, tap the actual target by touch (manually or with `adb shell input tap`), capture an after screenshot and the matching fresh log marker. Assert **counter 0 → 1** on the running APK. A repeated/stale log line or only an install success does not pass.
5. Write the result: PASS only if headless export, install, launch and verified touch all succeed. Otherwise report the exact failing step, logs and what extra tool/manual action would be needed. Record which steps an eventual adapter could automate and which require GUI, permissions or a human. Keep result evidence; remove the throwaway project only after its logs/screenshots/hashes are preserved and the user has reviewed the result.

**Acceptance:** one fresh minimal project, headless Android **debug** APK, confirmed package/scene, actual tap counter change on the physical phone, and complete manual-step/problem log. No CI or reusable adapter is claimed for a local spike. If the phone is unavailable, stop before claiming success; a desktop/window test may inform troubleshooting but does not satisfy this phase.

## Separate v1 maintenance fix — exact pins and generated lockfile

After the spike review, make a small independent change to the **existing Phaser/Capacitor v1 templates**, not the new adapter architecture. Replace `^` ranges for Phaser and all Capacitor packages with exact versions chosen from a successful baseline build; put a `package-lock.json` into **both** runner and blank templates, with generated project identity placeholders handled safely. Use `npm ci` for clean installs where a lockfile is present. Do not silently upgrade Phaser 3 to Phaser 4. The likely starting pins from current files are Phaser 3.80.0, Capacitor core/CLI/Android/iOS 9.2.1 and `@capacitor/app` 9.0.3, but verify that this exact combination builds before freezing it.

**Acceptance:** fresh runner and blank folders install from the copied lockfiles; their actual dependency versions match pins; built output and APK still work; no shared app ID; Node 24 and 26 CI jobs are green on the pushed maintenance commit; phone launch/touch regression is recorded when the phone is available. Treat this as its own commit/CI run so a pinning failure cannot be confused with the later adapter work.

## Phase 1 — minimum shared Phaser/Godot path, after Phase 0.5

Use the spike findings to implement only the common path needed by **Phaser and Godot for Android phone**: a small engine registry with exact tested versions and source dates; ordered eligibility rules; a minimal `game.json` v2; the six adapter actions; and a neutral starter with one interaction. Keep v1 `game.json`, classic CLI and generated behavior working. Godot can begin experimental only after it builds through the adapter. Phaser v1 remains its own path until parity is proven. Use `io.github.elmochilyas` for newly confirmed IDs, with collision checks.

**Acceptance:** one documented command from empty folder to build for each supported adapter; smoke test checks engine, project ID, selected scene/config and the interaction on the running result; unsupported requests create nothing; local phone proof for Android; green CI on the pushed commit. Record exact commands, output, commit, CI URL and device evidence. **Do not** implement weighted scoring, extra save/ads/purchase/analytics modules, six-agent integrations, or a Phaser 4 port in this phase. Keep the already-working OpenCode route and explicit command operational; broad agent testing is later.

**Inputs:** Phase 0.5 findings and approval to implement; no additional engine download expected if Godot is already installed. Review any new tool request separately.

## Later phases (separate approvals)

- **Phase 2:** Godot web and Windows exports, then 3D only with separate tests. A Windows or browser run does not prove Android tablet, Steam Deck, macOS or Linux.
- **Phase 3:** Unity, if its account, exact editor patch, large install and licence eligibility are acceptable. Begin with a small Android/Windows neutral starter.
- **Phase 4:** iOS only with an authorized Mac/cloud Mac, Xcode, signing and device test.
- **Phase 5:** Unreal and Roblox remain guided until hardware/account/workflow evidence justifies an adapter. Console and XR targets require their own hardware and approvals. Revisit other engines only for a concrete need.

Each later adapter must pass the same fresh-folder, real-output identity/interaction, pushed-green-CI and actual-target gate before its route is marked supported. Publishing, paid services and accounts are never implied by a build approval.
