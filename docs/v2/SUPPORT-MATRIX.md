# Narrow support matrix

**Design, 2026-12-31. Only Phaser, Godot, Unity, Unreal and Roblox are in the initial matrix/registry.** This is the initializer's status, not a claim that an engine lacks upstream export ability. `E` = existing build path with incomplete physical-device proof; `E*` = existing **blank 2D Android shell only**, no genre gameplay; `G` = guided advice, **nothing generated**; `—` = the engine cannot meet that exact target/dimension as described. `G → E1` is a possible Phase 1 promotion **after** adapter/build tests; Phase 0.5 manual proof alone does not promote it. No `S` is claimed until a physical target run and pushed-green-CI evidence are recorded.

Phaser here means the existing **Phaser 3 + Capacitor** path. Phaser 4 stays a research note within that engine, not another matrix column. A neutral starter has one verified touch interaction; it is never described as a complete puzzle, RPG or platformer.

## Genre × engine, small offline/solo version

The table shows what this initializer can currently provide or guide for an **Android phone**. For a different device, apply the device table too. Genre changes the design document, but does not magically add genre gameplay to a neutral starter.

| Genre | Phaser | Godot | Unity | Unreal | Roblox |
|---|---|---|---|---|---|
| runner | E runner | G | G | G | G |
| platformer | E* | G | G | G | G |
| puzzle | E* | G | G | G | G |
| card / board | E* | G | G | G | G |
| tower defense | E* | G | G | G | G |
| shooter | E* | G | G | G | G |
| racing | E* | G | G | G | G |
| RPG | E* | G | G | G | G |
| strategy | E* | G | G | G | G |
| simulation | E* | G | G | G | G |
| sports | E* | G | G | G | G |
| fighting | E* | G | G | G | G |
| rhythm | E* | G | G | G | G |
| narrative | E* | G | G | G | G |
| idle | E* | G | G | G | G |
| educational | E* | G | G | G | G |
| party | E* | G | G | G | G |
| sandbox | E* | G | G | G | G |
| other | E* | G | G | G | G |

These broad `G` entries mean only that a small custom version is plausible with an appropriate target; the dimension/network/licence filters still apply. A large game needs separate content and performance work. Phase 1 targets a neutral Godot Android starter, not implementation of all 19 genres.

## Engine × device, initializer status now / narrow plan

| Engine | Android phone | Android tablet | iPhone/iPad | Browser | Windows | macOS | Linux / Deck | Console | VR/AR |
|---|---|---|---|---|---|---|---|---|---|
| Phaser 3 + Capacitor | E runner, E* shell | G layout untested | G Mac/Xcode | G separate web route | G wrapper | G wrapper | G wrapper | — | — |
| Godot 4.8 | G → E1 neutral starter | G tablet untested | G Mac/Xcode | G later | G later | G later | G later | G kit/SDK | G headset |
| Unity 6.7 line | G account/install | G untested | G Mac/account | G | G | G | G | G licence/SDK | G headset |
| Unreal 5.9 | G large install | G untested | G Mac | G experimental source build | G | G | G | G SDK | G headset |
| Roblox rolling | G Roblox client, no APK | G Roblox client | G Roblox client | — standalone browser build | G Roblox client | G Roblox client | G platform dependent | G Roblox platform | G platform headset |

Phase 0.5 proves **manual Godot Android phone feasibility** or records a failure. Phase 1 may produce an experimental Godot Android starter. A phone result does not prove Android tablet or iOS. Browser and Windows exports remain later work. The existing Phaser web build runs in CI as part of Android-template tests; the initializer still refuses a web-only request.

## Feature × engine constraints

| Need | Phaser | Godot | Unity | Unreal | Roblox |
|---|---|---|---|---|---|
| 2D touch, offline | Existing Android runner/shell; only runner has gameplay | Phase 0.5 spike, then possible neutral Android starter | G account/install | G heavy for small 2D | G only inside Roblox client/account |
| 2.5D / 3D | — for the existing 2D template | G; native 3D export needs target test | G; strong 3D tooling, licence gate | G; large install/hardware | G 3D within Roblox platform |
| Turn-based / same-device local | E* shell except runner; mechanics untested | G now; test mechanics separately | G | G | G |
| Real-time action | Runner E; other genres E* shell | G, target performance untested | G | G | G |
| Online multiplayer | — existing offline template | G client/server architecture only | G service/server design | G server design | G hosted Roblox model, account required |
| Large content/complex simulation | — starter does not deliver content | G, content production separate | G | G | G, platform constraints |
| Gamepad / motion / VR input | G or — depending wrapper/target | G named hardware test | G named hardware test | G named hardware test | G platform-specific hardware test |
| Save, audio, accessibility, ads or purchases | Existing blank has local save only; other features need own tests | G until individually proven | G | G | G platform services |

**Combination rule:** device/host/licence and dimension/network feasibility are checked first. If any hard constraint fails, the engine is removed from buildable options. The final tier is no stronger than the least-proven required part. Extra engines from [RESEARCH.md](RESEARCH.md) are notes only, not hidden candidates. If only one option fits, show one; if none fits, say why and offer clearly changed-scope advice without generating a substitute.
