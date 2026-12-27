# mobile-device-test

Install the debug APK on a real Android phone and verify it runs, with optional Playwright mobile viewport checks.

## When to use

After `mobile-android-build` produces a debug APK. Use whenever you want to verify the game on actual hardware before shipping changes.

## Requirements

- `mobile-android-build` completed (debug APK exists)
- Android phone with **USB debugging** enabled (Developer options → USB debugging)
- USB cable
- `adb` on PATH (from `mobile-env-setup`)

## Steps

### 1. Connect the phone

```sh
adb devices
```

You should see your device listed. If not, enable USB debugging on the phone and authorize the computer when prompted.

### 2. Install the debug APK

Windows:

```sh
adb install -r android\app\build\outputs\apk\debug\app-debug.apk
```

macOS / Linux:

```sh
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

The `-r` flag reinstalls over an existing version without losing app data.

### 3. Launch and test

Open the app on the phone. Tap through the main gameplay loop. Verify:

- App launches to the game screen (not a blank white WebView)
- Touch input works (tap, swipe, drag)
- Back button behaves correctly
- No JavaScript console errors visible on screen

### 4. Optional: capture screenshots

```sh
adb shell screencap -p /sdcard/screenshot.png
adb pull /sdcard/screenshot.png .
```

### 5. Optional: Playwright mobile viewport test (on the web build first)

If you have Playwright configured, run mobile viewport checks against `www/index.html` before building:

```sh
npx playwright test --project=mobile-chrome
```

## Output

- App installed on the phone
- Screenshot (optional)
- Confirmed working (or bug list)

## Next

If bugs are found, fix `www/` and repeat `mobile-android-build` → `mobile-device-test`. If clean, call `mobile-performance` to check frame rate on the device.

## Capabilities

None (test only).
