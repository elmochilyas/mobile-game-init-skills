# mobile-capacitor-scaffold

Scaffold a Capacitor mobile game project with a web game shell (HTML/JS/CSS in `www/`).

## When to use

After `mobile-env-setup`. Creates the project structure for a web-based mobile game wrapped in Capacitor for Android (and iOS on macOS).

## Requirements

- `mobile-env-setup` completed (JDK 21, Android SDK, Node 20+)

## Steps

### 1. Create the project folder

```sh
mkdir my-mobile-game
cd my-mobile-game
npm init -y
```

### 2. Install Capacitor

```sh
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
```

### 3. Initialize Capacitor

```sh
npx cap init
```

Enter the app name and bundle ID when prompted (reverse-domain format, e.g. `com.example.mygame`).

### 4. Set the web directory

Open `capacitor.config.json` and ensure:

```json
{
  "appId": "com.example.mygame",
  "appName": "My Mobile Game",
  "webDir": "www",
  "server": {
    "androidScheme": "https"
  }
}
```

### 5. Add native platforms

```sh
npx cap add android
```

On macOS with Xcode installed:

```sh
npx cap add ios
```

### 6. Add your game files

Place your game HTML, JS, CSS, and assets in `www/`. The template in `templates/` includes a minimal game shell.

### 7. Sync native projects

```sh
npx cap sync
```

This copies `www/` into the native projects and generates `capacitor.config.json` inside them.

## Output

- `capacitor.config.json`
- `package.json` + `package-lock.json`
- `www/` game shell
- `android/` native project (Gradle)
- `ios/` native project (Xcode, macOS only)

## Next

Call `mobile-android-build` to build a debug APK, or `mobile-device-test` to install on a real phone.

## Capabilities

None (scaffolding only).
