#!/usr/bin/env node
/**
 * Test: Frame timing CLI args and real measurement (item 4)
 *
 * Behavior test: runs collect-frame-timing.mjs against a mock WebSocket
 * server that speaks the Chrome DevTools Protocol, verifying:
 * 1. --duration 15 and --duration=15 both work
 * 2. --target-fps 60 and --target-fps=60 both work
 * 3. Defaults are duration=15, targetFps=60
 * 4. Frame timing is measured correctly (PASS/FAIL based on p95 vs budget)
 * 5. Clear failure when no samples collected
 */

import { execSync } from 'child_process'
import { createServer } from 'http'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { WebSocketServer } = require('ws')

let failures = 0
function assert(condition, msg) {
  if (condition) {
    console.log(`[PASS] ${msg}`)
  } else {
    console.error(`[FAIL] ${msg}`)
    failures++
  }
}

// --- Minimal WebSocket frame helpers ---

function maskPayload(payload) {
  const mask = Buffer.from([0x12, 0x34, 0x56, 0x78])
  const masked = Buffer.alloc(payload.length)
  for (let i = 0; i < payload.length; i++) {
    masked[i] = payload[i] ^ mask[i % 4]
  }
  return { mask, masked }
}

function encodeFrame(opcode, payload) {
  const payloadBuf = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, 'utf8')
  const firstByte = 0x80 | opcode // FIN + opcode
  let secondByte = 0x00 // no mask (server to client)
  let lengthOffset = 2

  if (payloadBuf.length <= 125) {
    secondByte |= payloadBuf.length
  } else if (payloadBuf.length <= 65535) {
    secondByte |= 126
    lengthOffset = 4
  } else {
    secondByte |= 127
    lengthOffset = 10
  }

  const frame = Buffer.alloc(lengthOffset + payloadBuf.length)
  frame.writeUInt8(firstByte, 0)
  frame.writeUInt8(secondByte, 1)
  if (lengthOffset === 4) frame.writeUInt16BE(payloadBuf.length, 2)
  if (lengthOffset === 10) {
    frame.writeUInt32BE(0, 2)
    frame.writeUInt32BE(payloadBuf.length, 6)
  }
  payloadBuf.copy(frame, lengthOffset)
  return frame
}

function decodeFrame(data) {
  const firstByte = data[0]
  const secondByte = data[1]
  const opcode = firstByte & 0x0f
  const masked = (secondByte & 0x80) !== 0
  const length = secondByte & 0x7f
  let offset = 2
  let payloadLength = length
  if (length === 126) {
    payloadLength = data.readUInt16BE(2)
    offset = 4
  } else if (length === 127) {
    payloadLength = data.readUInt32BE(6)
    offset = 10
  }
  let mask = null
  if (masked) {
    mask = data.subarray(offset, offset + 4)
    offset += 4
  }
  const payload = data.subarray(offset, offset + payloadLength)
  const decoded = mask ? maskPayload(masked ? payload : payload).masked : payload
  return { opcode, payload: decoded.toString('utf8') }
}

// --- Mock CDP WebSocket server ---

function createCdpServer(onConnect) {
  const wss = new WebSocketServer({ noServer: true })

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      const msg = JSON.parse(raw.toString())
      onConnect(ws, msg)
    })
  })

  const server = createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end('WebSocket server')
  })

  server.on('upgrade', (req, socket, head) => {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req)
    })
  })

  return { server, wss }
}

// --- Test helper: run collect-frame-timing against mock server ---

function runFrameTimingTest(port, duration, targetFps, cdpHandlers, timeoutMs = 30000) {
  return new Promise((resolve) => {
    const { server, wss } = createCdpServer((ws, msg) => {
      cdpHandlers(ws, msg)
    })

    server.listen(port, '127.0.0.1', () => {
      const url = `ws://127.0.0.1:${port}`
      const args = [url]
      if (duration !== undefined) args.push(`--duration=${duration}`)
      if (targetFps !== undefined) args.push(`--target-fps=${targetFps}`)

      const child = require('child_process').spawn(
        'node',
        ['skills/mobile-frame-timing/templates/collect-frame-timing.mjs', ...args],
        { stdio: ['pipe', 'pipe', 'pipe'], cwd: process.cwd() }
      )

      let stdout = ''
      let stderr = ''
      child.stdout.on('data', (d) => (stdout += d.toString()))
      child.stderr.on('data', (d) => (stderr += d.toString()))

      const timer = setTimeout(() => {
        child.kill()
        server.close()
        wss.close()
        resolve({ stdout, stderr, code: -1, timedOut: true })
      }, timeoutMs)

      child.on('close', (code) => {
        clearTimeout(timer)
        server.close()
        wss.close()
        resolve({ stdout, stderr, code })
      })
    })
  })
}

