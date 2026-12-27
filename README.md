# mobile-game-init-skills

Agent skills and templates for bootstrapping a **Capacitor mobile game** development environment (build & test locally, no store publishing required).

## What's inside

- `router/SKILL.md` — entry point; routes requests to the right skill
- `skills/` — 7 skills: env setup, Capacitor scaffold, Android build, device test, asset pipeline, performance, publish prep
- `templates/` — `capacitor.config.json`, `package.json`, `.gitignore`, `AGENTS.md`
- `scripts/` — `check-mobile-tools.ps1` (Windows) and `check-mobile-tools.sh` (macOS/Linux)

## How to use

In any agent chat, start with:

> set up my machine for mobile game dev

The router loads `mobile-env-setup`, then `mobile-capacitor-scaffold`, then `mobile-android-build`, `mobile-device-test`, etc. as you progress.

## Install as a skill pack

```sh
npx skills add <your-org>/mobile-game-init-skills -g -y
```

Then add this line to your project's `AGENTS.md`:

```
For any mobile game development task, load the `mobile-game-router` skill first.
```

## Philosophy

- **Build and test first** — debug APK on a real phone before any store consideration
- **No publishing by default** — Play Store / App Store setup is optional and isolated in `mobile-publish-prep`
- **Cheap-phone friendly** — performance skill targets 60fps on low-end Android devices
# mobile-game-init-skills
