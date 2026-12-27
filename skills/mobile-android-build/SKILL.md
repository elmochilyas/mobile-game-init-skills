---
name: mobile-android-build
description: "Build a debug APK or release AAB/APK for Android from a Capacitor project. Requires mobile-capacitor-scaffold to be complete. Uses Gradle wrapper; keeps keystore passwords out of committed files."
---

# mobile-android-build

Build a debug APK or release AAB/APK for Android from a Capacitor project.

## When to use

After `mobile-capacitor-scaffold` and after making changes to `www/`. Use debug builds for testing on your own phone; release builds only if you have signing set up (see `mobile-publish-prep`).

## Requirements

- `mobile-capacitor-scaffold` completed
- `JAVA_HOME` set to JDK 21
- `ANDROID_HOME` set to Android SDK
- `node 24+` installed

## Steps

### 1. Sync Capacitor with native

From the project root:

```sh
npm run sync:android
```

This runs `npx cap sync android`, copying the latest `dist/` assets into `android/app/src/main/assets/public`.

### 2. Build debug APK

```sh
npm run build:android
```

This runs `npm run build` (Vite → `dist/`), `npx cap sync android`, then `./gradlew assembleDebug` from `android/`.

Output: `android/app/build/outputs/apk/debug/app-debug.apk`

### 3. Build release (optional, requires signing)

AAB (Google Play preferred):

```sh
cd android
./gradlew bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`

APK:

```sh
cd android
./gradlew assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`

Signing is required to install a release APK or upload an AAB. Configure `keystore.properties` (never commit real passwords):

```properties
storeFile=../my-app.keystore
storePassword=your-store-password
keyAlias=my-key
keyPassword=your-key-password
```

And reference it in `android/app/build.gradle`:

```groovy
android {
    signingConfigs {
        release {
            storeFile file(project.rootProject.file('keystore.properties')?.storeFile ?: '../my-app.keystore')
            storePassword project.hasProperty('RELEASE_STORE_PASSWORD') ? project.getProperty('RELEASE_STORE_PASSWORD') : ''
            keyAlias project.hasProperty('RELEASE_KEY_ALIAS') ? project.getProperty('RELEASE_KEY_ALIAS') : 'my-key'
            keyPassword project.hasProperty('RELEASE_KEY_PASSWORD') ? project.getProperty('RELEASE_KEY_PASSWORD') : ''
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled true
        }
    }
}
```

Pass passwords via Gradle properties or CI secrets, never in committed files.

## Output

- Debug: `app-debug.apk` (installable on any device with USB debugging enabled)
- Release APK: `app-release.apk` (signed)
- Release AAB: `app-release.aab` (signed, for Google Play)

## Next

Call `mobile-device-test` to install the debug APK on a real phone.

## Capabilities

None (build only).
