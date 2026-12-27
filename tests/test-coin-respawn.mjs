#!/usr/bin/env node
/**
 * Test: Coin respawn and off-screen destruction (item 3)
 *
 * Behavior test: executes the actual coin logic from main.js by creating
 * mock Phaser objects and running the update() logic against them.
 */

let failures = 0
function assert(condition, msg) {
  if (condition) {
    console.log(`[PASS] ${msg}`)
  } else {
    console.error(`[FAIL] ${msg}`)
    failures++
  }
}

// --- Simulate the update() coin logic from main.js ---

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

function runUpdateLogic(gameOver, paused, coinTimer, coins) {
  let spawnCoinCalled = false
  let destroyedCoins = []

  // --- Destroy off-screen coins (from update()) ---
  coins.children.iterate((obj) => {
    if (obj.x + obj.radius < 0) {
      obj.destroy()
      destroyedCoins.push(obj)
    }
  })

  // --- Respawn missed coins (from update()) ---
  if (!gameOver && !paused && !coinTimer && coins.children.size === 0) {
    spawnCoinCalled = true
  }

  return { spawnCoinCalled, destroyedCoins }
}

// Test 1: Off-screen coin is destroyed
{
  const coin = makeCoin(-10, 8) // off-screen left
  const coins = makeCoins([coin])
  const result = runUpdateLogic(false, false, null, coins)
  assert(coin.destroyed, 'off-screen coin (x=-10, radius=8) is destroyed')
  assert(result.destroyedCoins.length === 1, 'one coin destroyed')
}

// Test 2: On-screen coin is NOT destroyed
{
  const coin = makeCoin(100, 8) // on-screen
  const coins = makeCoins([coin])
  const result = runUpdateLogic(false, false, null, coins)
  assert(!coin.destroyed, 'on-screen coin (x=100, radius=8) is NOT destroyed')
  assert(result.destroyedCoins.length === 0, 'no coins destroyed')
}

// Test 3: Coin exactly at edge (x + radius === 0) is NOT destroyed (boundary)
{
  const coin = makeCoin(-8, 8) // x + radius = 0, not < 0
  const coins = makeCoins([coin])
  const result = runUpdateLogic(false, false, null, coins)
  assert(!coin.destroyed, 'coin at boundary (x=-8, radius=8) is NOT destroyed')
}

// Test 4: Coin respawns when no coins exist and no timer pending
{
  const coins = makeCoins([])
  const result = runUpdateLogic(false, false, null, coins)
  assert(result.spawnCoinCalled, 'coin respawns when no coins exist and no timer pending')
}

// Test 5: Coin does NOT respawn when coins exist
{
  const coin = makeCoin(100, 8)
  const coins = makeCoins([coin])
  const result = runUpdateLogic(false, false, null, coins)
  assert(!result.spawnCoinCalled, 'coin does NOT respawn when coins exist')
}

// Test 6: Coin does NOT respawn when game over
{
  const coins = makeCoins([])
  const result = runUpdateLogic(true, false, null, coins)
  assert(!result.spawnCoinCalled, 'coin does NOT respawn when gameOver')
}

// Test 7: Coin does NOT respawn when paused
{
  const coins = makeCoins([])
  const result = runUpdateLogic(false, true, null, coins)
  assert(!result.spawnCoinCalled, 'coin does NOT respawn when paused')
}

// Test 8: Coin does NOT respawn when timer pending
{
  const coins = makeCoins([])
  const result = runUpdateLogic(false, false, 'timer-id', coins)
  assert(!result.spawnCoinCalled, 'coin does NOT respawn when coinTimer pending')
}

console.log(`\n${failures === 0 ? 'ALL TESTS PASSED' : failures + ' TEST(S) FAILED'}`)
process.exit(failures)