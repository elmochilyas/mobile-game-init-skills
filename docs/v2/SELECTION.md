# Short interview and ordered selection rules

**Proposal, 2026-12-31.** These are design examples, not output of an implemented v2 selector. Use only the five engines in [SUPPORT-MATRIX.md](SUPPORT-MATRIX.md). The first target is Android phone; a generated result is a **neutral starter with one verified interaction**. A guided result is advice only. No weighted scores, hidden model judgement or forced second choice.

## Interview

Extract what the idea already states, show the inference in plain words, and ask **one question at a time** only when its answer changes eligibility or the project. Every question allows “I don't know” and a correction; unknown is recorded, not silently changed to a default. Order is adaptive:

1. “Where must the first version run: Android phone, browser, Windows, iPhone/iPad, Roblox, or somewhere else?” Ask only if the idea does not say.
2. “Is it 2D, 3D, or 2D play with 3D visuals?” Ask only if unclear.
3. “Solo, together on one device, or online from different devices?” Ask only if unclear. Online triggers a follow-up about real-time versus turns because it needs a server/platform path.
4. Ask about a named headset/console, unusual input, budget or required account only when a candidate depends on it.
5. Explain the neutral starter and ask the user to confirm the inferred target, engine choice, name and suggested unique app ID under **`io.github.elmochilyas`** before writing anything.

If the answer is “I don't know,” show a small recommended first target (Android phone for this user), explain its limit, and ask for confirmation. A required unknown such as console SDK or Unity plan eligibility cannot be assumed away. The agent may give advice without generating a project.

## Ordered code rules

1. **Hard feasibility:** remove engines without the exact target/runtime, required host/hardware, dimension or input support. An iOS build needs an authorized Mac route; a console build needs vendor access/kit. Roblox is eligible only for a Roblox experience, not a standalone APK.
2. **Network and terms:** remove offline templates for a required online game. Check server/service or Roblox account path. Remove engines that violate a known licence/budget rule; pause on unresolved terms rather than guessing.
3. **Initializer capability:** for “build now,” keep only routes with a working adapter and tested target. Before Phase 1, that is the current Phaser Android 2D route (runner gameplay or blank neutral shell). Godot becomes buildable only after Phase 0.5 findings are implemented and verified in an adapter. Unity, Unreal and Roblox remain guided.
4. **Order survivors:** buildable before experimental before guided; within a tier prefer stronger evidence on the exact target, fewer new tools/accounts, then the user's stated preference, then lower known cost, then engine ID alphabetically. No numeric weights. Show the first **one or two** feasible choices with reason, cost, limit and tier. One is fine if only one fits.
5. **No survivors:** report the failing constraint and exit 2 with no files. Offer a closest alternative only when its changed requirement is explicit. Do not present a desktop prototype as a console release or a 2D shell as a 3D game.

The ordered rule trace (`target`, `dimension`, `network`, `terms`, `adapter`, evidence and final order) is included in the future result so identical inputs and registry revision yield identical choices. The current v1 `rules.mjs` remains unchanged until Phase 1.

## Twenty example ideas

All examples assume Windows, no Mac/console kit/VR headset, one Android phone, no paid accounts, and no newly installed engine. **E** is the current Phaser runner; **E*** is its blank Android shell with one interaction but no requested-genre gameplay; **G** is instructions only and generates nothing. “Free” covers the engine fee only; custom mechanics/content take development time. An account or server may add cost. Choices below are in the required order: buildable first when one exists. A second guided option is shown only when it helps; no second option is fabricated.

