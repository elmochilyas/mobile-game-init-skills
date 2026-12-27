# Contributing to mobile-game-init-skills

Thanks for wanting to contribute! This skill pack helps people go from an empty folder to a Capacitor mobile game on a real phone. Here's how to get involved.

## Ways to contribute

- **Fix typos, clarify wording, or improve examples** in any SKILL.md or template
- **Add a new skill** (e.g. iOS build, Firebase integration, analytics)
- **Fix bugs** in scaffold scripts (`check-mobile-tools.js`, `run-gradlew.js`, `scaffold.js`)
- **Improve the CI workflow** (`.github/workflows/ci.yml`)
- **Update the router** orchestration logic

## Before you start

1. Check open issues to see if someone is already working on it
2. For anything bigger than a typo, open an issue first to discuss the approach
3. Fork the repo, create a branch, make your changes, then open a PR

## Repo structure

```
mobile-game-init-skills/
├── router/SKILL.md                    # Entry point + orchestration logic
├── skills/*/SKILL.md                  # Individual skills (8 skills)
├── skills/mobile-capacitor-scaffold/templates/  # Project templates (copied into new projects)
├── .github/workflows/ci.yml           # CI: skill discovery, fresh scaffold, debug APK
├── AGENTS.md / CLAUDE.md / copilot-instructions.md  # Agent configs
├── .opencode/commands/init-mobile-game.md        # OpenCode slash command
├── .cursor/rules/mobile-game-init.mdc            # Cursor rule
├── .windsurf/rules/mobile-game-init.md           # Windsurf rule
├── .vscode/tasks/mobile-game-init.code-tasks     # VS Code tasks
└── LICENSE / CONTRIBUTING.md / CODE_OF_CONDUCT.md
```

## Making changes to skills

Every skill has YAML frontmatter:

```yaml
---
name: skill-name
description: "Quoted description string."
---
```

- `name` must match the folder name
- `description` must be **quoted** (colons in descriptions break YAML parsing)
- Keep descriptions concise — they show in `npx skills add --list`

## Making changes to templates

Templates live in `skills/mobile-capacitor-scaffold/templates/`. They are copied verbatim into new projects, so:

- Use `{{APP_ID}}` and `{{APP_NAME}}` placeholders (replaced by `scaffold.js`)
- Include dotfiles (`.gitignore`) — they are copied too
- Scripts must be cross-platform (Node, not bash/PowerShell)
- `webDir` must be `"dist"` (Vite build output)

## Testing your changes

Before opening a PR, verify:

```sh
# 1. All skills discoverable
npx skills add elmochilyas/mobile-game-init-skills --list

# 2. Fresh scaffold builds
mkdir /tmp/test-scaffold
cp -r skills/mobile-capacitor-scaffold/templates/* /tmp/test-scaffold/
cd /tmp/test-scaffold
node scripts/scaffold.js --app-id com.test.mygame --app-name "Test Game"
npm install
npm run build
npm run build:android   # requires JDK 21 + Android SDK 37
```

## Opening a PR

1. Describe what changed and why
2. Link to any related issue
3. Mention what you tested (skill discovery, scaffold build, etc.)
4. A maintainer will review and merge

## Code of conduct

Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## License

MIT — see [LICENSE](LICENSE).
