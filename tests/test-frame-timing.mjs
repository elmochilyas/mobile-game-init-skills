#!/usr/bin/env node
/**
 * Test: Frame timing CLI args and adb forward (item 4)
 *
 * Verifies:
 * 1. collect-frame-timing.mjs accepts --duration 15 and --target-fps 60
 * 2. Defaults are duration=15, targetFps=60
 * 3. The SKILL.md documents adb forward using webview_devtools_remote_<pid> with pidof
 */

import { readFileSync } from 'fs'
import { execSync } from 'child_process'

let failures = 0
function assert(condition, msg) {
  if (condition) {
    console.log(`[PASS] ${msg}`)
  } else {
    console.error(`[FAIL] ${msg}`)
    failures++
  }
}

// Read the template script
const timingJs = readFileSync(
  'skills/mobile-frame-timing/templates/collect-frame-timing.mjs',
  'utf8'
)

// Check argument parsing
assert(
  timingJs.includes("startsWith('--duration=')"),
  'collect-frame-timing.mjs parses --duration argument'
)
assert(
  timingJs.includes("startsWith('--target-fps=')"),
  'collect-frame-timing.mjs parses --target-fps argument'
)
assert(
  timingJs.includes('|| 15'),
  'collect-frame-timing.mjs defaults duration to 15'
)
assert(
  timingJs.includes('|| 60'),
  'collect-frame-timing.mjs defaults targetFps to 60'
)
assert(
  timingJs.includes('1000 / targetFps'),
  'collect-frame-timing.mjs computes frameBudgetMs from targetFps'
)

// Run the script with --help to verify it parses args (will fail on missing url but should show usage)
try {
  execSync('node skills/mobile-frame-timing/templates/collect-frame-timing.mjs', {
    stdio: 'pipe',
    encoding: 'utf8',
  })
  console.log('[PASS] collect-frame-timing.mjs runs without crashing (no URL)')
} catch (e) {
  // Expected to fail with usage message since no URL provided
  const output = e.stdout || e.stderr || e.message || ''
  assert(
    output.includes('Usage:') || output.includes('Usage :'),
    'collect-frame-timing.mjs shows usage when no URL provided'
  )
}

// Check SKILL.md documents adb forward with pidof
const skillMd = readFileSync('skills/mobile-frame-timing/SKILL.md', 'utf8')
assert(
  skillMd.includes('webview_devtools_remote_'),
  'SKILL.md documents webview_devtools_remote_ port forwarding'
)
assert(
  skillMd.includes('pidof'),
  'SKILL.md documents using pidof to get app PID'
)
assert(
  skillMd.includes('adb shell pidof'),
  'SKILL.md shows adb shell pidof command'
)
assert(
  skillMd.includes('--duration'),
  'SKILL.md documents --duration argument'
)
assert(
  skillMd.includes('--target-fps'),
  'SKILL.md documents --target-fps argument'
)

console.log(`\n${failures === 0 ? 'ALL TESTS PASSED' : failures + ' TEST(S) FAILED'}`)
process.exit(failures)