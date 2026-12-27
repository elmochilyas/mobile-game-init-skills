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

Copy everything from `skills/mobile-capacitor-scaffold/templates/` into your project root:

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

Edit `capacitor.config.json` and replace the placeholders:

```json
{
  "appId": "com.yourname.mygame",
  "appName": "My Mobile Game",
  "webDir": "dist"
}
```

- `appId` — reverse-domain bundle ID (e.g. `com.example.mygame`)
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
- `www/index.html`, `www/main.js`, `www/style.css` — playable game shell (Phaser + canvas)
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
