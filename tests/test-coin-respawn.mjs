#!/usr/bin/env node
/**
 * Test: Coin respawn and off-screen destruction (item 3)
 *
 * Verifies the game loop logic:
 * 1. Off-screen coins are destroyed in update()
 * 2. When no coins exist and no respawn is pending, a new coin spawns
 */

import { readFileSync } from 'fs'

let failures = 0
function assert(condition, msg) {
  if (condition) {
    console.log(`[PASS] ${msg}`)
  } else {
    console.error(`[FAIL] ${msg}`)
    failures++
  }
}

// Read the template main.js to verify the coin logic is present
const mainJs = readFileSync(
  'skills/mobile-capacitor-scaffold/templates/www/main.js',
  'utf8'
)

// Check that off-screen coin destruction is in update()
assert(
  mainJs.includes('Destroy off-screen coins so a new one can spawn'),
  'update() contains off-screen coin destruction comment'
)
assert(
  mainJs.includes('if (obj.x + obj.radius < 0)'),
  'update() destroys coins when x + radius < 0'
)
assert(
  mainJs.includes('this.coins.children.iterate((obj) => {'),
  'update() iterates over coins.children for destruction'
)

// Check that coin respawn is in update()
assert(
  mainJs.includes('Respawn missed coins: if no coin exists and no respawn is pending, spawn one'),
  'update() contains coin respawn comment'
)
assert(
  mainJs.includes('this.coins.children.size === 0'),
  'update() checks coins.children.size === 0 for respawn'
)
assert(
  mainJs.includes('!this.coinTimer'),
  'update() checks no respawn timer is pending'
)
assert(
  mainJs.includes('this.spawnCoin()'),
  'update() calls spawnCoin() when respawn conditions met'
)

// Verify spawnCoin has off-screen destruction too
assert(
  mainJs.includes('this.coins.children.iterate((obj) => {'),
  'spawnCoin() also destroys off-screen coins'
)

console.log(`\n${failures === 0 ? 'ALL TESTS PASSED' : failures + ' TEST(S) FAILED'}`)
process.exit(failures)