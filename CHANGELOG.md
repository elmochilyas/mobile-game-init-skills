# Changelog

## 1.1.1 (2026-12-29)

- Node.js version checks now compare the major version numerically (`>= 24`) instead of matching only `24.x` in `skills/mobile-game-init/init.mjs`, both `check-mobile-tools.js` template scripts, `skills/mobile-env-setup/check-mobile-tools.sh`, and `skills/mobile-env-setup/check-mobile-tools.ps1`. Older versions now report the detected version and state that Node.js 24 or higher is required.
- JDK 21 version checks across all five checkers now accept both `21.0.x` and plain `"21"` (e.g. `openjdk version "21"`) while rejecting non-21 JDKs (including ones whose build dates contain `21`). Fixed `check-mobile-tools.ps1` stderr capture (`$ErrorActionPreference = 'Continue'`) and `$script:exitCode` scoping on Windows PowerShell 5.1, and replaced non-POSIX `\d` in `check-mobile-tools.sh`'s `adb` check.
- Added `"engines": { "node": ">=24" }` to root `package.json` (and `package-lock.json`), `templates/package.json`, and `templates-blank/package.json`.
- Added `tests/test-version-checks.mjs` covering Node 22 (fail), 24, 25, 26+ (pass), JDK `21.0.x` / plain `"21"` (pass), non-21 JDKs (fail), and `engines.node` across unit and CLI shims for all five checkers.
- CI now runs `init-twice` (including `check-mobile-tools.sh` and `npm run check:tools`) and `config-init` APK builds on both Node 24 and Node 26 without hiding failures, and runs `tests/test-version-checks.mjs`.

## 1.1.0 (2026-12-28)

- Question-driven initializer (`init.mjs --config`): adaptive interview via `questions.json`, infer-and-confirm summary (~3 questions for a card game), per-game `appName`/`appId` derived from the idea, `GAME.md` generation that never overwrites an edited file (writes `GAME.new.md` instead), Android `orientation` applied to manifest + web shell.
- `rules.mjs`: deterministic routing — runner = supported, other 2D genres = experimental blank starter, 3D/online/non-Phaser/no-android = advice-only (exit 2).
- `init.mjs`: treats `My Mobile Game` / `com.example.mygame` in `game.json` as placeholders and derives from the idea; stops with exit 1 when `game.json` and `capacitor.config.json` disagree on identity; never generates anything for unsupported/invalid configs.
- Blank starter template set (`templates-blank/`): title scene, pause/save, back button, no runner gameplay.
- CI: `config-init` job builds APKs via `--config` for runner + blank starter + placeholder identity; behavior tests include `test-questions.mjs`, `test-app-identity.mjs`, Playwright games in both orientations; `init-twice` installs the skill pack from `$GITHUB_WORKSPACE`.
- Agent-facing docs: `mobile-game-init` description leads with trigger phrases and the ask-before-coding rule; router points new game ideas to `mobile-game-init`; `questions.json` is the single source for question wording/options/defaults.
- Explicit trigger for any game idea (including 3D, online, browser/web, desktop, iOS, console): both skill descriptions now name those cases and handle unsupported ideas with exit-2 advice, never a substitute web project. New `install-commands.mjs` installs `/init-mobile-game` for OpenCode, Claude Code, and Gemini CLI, plus an explicit-invocation `init-mobile-game` skill wrapper for Copilot CLI, Cursor, and Codex; idempotent, backs up differing files, supports `--dry-run`, `--home`, `--agents`, `--project`. `tests/test-command-install.mjs` covers descriptions, renders, targets, idempotency, backups, CLI, and project-local drift; wired into CI.
- Unsupported inferred setups are explained right away and never confirmed: new `unsupportedNext` meta-question offers a supported 2D version, advice on an engine that fits the original idea, or stop (only the 2D reframe goes on to `confirmSetup`; `init.mjs` exit 2 stays the backstop). 3D advice names 3D engines only — the "never Phaser for a 3D idea" rule lives in the SKILL.md files, never in user-visible option text; `questions.json` option descriptions carry no agent-only notes. `tests/test-unsupported-flow.mjs` covers the flow and is wired into CI.
- README: added a Status section (tested with one physical phone, Samsung SM-S911B, and OpenCode; cheap/low-end phones, other agents, and other users are untested) and a troubleshooting row for plugins that act automatically in empty folders (such as Vercel's) and override the setup questions — disable them or use `/init-mobile-game`.

## 1.0.0 (2026-12-28)

- Initial tagged release of the mobile-game-init-skills pack: 10 skills, one-command setup (env check → scaffold → install → build → device test), idempotent, works from any install path.
