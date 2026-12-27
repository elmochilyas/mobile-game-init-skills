# mobile-android-build

Build a debug or release Android APK / AAB from a Capacitor project.

## When to use

After `mobile-capacitor-scaffold` and after making changes to `www/`. Use debug builds for testing on your own phone; release builds only if you have signing set up (see `mobile-publish-prep`).

## Requirements

- `mobile-capacitor-scaffold` completed
- `JAVA_HOME` set to JDK 21
- `ANDROID_HOME` set to Android SDK

## Steps

### 1. Sync Capacitor with native

From the project root:

```sh
npx cap sync android
```

This copies the latest `www/` assets into `android/app/src/main/assets/public`.

### 2. Build debug APK

Windows (PowerShell):

```sh
cd android
.\gradlew.bat assembleDebug
```

macOS / Linux:

```sh
cd android
./gradlew assembleDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`

### 3. Build release APK / AAB (optional, requires signing)

```sh
cd android
.\gradlew.bat assembleRelease   # Windows
./gradlew assembleRelease       # macOS / Linux
```

Output: `android/app/build/outputs/apk/release/app-release-unsigned.apk`

Signing is required to install a release APK. See `mobile-publish-prep` for keystore setup.

## Output

- Debug: `app-debug.apk` (installable on any device with USB debugging enabled)
- Release: unsigned APK / AAB (needs signing before install)

## Next

Call `mobile-device-test` to install the debug APK on a real phone.

## Capabilities

None (build only).