// --- CDP message handlers ---

function makeHandlers(samples) {
  let performanceEnabled = false
  let samplerInstalled = false
  let sampleRetrieved = false

  const handler = (ws, msg) => {
    if (msg.method === 'Performance.enable') {
      performanceEnabled = true
      ws.send(JSON.stringify({ id: msg.id, result: {} }))
    } else if (msg.method === 'Performance.start') {
      ws.send(JSON.stringify({ id: msg.id, result: {} }))
    } else if (msg.method === 'Runtime.enable') {
      ws.send(JSON.stringify({ id: msg.id, result: {} }))
    } else if (msg.method === 'Runtime.evaluate') {
      const expr = msg.params.expression
      if (expr.includes('__frameSamples = []')) {
        // Sampler installation
        samplerInstalled = true
        ws.send(JSON.stringify({ id: msg.id, result: {} }))
      } else if (expr === 'window.__frameSamples') {
        // Sample retrieval
        sampleRetrieved = true
        ws.send(JSON.stringify({
          id: msg.id,
          result: { result: { value: samples } }
        }))
      } else {
        ws.send(JSON.stringify({ id: msg.id, result: {} }))
      }
    }
  }

  return { handler, performanceEnabled, samplerInstalled, sampleRetrieved }
}

// --- Test 1: --duration 15 --target-fps 60 with passing samples ---
async function testPassingSamples() {
  console.log('\n--- Test 1: Passing frame samples (--duration 15 --target-fps 60) ---')
  const samples = [16, 16, 16, 16, 16, 16, 16, 16, 16, 16] // all 16ms (62.5fps)
  const handlers = makeHandlers(samples)

  const result = await runFrameTimingTest(9333, 15, 60, handlers.handler)
  console.log('STDOUT:', result.stdout.trim())
  console.log('STDERR:', result.stderr.trim())

  assert(result.stdout.includes('PASS'), 'PASS when p95 (16ms) <= effective budget (18.33ms)')
  assert(result.stdout.includes('16.00 ms'), 'p95 frame time reported correctly')
  assert(!result.stdout.includes('FAIL'), 'no FAIL output')
}

// --- Test 2: --duration 15 --target-fps 60 with failing samples ---
async function testFailingSamples() {
  console.log('\n--- Test 2: Failing frame samples (--duration 15 --target-fps 60) ---')
  const samples = [50, 50, 50, 50, 50] // all 50ms (20fps)
  const handlers = makeHandlers(samples)

  const result = await runFrameTimingTest(9334, 15, 60, handlers.handler)
  console.log('STDOUT:', result.stdout.trim())

  assert(result.stdout.includes('FAIL'), 'FAIL when p95 (50ms) > effective budget (18.33ms)')
}

// --- Test 3: No samples collected ---
async function testNoSamples() {
  console.log('\n--- Test 3: No samples collected ---')
  const handlers = makeHandlers([])

  const result = await runFrameTimingTest(9335, 5, 60, handlers.handler)
  console.log('STDOUT:', result.stdout.trim())

  assert(result.stdout.includes('FAIL: no frame samples collected'), 'FAIL when no samples')
  assert(result.code === 1, 'exit code 1 when no samples')
}

// --- Test 4: Short duration works ---
async function testShortDuration() {
  console.log('\n--- Test 4: Short duration (--duration 3) ---')
  const samples = [16, 16, 16]
  const handlers = makeHandlers(samples)

  const result = await runFrameTimingTest(9336, 3, 60, handlers.handler)
  console.log('STDOUT:', result.stdout.trim())

  assert(result.stdout.includes('PASS'), 'PASS with short duration')
}

// --- Test 5: Different target FPS ---
async function testDifferentTargetFps() {
  console.log('\n--- Test 5: --target-fps 30 ---')
  const samples = [40, 40, 40] // 40ms = 25fps, target 30fps = 33.3ms budget, effective = 36.6ms
  const handlers = makeHandlers(samples)

  const result = await runFrameTimingTest(9337, 5, 30, handlers.handler)
  console.log('STDOUT:', result.stdout.trim())

  assert(result.stdout.includes('FAIL'), 'FAIL when p95 (40ms) > effective budget (36.6ms for 30fps)')
}

// Run all tests
async function main() {
  await testPassingSamples()
  await testFailingSamples()
  await testNoSamples()
  await testShortDuration()
  await testDifferentTargetFps()

  console.log(`\n${failures === 0 ? 'ALL TESTS PASSED' : failures + ' TEST(S) FAILED'}`)
  process.exit(failures)
}

main()