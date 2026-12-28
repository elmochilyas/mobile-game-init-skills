---
name: mobile-capacitor-scaffold
description: "Scaffold a new Capacitor mobile game project from templates: Vite + Phaser game shell, package.json with cross-platform scripts, capacitor.config.json with webDir pointing to the Vite build output, and AGENTS.md with the router instruction. Requires mobile-env-setup to be complete first."
---

# mobile-capacitor-scaffold

Scaffold a new Capacitor mobile game project with a Vite + Phaser web game shell.

## When to use

After `mobile-env-setup` is complete. Creates the project structure for a web-based mobile game wrapped in Capacitor for Android (and iOS on macOS).

## Requirements

- `mobile-env-setup` completed (Node 24+, JDK 21, Android SDK)

## Steps

### 1. Create the project folder

```sh
mkdir my-mobile-game
cd my-mobile-game
npm init -y
```

### 2. Copy the templates

Two template sets live in this skill:

| Set | Use when |
|---|---|
| `templates/` | The supported runner game (default; also the no-config `init.mjs` command) |
| `templates-blank/` | Experimental blank starter for other 2D genres — title, pause, save, back button, **no runner gameplay** (selected automatically by `init.mjs --config` for experimental configs) |

Copy everything from the chosen set into your project root (example uses the runner set):

```sh
cp -r path/to/mobile-game-init-skills/skills/mobile-capacitor-scaffold/templates/* .
```

On Windows (PowerShell):

```powershell
Copy-Item -Recurse -Force "path\to\mobile-game-init-skills\skills\mobile-capacitor-scaffold\templates\*" .
```

### 3. Install dependencies

```sh
npm install
```

This installs `@capacitor/core`, `@capacitor/cli`, `@capacitor/android`, `@capacitor/ios`, `@capacitor/app`, `vite`, and `phaser`.

### 4. Configure app ID and name

Edit `capacitor.config.json` and set your app identity:

```json
{
  "appId": "com.yourname.mygame",
  "appName": "My Mobile Game",
  "webDir": "dist"
}
```

- `appId` — reverse-domain bundle ID (e.g. `com.example.neonrunner`). `com.example.mygame` and `My Mobile Game` are placeholders: `init.mjs --config` treats them as absent and derives `appName`/`appId` from your `game.json` idea, logging the derivation. If `capacitor.config.json` already contains real values that differ from `game.json`, init stops (exit 1) naming both — fix one side to match or use a new empty folder; it never builds one identity while printing another.
- `appName` — display name for the app icon
- `webDir` — must be `"dist"` (the Vite build output)

### 5. Add native platforms

```sh
npx cap add android
```

On macOS with Xcode installed:

```sh
npx cap add ios
```

### 7. Build the web assets and sync

```sh
npm run build
npx cap sync
```

This runs Vite to build `www/` → `dist/`, then copies `dist/` into the native projects.

## Output

- `capacitor.config.json` — Capacitor config with `webDir: "dist"`
- `package.json` — dependencies + cross-platform npm scripts
- `vite.config.js` — Vite build config
- `www/index.html`, `www/main.js`, `www/style.css` — playable game shell (Phaser + canvas); the blank set's `main.js` is a starter shell (title/pause/save/back button, no gameplay) with no `coin-logic.mjs`/`spawn-logic.mjs`
- `android/` native project (Gradle)
- `ios/` native project (Xcode, macOS only)

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Start Vite dev server on localhost:5173 |
| `npm run build` | Build `www/` to `dist/` with Vite |
| `npm run sync:android` | `npx cap sync android` |
| `npm run build:android` | `npm run build` + `npx cap sync android` + Gradle debug APK (Windows, macOS, Linux) |
| `npm run test:device` | `adb install -r` the debug APK |
| `npm run check:tools` | Cross-platform Node version checker (Node 24+, JDK 21, Android SDK 37) |

## Next

Call `mobile-android-build` to build a debug APK, or `mobile-device-test` to install on a real phone.

## Capabilities

None (scaffolding only).
