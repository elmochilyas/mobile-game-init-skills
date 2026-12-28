---
description: "Run mobile-game-init for any new game idea (question-driven) or explicit setup"
---

The user invoked `/init-mobile-game`.

Load the `mobile-game-init` skill and follow it exactly. If `mobile-game-init` is not installed, stop and tell the user to install the skill pack (see its README); do not scaffold or substitute another stack.

For a new game or game idea: do not write code, scaffold a project, or install anything yet. Use the skill's question-driven flow: infer the setup from the idea (including 3D, online multiplayer, browser/web, desktop, console, or other unsupported ideas), show the summary, ask the confirmation question, then write `game.json` and run `init.mjs --config game.json`. Unsupported ideas are handled by that flow too: confirm, run `init.mjs --config`, and relay its exit-2 advice; generate nothing and never build a web substitute.

User input after the command (may be empty; if present, use it as the game idea or setup request instead of re-asking):
$ARGUMENTS
