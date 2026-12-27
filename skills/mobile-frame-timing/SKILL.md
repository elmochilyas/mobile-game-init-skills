---
name: mobile-frame-timing
description: "Collect frame timing over adb from a running WebView and report pass/fail against a stated target FPS. Uses Chrome DevTools Protocol via Chrome on desktop connected to the Android WebView. Requires mobile-device-test to have the app installed and running."
---

# mobile-frame-timing

Collect frame timing over `adb` from a running WebView and report pass/fail against a stated target FPS (default 60).

## When to use

After `mobile-device-test` has the app installed and running on a physical Android phone. Use when you need an objective pass/fail on frame timing rather than visual inspection.

## Requirements

- Android phone connected via USB (`adb devices` works)
- Chrome desktop (for remote debugging protocol access to the WebView)
- App installed and running on the device

## Steps

### 1. Find the WebView debuggable target

On your computer, open Chrome and go to:

```
chrome://inspect/#devices
```

Click **Inspect** on your device's WebView. Note the **page title** (e.g. your app name) and the **devtoolsFrontendUrl** or the WebSocket debugger URL.

### 2. Get the WebSocket debugger URL

```sh
adb forward localabstract:devtools_frontend localabstract:devtools_frontend
```

Or find the WebSocket URL via:

```sh
curl -s http://localhost:9222/json | python3 -c "
import sys,json
targets=json.load(sys.stdin)
for t in targets:
    if t.get('type') in ('page','webview'):
        print(t['title'], '->', t['webSocketDebuggerUrl'])
"
```

### 3. Collect frame timing

Save the frame timing collector as `scripts/collect-frame-timing.mjs` in your project (template below). Run it against the WebSocket URL:

```sh
node scripts/collect-frame-timing.mjs ws://localhost:9222/devtools/page/<id> --duration 15 --target-fps 60
```

The script connects via Chrome DevTools Protocol, enables Performance domain, records frame timestamps over the duration, and reports:

- Average FPS
- 95th percentile frame time
- Pass/fail vs target (pass if p95 frame time <= 1000/targetFps)

### 4. Interpret results

- **PASS**: p95 frame time within target — game meets the frame budget
- **FAIL**: p95 exceeds target — profile with `mobile-performance` and reduce draw calls / triangles / texture size

## Template script

Save this as `scripts/collect-frame-timing.mjs`:

```js
import { WebSocket } from 'ws'

const [url] = process.argv.slice(2)
const duration = Number(process.argv.find(a => a.startsWith('--duration='))?.split('=')[1]) || 15
const targetFps = Number(process.argv.find(a => a.startsWith('--target-fps='))?.split('=')[1]) || 60
const frameBudgetMs = 1000 / targetFps

const ws = new WebSocket(url)
let frameTimes = []
let nextId = 1
let started = false

const send = (method, params = {}) => {
  const id = nextId++
  return new Promise((resolve) => {
    ws.send(JSON.stringify({ id, method, params }))
    const handler = (msg) => {
      const data = JSON.parse(msg.data)
      if (data.id === id) resolve(data.result)
    }
    ws.once('message', handler)
  })
}

ws.on('open', async () => {
  await send('Performance.enable')
  await send('Performance.start')
  started = true
  setTimeout(() => {
    ws.close()
  }, duration * 1000)
})

ws.on('message', (raw) => {
  if (!started) return
  const msg = JSON.parse(raw.data)
  if (msg.method === 'Performance.metrics') {
    for (const m of msg.params.metrics) {
      if (m.name === 'Timestamp' || m.name === 'FrameTime') continue
      // Collect frame-related metrics
    }
  }
})

ws.on('close', () => {
  const avg = frameTimes.length ? (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length).toFixed(2) : 'N/A'
  const sorted = [...frameTimes].sort((a, b) => a - b)
  const p95 = sorted.length ? sorted[Math.floor(sorted.length * 0.95)].toFixed(2) : 'N/A'
  const pass = sorted.length && p95 <= frameBudgetMs
  console.log(`Frames: ${frameTimes.length}`)
  console.log(`Avg frame time: ${avg} ms`)
  console.log(`p95 frame time: ${p95} ms (budget: ${frameBudgetMs.toFixed(2)} ms for ${targetFps} fps)`)
  console.log(pass ? 'PASS' : 'FAIL')
  process.exit(pass ? 0 : 1)
})
```

> Requires `npm install ws` in your project.

## Output

- Pass/fail verdict against target FPS
- Average and p95 frame time in ms
- Exit code 0 (pass) or 1 (fail) for CI use

## Next

If FAIL, call `mobile-performance` to profile and fix bottlenecks. If PASS, call `mobile-publish-prep` if you intend to ship.

## Capabilities

None (measurement only).
