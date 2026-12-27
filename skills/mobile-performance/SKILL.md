---
name: mobile-performance
description: "Measure and fix frame-rate problems in your mobile game, targeting 60 fps on low-end Android phones. Requires mobile-device-test to confirm the game runs first."
---

# mobile-performance

Measure and fix frame-rate problems in your mobile game, targeting 60 fps on low-end Android phones.

## When to use

After `mobile-device-test` confirms the game runs, or when players report lag/jank on cheap phones.

## Requirements

- Android phone connected via USB (`adb devices` works)
- Chrome desktop (for `chrome://inspect` WebView debugging) OR Safari (iOS)

## Steps

### 1. Check frame rate on device

Run the game on the phone. Open Chrome on your computer and go to:

```
chrome://inspect/#devices
```

Select your device, click **Inspect** on the WebView. In the DevTools Performance panel:

- Record a 10-15 second gameplay session
- Look for FPS consistently at 60 (16.7ms per frame)
- Flag frames over 33ms (under 30fps)

### 2. Common mobile bottlenecks and fixes

| Symptom | Likely cause | Fix |
|---|---|---|
| FPS drops with many objects | Too many draw calls | Combine meshes, use texture atlases |
| FPS drops on complex scenes | Too many triangles | Decimate meshes, use LODs |
| Stutter on first load | Large textures unloaded | Compress textures, resize to max 1024px |
| Memory grows over time | Unremoved event listeners / textures | Clean up on scene change, pool objects |
| Touch input lag | Main thread blocked | Offload heavy math to Web Workers |

### 3. Profiling with Chrome DevTools

- **Performance panel**: CPU timeline, find long tasks
- **Memory panel**: heap snapshot, look for growing object counts
- **Rendering panel**: enable "FPS meter" and "Paint flashing"

### 4. WebView-specific tips (Capacitor)

- Keep `www/` bundle small (< 2MB gzipped ideal)
- Minimize base64 image payloads (use external image files)
- Use `requestAnimationFrame` for game loops, not `setInterval`
- Avoid layout thrashing: read DOM dimensions once per frame

### 5. Frame-timing pass/fail

Use `mobile-frame-timing` to collect frame timing over `adb` and report pass/fail against your target FPS.

## Output

- Measured FPS on target device
- List of bottlenecks found
- Fixes applied to `www/` and/or assets

## Next

Rebuild (`mobile-android-build`) and re-test (`mobile-device-test`) to confirm the fix. If clean, call `mobile-publish-prep` if you intend to ship.

## Capabilities

None (performance guidance only).
