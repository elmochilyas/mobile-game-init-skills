---
name: mobile-frame-timing
description: "Collect real frame timing from a running WebView over the Chrome DevTools Protocol and report pass/fail against a target FPS. Requires mobile-device-test to have the app installed and running."
---

# mobile-frame-timing

Collect real frame timing from a running WebView over the Chrome DevTools Protocol (CDP) and report pass/fail against a target FPS (default 60).

## When to use

After `mobile-device-test` has the app installed and running on a physical Android phone. Use when you need an objective pass/fail on frame timing rather than visual inspection.

## Requirements

- Android phone connected via USB (`adb devices` works)
- Chrome desktop (for remote debugging protocol access to the Android WebView)
- App installed and running on the device
- Node 24+ (global WebSocket — no `npm install` needed)

## Steps

### 1. Enable WebView debugging and forward the port

On your Android phone, enable **USB debugging** and **WebView debugging** (Developer options → WebView debugging). Plug in the phone and find the app's process ID, then forward the WebView devtools port:

```sh
# Get the app's PID (replace com.example.mygame with your appId)
PID=$(adb shell pidof com.example.mygame | tr -d '\r')
echo "PID: $PID"

# Forward the WebView devtools port for this specific app
adb forward tcp:9222 localabstract:webview_devtools_remote_$PID
```

On your computer, open Chrome and go to:

```
chrome://inspect/#devices
```

Click **Inspect** on your device's WebView. Copy the **WebSocket debugger URL** (`webSocketDebuggerUrl`), e.g. `ws://localhost:9222/devtools/page/<id>`.

Tip: list all targets with

```sh
curl -s http://localhost:9222/json | node -e "
let d='';process.stdin.on('data',c=>d+=c);process.stdin.on('end',()=>{
JSON.parse(d).forEach(t=>{if(t.type==='page'||t.type==='webview')console.log(t.title+' -> '+t.webSocketDebuggerUrl)})
})
"
```

### 2. Collect frame timing

Save the collector as `scripts/collect-frame-timing.mjs` in your project (template in `skills/mobile-frame-timing/templates/`). Run it against the WebSocket URL:

```sh
node scripts/collect-frame-timing.mjs ws://localhost:9222/devtools/page/<id> --duration 15 --target-fps 60
```

Arguments:

| Argument | Default | Description |
|----------|---------|-------------|
| `<url>` | (required) | WebSocket debugger URL from `chrome://inspect` |
| `--duration` | `15` | Seconds to collect frame samples |
| `--target-fps` | `60` | Target frames per second |

The script connects via CDP, uses `Runtime.evaluate` to install a `requestAnimationFrame` sampler inside the page (so it measures **real frame deltas**, not DevTools metrics that often skip canvas games), then reports:

- Frames measured
- Average frame time and implied FPS
- p95 frame time vs the frame budget (1000 / targetFps)
- Pass/fail verdict (pass if p95 <= budget × tolerance)

### 3. Tolerance

A small tolerance of **10%** is applied to the frame budget to account for occasional frame spikes:

- **Budget**: 1000 / targetFps ms (e.g. 16.67 ms for 60 fps)
- **Effective budget**: budget × 1.10 (e.g. 18.33 ms for 60 fps)
- **PASS**: p95 frame time <= effective budget
- **FAIL**: p95 exceeds effective budget — profile with `mobile-performance` and reduce draw calls / triangles / texture size
- **FAIL: no frame samples collected**: the sampler didn't run — confirm the game is visible/active and Chrome is attached to the right WebView

## Template script

Save this as `scripts/collect-frame-timing.mjs` in your project:

```js
// See skills/mobile-frame-timing/templates/collect-frame-timing.mjs
```

> Node 24+ provides a global `WebSocket`, so no `npm install ws` is required.

## Output

- Pass/fail verdict against target FPS (with 10% tolerance)
- Average and p95 frame time in ms, implied FPS
- Exit code 0 (pass) or 1 (fail) for CI use; clear message when no samples

## Next

If FAIL, call `mobile-performance` to profile and fix bottlenecks. If PASS, call `mobile-publish-prep` if you intend to ship.

## Capabilities

None (measurement only).