| # | Idea and hard need | First feasible option, cost/limit/tier | Optional second or honest alternative |
|---|---|---|---|
| 1 | 2D runner on Android phone | **Phaser 3**: existing runner; free + adaptation time; phone launch proof pending; **E**. | **Godot**: free native 2D path, no adapter yet; **G**. |
| 2 | 2D platformer on Android phone | **Phaser 3**: free neutral shell; platforming still to build; **E***. | **Godot**: free 2D physics path; no adapter; **G**. |
| 3 | Match-three puzzle on Android phone | **Phaser 3**: free neutral shell; matching rules absent; **E***. | **Godot**: free native UI alternative; no adapter; **G**. |
| 4 | Offline card/board game on Android phone | **Phaser 3**: free neutral shell; card rules absent; **E***. | **Godot**: free alternative; no adapter; **G**. |
| 5 | Tower defense on Android phone | **Phaser 3**: free neutral shell; waves/pathfinding absent; **E***. | **Godot**: free 2D path; no adapter; **G**. |
| 6 | 2D shooter on Android phone | **Phaser 3**: free neutral shell; shooting/performance untested; **E***. | **Godot**: free native action path; no adapter; **G**. |
| 7 | 3D racing on Android phone | **Godot**: free 3D export possible; no adapter or device performance proof; **G**, no build now. | **Unity**: Personal may be free if eligible; account/install needed; **G**. Phaser is ineligible. |
| 8 | 2.5D RPG on Windows | **Godot**: free scene/depth path; no Windows adapter; **G**, no build now. | **Unity**: Personal eligibility and install; **G**. |
| 9 | Turn-based strategy in browser | **Godot**: free web export, browser constraints and adapter untested; **G**, no build now. | **Phaser 3**: free browser framework, but initializer has no web-only route; **G**. |
| 10 | Large 3D city simulation on Windows | **Unity**: Personal eligibility + large content effort; no adapter; **G**. | **Unreal**: royalty terms + large install/content effort; **G**. Neither builds a finished city. |
| 11 | Touch football game on Android phone, view unspecified | Confirm **2D or 3D** first. For 2D, Phaser free neutral shell, gameplay absent; **E***. | For 3D, Godot free but no adapter; **G**. These are conditional, not simultaneous choices. |
| 12 | Local two-player fighting game on Android phone | **Phaser 3**: free neutral shell; two-player controls/combat absent; **E***. | **Godot**: free native input path; no adapter; **G**. |
| 13 | Rhythm game on Android phone | **Phaser 3**: free neutral shell; rhythm timing/calibration absent; **E***. | **Godot**: free audio/input path; physical latency untested; **G**. |
| 14 | Choice narrative on Android phone | **Phaser 3**: free neutral shell; writing/branching absent; **E***. | **Godot**: free scenes/UI path; no adapter; **G**. |
| 15 | Idle clicker on Android phone | **Phaser 3**: free neutral shell; economy/progression absent; **E***. | **Godot**: free native UI/save path; no adapter; **G**. |
| 16 | Educational drawing game on iPad | **Godot**: free engine, Mac/cloud Mac and iPad test required; **G**, no Windows build now. | **Phaser + Capacitor iOS**: free engine, Mac/Xcode required; **G**. |
| 17 | Online party game on Android + browser | **No buildable route now.** Godot client + server is possible but server/adapter/tests absent; free engine + hosting/time; **G**. | Phaser client + separate server has web reach but existing template is offline; hosting/time; **G**. |
| 18 | Roblox sandbox with online friends | **Roblox Studio** fits Roblox distribution; free Studio, account needed, no standalone APK; **G**, no build now. | If the user changes to an **offline Android** sandbox, Godot is a free guided alternative; it is not Roblox multiplayer. |
| 19 | 3D console release with no dev kit | **No exact build path.** Changed target: Unity Windows prototype; Personal eligibility + time; **G**. | Changed target: Unreal Windows prototype; royalty terms + large install; **G**. Neither is a console release. |
| 20 | VR sports game on an unnamed headset | **No exact build path.** Changed target: Godot desktop 3D prototype; free + time, no headset test; **G**. | Changed target: Unity desktop 3D prototype; Personal eligibility + time; **G**. Name the headset before XR selection. |

Examples #7–10 and #16–20 provide advice only under today's initializer. The future selection code may return one suitable option, two, or none; it never creates a project for a guided-only result. Phase 0.5 tests only the narrow Godot Android feasibility needed to decide Phase 1.
