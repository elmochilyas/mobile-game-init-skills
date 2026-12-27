#!/usr/bin/env node
// Collect real frame timing from a Chrome/Chrome-devtools WebView over the
// Chrome DevTools Protocol, then report pass/fail against a target FPS.
//
// Uses `Runtime.evaluate` to install a `requestAnimationFrame` sampler inside
// the page, so it measures actual frame deltas (not DevTools Performance
// metrics, which often don't fire for canvas/WebGL games).
//
// Usage:
//   node scripts/collect-frame-timing.mjs ws://localhost:9222/devtools/page/<id> [--duration 15] [--target-fps 60]
//
// To forward the WebView devtools port for an app:
//   adb forward tcp:9222 localabstract:webview_devtools_remote_$(adb shell pidof com.example.mygame | tr -d '\r')
//
// Requires Node 24+ (global WebSocket). No npm install needed.

// Simple argument parser supporting both --flag value and --flag=value formats
const args = process.argv.slice(2)
const values = {}
let i = 0
while (i < args.length) {
  const arg = args[i]
  if (arg.startsWith('--')) {
    const eqIdx = arg.indexOf('=')
    if (eqIdx !== -1) {
      values[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1)
    } else if (i + 1 < args.length && !args[i + 1].startsWith('--')) {
      values[arg.slice(2)] = args[++i]
    } else {
      values[arg.slice(2)] = true
    }
  }
  i++
}
const [url] = args.filter((a) => !a.startsWith('--'))
if (!url) {
  console.error('Usage: node scripts/collect-frame-timing.mjs <webSocketDebuggerUrl> [--duration 15] [--target-fps 60]')
  process.exit(1)
}

const duration = Number(values.duration) || 15
const targetFps = Number(values['target-fps']) || 60
const frameBudgetMs = 1000 / targetFps
// Documented 10% tolerance for occasional frame spikes
const TOLERANCE = 1.10
const effectiveBudgetMs = frameBudgetMs * TOLERANCE

const ws = new WebSocket(url)
let nextId = 1
const pending = new Map() // id -> { resolve, reject }
let samples = []

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = nextId++
    pending.set(id, { resolve, reject })
    ws.send(JSON.stringify({ id, method, params }))
  })
}

function extractValue(result) {
  if (!result) return undefined
  if (result.value !== undefined) return result.value // returnByValue
  return result
}

const samplerExpression = `
(function(){
  window.__frameSamples = []
  var last = null
  function tick(now){
    if (last !== null) window.__frameSamples.push(now - last)
    last = now
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
})()
`

ws.onopen = async () => {
  try {
    await send('Runtime.enable')
    // Install the rAF sampler inside the page so we measure real frames.
    await send('Runtime.evaluate', {
      expression: samplerExpression,
      returnByValue: true,
      awaitPromise: false,
    })
  } catch (e) {
    console.error('FAIL: could not enable Runtime domain or inject sampler:', e.message)
    ws.close()
    return
  }
  setTimeout(async () => {
    try {
      const res = await send('Runtime.evaluate', {
        expression: 'window.__frameSamples',
        returnByValue: true,
      })
      samples = Array.isArray(extractValue(res.result)) ? extractValue(res.result) : []
    } catch (e) {
      samples = []
    }
    ws.close()
  }, duration * 1000)
}

ws.onmessage = (event) => {
  try {
    const msg = JSON.parse(event.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)))
      else resolve(msg.result)
    }
  } catch (e) {
    // ignore malformed messages
  }
}

ws.onerror = (e) => {
  console.error('FAIL: WebSocket error:', e.message)
  process.exit(1)
}

ws.onclose = () => {
  if (samples.length === 0) {
    console.log('FAIL: no frame samples collected')
    console.log('      Make sure the game is running and Chrome is inspecting its WebView.')
    process.exit(1)
  }

  const sorted = [...samples].sort((a, b) => a - b)
  const avg = samples.reduce((a, b) => a + b, 0) / samples.length
  const p95 = sorted[Math.floor(sorted.length * 0.95)]
  const fps = 1000 / avg
  const pass = p95 <= effectiveBudgetMs

  console.log(`Frames measured: ${samples.length}`)
  console.log(`Avg frame time: ${avg.toFixed(2)} ms (~${fps.toFixed(1)} fps)`)
  console.log(`p95 frame time: ${p95.toFixed(2)} ms (budget: ${frameBudgetMs.toFixed(2)} ms, tolerance: +${((TOLERANCE - 1) * 100).toFixed(0)}%, effective: ${effectiveBudgetMs.toFixed(2)} ms for ${targetFps} fps)`)
  console.log(pass ? 'PASS' : 'FAIL')
  process.exit(pass ? 0 : 1)
}
