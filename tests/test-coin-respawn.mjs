#!/usr/bin/env node
/**
 * Test: Coin respawn and off-screen destruction (item 3)
 *
 * Behavior test: imports the actual coin logic from
 * skills/mobile-capacitor-scaffold/templates/www/coin-logic.mjs — the same
 * module used by www/main.js — and verifies its behavior against mock
 * Phaser objects.
 */

import { destroyOffScreenCoins, shouldRespawnCoin } from '../skills/mobile-capacitor-scaffold/templates/www/coin-logic.mjs'

let failures = 0
function assert(condition, msg) {
  if (condition) {
    console.log(`[PASS] ${msg}`)
  } else {
    console.error(`[FAIL] ${msg}`)
    failures++
  }
}

// --- Mock objects that match the Phaser shapes used by coin-logic.mjs ---

// Mock coin object (Phaser Circle physics body)
function makeCoin(x, radius = 8) {
  return { x, radius, destroyed: false, destroy() { this.destroyed = true } }
}

// Mock coins group (Phaser Group)
function makeCoins(coins) {
  return {
    children: {
      size: coins.length,
      iterate(fn) {
        for (const c of this._items) fn(c)
      },
      _items: coins,
    },
  }
}

// Test 1: Off-screen coin is destroyed
{
  const coin = makeCoin(-10, 8) // off-screen left
  const coins = makeCoins([coin])
  const n = destroyOffScreenCoins(coins)
  assert(coin.destroyed, 'off-screen coin (x=-10, radius=8) is destroyed')
  assert(n === 1, 'one coin destroyed')
}

// Test 2: On-screen coin is NOT destroyed
{
  const coin = makeCoin(100, 8) // on-screen
  const coins = makeCoins([coin])
  const n = destroyOffScreenCoins(coins)
  assert(!coin.destroyed, 'on-screen coin (x=100, radius=8) is NOT destroyed')
  assert(n === 0, 'no coins destroyed')
}

// Test 3: Coin exactly at edge (x + radius === 0) is NOT destroyed (boundary)
{
  const coin = makeCoin(-8, 8) // x + radius = 0, not < 0
  const coins = makeCoins([coin])
  const n = destroyOffScreenCoins(coins)
  assert(!coin.destroyed, 'coin at boundary (x=-8, radius=8) is NOT destroyed')
  assert(n === 0, 'no coins destroyed at boundary')
}

// Test 4: Coin respawns when no coins exist and no timer pending
{
  const coins = makeCoins([])
  assert(shouldRespawnCoin(false, false, null, coins), 'coin respawns when no coins exist and no timer pending')
}

// Test 5: Coin does NOT respawn when coins exist
{
  const coin = makeCoin(100, 8)
  const coins = makeCoins([coin])
  assert(!shouldRespawnCoin(false, false, null, coins), 'coin does NOT respawn when coins exist')
}

// Test 6: Coin does NOT respawn when game over
{
  const coins = makeCoins([])
  assert(!shouldRespawnCoin(true, false, null, coins), 'coin does NOT respawn when gameOver')
}

// Test 7: Coin does NOT respawn when paused
{
  const coins = makeCoins([])
  assert(!shouldRespawnCoin(false, true, null, coins), 'coin does NOT respawn when paused')
}

// Test 8: Coin does NOT respawn when timer pending
{
  const coins = makeCoins([])
  assert(!shouldRespawnCoin(false, false, 'timer-id', coins), 'coin does NOT respawn when coinTimer pending')
}

console.log(`\n${failures === 0 ? 'ALL TESTS PASSED' : failures + ' TEST(S) FAILED'}`)
process.exit(failures)
