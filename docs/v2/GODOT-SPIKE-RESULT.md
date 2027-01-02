# Godot 4.8 Android spike result

Status: **PASS**. The matching templates were SHA-512 verified; Godot exported a debug APK headlessly; the APK installed and launched on the connected Samsung phone; and a user-performed physical tap changed the visible counter from 0 to 1. The before and after screenshots and a matching fresh run marker are below. No Phase 1 adapter work was started.

## Approved files and locations

Official release: [Godot 4.8 stable](https://godotengine.org/download/archive/4.8-stable/). The release's `SHA512-SUMS.txt` was downloaded from [Godot's release assets](https://github.com/godotengine/godot-builds/releases/tag/4.8-stable) to `C:\Users\elmoc\Desktop\godot-4.8-spike\downloads\SHA512-SUMS.txt` (5,559 bytes). The release page's download link redirects to Godot's official `godot-releases.nbg1.your-objectstorage.com` host.

| File | Published size | Published SHA-512 | Status / install path |
| --- | ---: | --- | --- |
| `Godot_v4.8-stable_win64.exe.zip` | 70,001,334 bytes | `77434f7784af1cdec189904028a8ba1fe491c101d95eed480f9fe09d960eb33c06bd1115b03f5ad70a644315973b869296eb1cc9b8be45940b0acce4a0dd9b7a` | Independently matched with `Get-FileHash -Algorithm SHA512`; extracted to `C:\Users\elmoc\Desktop\godot-4.8-spike\tools\` |
| `Godot_v4.8-stable_export_templates.tpz` | 1,351,038,273 bytes | `1a9f118018565249d83751c9278940b08c1c00bf5c02951a55741a122cefed497fe7178832ec3818b3887f7adab03b0e4f07b0526080325292d2a08679f7e307` | SHA-512 matched both the resumable downloader and independent `Get-FileHash`; installed to `C:\Users\elmoc\Desktop\godot-4.8-spike\tools\editor_data\export_templates\4.8.stable\` |

The extracted standard editor is `C:\Users\elmoc\Desktop\godot-4.8-spike\tools\Godot_v4.8-stable_win64.exe` (159,709,848 bytes); its console launcher is 205,672 bytes. `_sc_` next to the executables enables [Godot self-contained mode](https://docs.godotengine.org/en/4.8/tutorials/io/data_paths.html), keeping editor data in the spike folder. `--version` returned `4.8.stable.official.6b1d9928d`.

The verified TPZ passed `ZipFile.testzip()` and contains `templates/version.txt` with `4.8.stable`. Its 36 files total 2,108,855,926 uncompressed bytes. The installed `android_debug.apk` template is 121,313,656 bytes. Extraction stripped the `templates/` prefix into the versioned portable editor path above. No Godot automatic Android/Java setup was invoked.

## Project and existing tools

Project text files are at `C:\Users\elmoc\Desktop\godot-4.8-spike\project\`: `project.godot`, `main.tscn`, `main.gd`, and `export_presets.cfg`. The one scene creates a visible `Counter: 0` label and a large `TAP` button. Pressing it increments the label and logs `GODOT_SPIKE_TAP marker=<run marker> count=<n>`. The Android package in the export preset is `io.github.elmochilyas.godotspike`, with prebuilt export (`gradle_build/use_gradle_build=false`).

The portable editor settings detected JDK path `C:\Users\elmoc\AppData\Local\Java\jdk-21` and SDK path `C:\Users\elmoc\AppData\Local\Android\Sdk`. Temurin Java reported `21.0.13.1`. `adb devices -l` reported `RFCTC0J9FST device ... model:SM_S911B`; the phone reported Android 17. The existing JDK versions, SDK package versions, environment variables, and agent settings were not changed. The two SDK packages added later were separately authorized and are recorded below. `godot --headless --path <project> --editor --quit` exited 0. A headless project run exited 0 and logged `GODOT_SPIKE_RUN marker=1798715470.757`; this was a script check, not the Android acceptance test.

## Command and problem log

1. An initial `gh release download` of the large assets remained at zero bytes and was cancelled. Direct `curl` without ranges and a request through the release-page redirect were slow. A Python `urllib` ranged attempt received `HTTP Error 403: Forbidden`. A 1 MiB `curl --range` request to the official mirror returned HTTP 206. The downloader now uses `curl` ranges, verifies `Content-Range` and each part's length, assembles the archive, and publishes it only if its SHA-512 matches `SHA512-SUMS.txt`.
2. The editor ZIP download completed and its SHA-512 matched. `Get-FileHash -Algorithm SHA512` matched the published value independently. The ZIP was extracted and `_sc_` was created. No .NET editor or other package was installed.
3. The matching template archive was resumed in 4 MiB ranges with: `python C:\Users\elmoc\Desktop\godot-4.8-spike\segmented_download.py https://godot-releases.nbg1.your-objectstorage.com/4.8-stable/Godot_v4.8-stable_export_templates.tpz Godot_v4.8-stable_export_templates.tpz 1351038273 C:\Users\elmoc\Desktop\godot-4.8-spike\downloads --chunk-mib 4 --workers 4`. The final run reported `Fetched 323 parts in 2087.7s` and `VERIFIED SHA-512 1a9f118018565249d83751c9278940b08c1c00bf5c02951a55741a122cefed497fe7178832ec3818b3887f7adab03b0e4f07b0526080325292d2a08679f7e307`. Earlier transfers stalled or ended early with `curl: (18) end of response with 3602016 bytes missing` and `curl: (18) end of response with 2870488 bytes missing`; completed ranges were retained and retried. An official GitHub release-asset download was also tried but remained at zero bytes and was cancelled. Incomplete files were not installed.
4. An earlier attempt to create an Android preset through **Project → Export → Add → Android** before templates were installed showed no preset. That attempt involved four editor clicks (Project, Export, Add, Android) and one Close click, before the current no-Computer-Use rule. The preset was then written directly as `export_presets.cfg`. All work under the current instruction uses PowerShell, Godot CLI, and text files.
5. A package query without `--user 0` failed with `java.lang.SecurityException: Shell does not have permission to access user 150` because the phone has a Secure Folder user. `adb shell am get-current-user` returned `0`; `adb shell pm list packages --user 0 io.github.elmochilyas.godotspike` returned no match. Future package checks specify user 0.
6. `sdkmanager --list_installed` listed `build-tools;36.0.0`, `build-tools;37.0.0`, `platform-tools`, and `platforms;android-37.0`. It also warned: `This version only understands SDK XML versions up to 3 but an SDK XML file of version 4 was encountered.` This command made no SDK change.
7. The first export command was `Godot_v4.8-stable_win64_console.exe --headless --path C:\Users\elmoc\Desktop\godot-4.8-spike\project --export-debug Android C:\Users\elmoc\Desktop\godot-4.8-spike\project\build\spike-debug.apk`. Its full output is saved at `C:\Users\elmoc\Desktop\godot-4.8-spike\project\build\export.log`. It returned `GODOT_EXIT=1` and no APK was created. The exact relevant error was:

   ```text
   ERROR: Cannot export project with preset "Android" due to configuration errors:
   Unable to find Android SDK package 'build-tools/36.1.0'.
      at: _fs_changed (editor/editor_node.cpp:1471)
   ERROR: Project export for preset "Android" failed.
      at: _fs_changed (editor/editor_node.cpp:1487)
   ```

   Approval was requested before installing `build-tools;36.1.0`.
8. After approval, `sdkmanager.bat --sdk_root=C:\Users\elmoc\AppData\Local\Android\Sdk 'build-tools;36.1.0'` exited 0. `sdkmanager --list_installed` confirmed the new package alongside the preexisting packages. Its SDK XML version warning remained; it did not block installation.
9. The unchanged headless export was retried; `export-2.log` records `GODOT_EXIT=1` and the exact error `Unable to find Android SDK package 'platforms/android-36'.` The user had conditionally approved that precise package. `sdkmanager.bat --sdk_root=C:\Users\elmoc\AppData\Local\Android\Sdk 'platforms;android-36'` exited 0, and `sdkmanager --list_installed` confirmed it. No other SDK package was installed.
10. The next export (`export-3.log`) returned `GODOT_EXIT=1` with: `ETC2/ASTC texture compression is required for Android export. In the Project Settings, search for 'ETC2' in the search field, or enable 'Advanced Settings', and go to Rendering > Textures > VRAM Compression to enable 'Import ETC2 ASTC'.` This was resolved in text by adding `textures/vram_compression/import_etc2_astc=true` under `[rendering]` in `project.godot`, using the [Godot setting name](https://github.com/godotengine/godot/blob/4.8/editor/import/resource_importer_texture.cpp). No editor click was required.
11. The same headless export command then returned `GODOT_EXIT=0` (`export-4.log`) and created `build\spike-debug.apk` (27,443,726 bytes; SHA-256 `f9d0eb6578135870389f42a68a5e65eb03b75933af023344654d93ffd3e90958`). Godot reported `ERROR: No project icon specified. Please specify one in the Project Settings under Application -> Config -> Icon`, but continued through `Signing debug APK...`, `Verifying APK...`, and `[ DONE ] export`. No custom icon was added to this throwaway project. `aapt dump badging` confirmed package `io.github.elmochilyas.godotspike`, versionCode 1, compileSdkVersion 36, and `arm64-v8a` native code.
12. `adb -s RFCTC0J9FST install --user 0 -r build\spike-debug.apk` returned `Success`; `adb shell pm path --user 0 io.github.elmochilyas.godotspike` resolved its installed `base.apk`. `cmd package resolve-activity --brief --user 0` resolved `io.github.elmochilyas.godotspike/com.godot.game.GodotAppLauncher`. An initial `monkey -p ... -c android.intent.category.LAUNCHER 1` launched the process but also injected an event that produced a tap log before the baseline screenshot. That run was **discarded as evidence**.
13. For a clean run, `adb shell am force-stop io.github.elmochilyas.godotspike` followed by `adb shell am start -n io.github.elmochilyas.godotspike/com.godot.game.GodotAppLauncher` returned `Starting: Intent { cmp=... }`. `pidof` returned 29445. `adb exec-out screencap -p` captured the before screenshot showing `Counter: 0`. The user then physically tapped the visible TAP button once and replied `tapped`. A second `adb exec-out screencap -p` captured `Counter: 1`. The fresh Android log lines were:

   ```text
   12-31 12:51:01.690 29445 29482 I godot : GODOT_SPIKE_RUN marker=1798721461.6902
   12-31 12:51:34.807 29445 29482 I godot : GODOT_SPIKE_TAP marker=1798721461.6902 count=1
   ```

   The PID and marker match this clean run; `pidof` still returned 29445 after the tap. This is the acceptance evidence, not the earlier injected event.

## Android export and phone evidence

The two phone screenshots contain only the full-screen spike app. They were copied into the repository as result evidence:

| Evidence | Visible count | Size | SHA-256 |
| --- | ---: | ---: | --- |
| [Before](evidence/godot-spike-before.png) | 0 | 25,160 bytes | `c9b888e74616871b6447acc8e331e36ee06b15279d400eea39ff8e5f37d4183b` |
| [After](evidence/godot-spike-after.png) | 1 | 24,226 bytes | `8e3889f3b1e7b5f194b29cee1489f0d17c9e439b4d6f7236c7f236be00921e3b` |

![Before: Counter 0](evidence/godot-spike-before.png)

![After: Counter 1](evidence/godot-spike-after.png)

## What this proves and what remains manual

The tested local path is: text project and export preset → matching Godot templates → existing JDK 21 and SDK plus the two approved SDK additions → headless debug APK → adb install and launch → user physical tap, screenshots and log check. Project creation, export, installation, launch, screenshots and log collection can be scripted. USB debugging authorization and the physical tap required the user. No GUI click was required in this run; the earlier failed editor-preset attempt is recorded above. This experiment does not establish an adapter, CI coverage, release signing, or store readiness.
