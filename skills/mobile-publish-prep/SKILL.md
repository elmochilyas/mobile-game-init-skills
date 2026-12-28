---
name: mobile-publish-prep
description: "Prepare your Capacitor app for app store release: signing, versioning, and store metadata. Optional — skip if you only build and test locally. Requires mobile-android-build to be complete."
---

# mobile-publish-prep

Prepare your Capacitor app for app store release: signing, versioning, and store metadata. Optional — skip if you only build and test locally.

## When to use

Before generating a signed release APK / AAB for Google Play or Apple App Store. Requires a Google Play Console ($25 one-time) and/or Apple Developer Program ($99/yr) account.

## Requirements

- `mobile-android-build` completed (release build works)
- Keystore file (`.jks` or `.p12`) and passwords
- App name, description, screenshots, privacy policy URL

## Steps

### 1. Generate a keystore (if you don't have one)

Android release signing requires a keystore. Generate one with `keytool` (ships with JDK):

```sh
keytool -genkeypair -v -keystore my-app.keystore -alias my-key -keyalg RSA -keysize 2048 -validity 10000
```

Save the keystore file and passwords somewhere safe — **losing them means you can never update your app on the store**.

### 2. Configure signing in Gradle

Edit `android/app/build.gradle`:

```groovy
android {
    signingConfigs {
        release {
            storeFile file('keystore.properties' ?: '../my-app.keystore')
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

Create `keystore.properties` (never commit this file):

```properties
storeFile=../my-app.keystore
storePassword=your-store-password
keyAlias=my-key
keyPassword=your-key-password
```

Pass passwords via Gradle properties (`-PRELEASE_STORE_PASSWORD=...`) or CI secrets.

### 3. Bump version

In `capacitor.config.json`:

```json
{
  "appId": "com.yourname.mygame",
  "appName": "My Mobile Game",
  "webDir": "dist"
}
```

Version is managed in `android/app/build.gradle`:

```groovy
defaultConfig {
    applicationId "com.yourname.mygame"
    versionCode 1
    versionName "1.0.0"
}
```

Increment `versionCode` for every upload to Google Play.

### 4. Build release

AAB (Google Play preferred):

```sh
npx cap sync android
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

### 5. Store assets

Prepare for the Play Console / App Store Connect:

- App icon: 512×512 PNG
- Feature graphic: 1024×500 PNG (Play Store)
- Screenshots: phone (7-inch and 10-inch), 7-inch tablet
- Description, what's new, privacy policy URL
- Content rating questionnaire

## Output

- Signed release APK / AAB
- `versionCode` bumped
- Store assets ready

## Next

Upload to Google Play Console (internal testing track first) or App Store Connect (TestFlight).

## Capabilities

None (publish prep only).
