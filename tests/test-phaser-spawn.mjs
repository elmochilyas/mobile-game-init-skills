// Tests the REAL spawn code: skills/mobile-capacitor-scaffold/templates/www/spawn-logic.mjs
// is imported by templates/www/main.js and by this test. There is no copy of the spawn logic here — if the bug
// (body properties set before adding to the physics group) is reintroduced
// in spawn-logic.mjs, this test fails.
//
// The mock physics group models the documented Phaser behaviour noted in
// spawn-logic.mjs: adding an object to a physics group resets its body
// properties (gravity allowance, immovability, velocity) to defaults.
// So properties set before the add are lost, properties set after survive.
//
// Run: node tests/test-phaser-spawn.mjs

import assert from 'node:assert/strict'
import { spawnObstacle, spawnCoin } from '../skills/mobile-capacitor-scaffold/templates/www/spawn-logic.mjs'

const CONFIG = { width: 360, height: 640, obstacleSpeed: 220 }

class MockBody {
  constructor() {
    this.reset()
  }
  reset() {
    this.allowGravity = true
    this.immovable = false
    this.velocityX = 0
  }
  setAllowGravity(v) { this.allowGravity = v }
  setImmovable(v) { this.immovable = v }
  setVelocityX(v) { this.velocityX = v }
}

class MockGroup {
  constructor(name) {
    this.name = name
    this.items = []
    const items = this.items
    this.children = {
      get size() { return items.length },
      iterate(cb) { for (const obj of [...items]) cb(obj) },
    }
  }
  add(obj) {
    // Phaser physics-group model: adding resets body properties.
    obj.body.reset()
    this.items.push(obj)
  }
}

function mockScene() {
  const make = (props) => ({
    body: new MockBody(),
    destroyed: false,
    destroy() { this.destroyed = true },
    ...props,
  })
  return {
    gameOver: false,
    obstacles: new MockGroup('obstacles'),
    coins: new MockGroup('coins'),
    add: {
      rectangle: (x, y, width, height, color) => make({ x, y, width, height, color }),
      circle: (x, y, radius, color) => make({ x, y, radius, color }),
    },
  }
}

function assertBodyTravelsLeft(obj, label) {
  assert.equal(obj.body.velocityX, -CONFIG.obstacleSpeed,
    `${label}: velocityX must survive group add (set body props AFTER add), got ${obj.body.velocityX}`)
  assert.equal(obj.body.allowGravity, false, `${label}: gravity must be disabled after spawn`)
  assert.equal(obj.body.immovable, true, `${label}: must be immovable after spawn`)
}

// --- Obstacle ---
{
  const scene = mockScene()
  const obstacle = spawnObstacle(scene, CONFIG)
  assert.ok(obstacle, 'obstacle spawned')
  assert.equal(obstacle.x, CONFIG.width + 20)
  assert.equal(obstacle.width, 24)
  assert.ok(obstacle.height >= 40 && obstacle.height < 100, `height in [40,100), got ${obstacle.height}`)
  assert.equal(obstacle.y, CONFIG.height - 56 - obstacle.height / 2)
  assertBodyTravelsLeft(obstacle, 'obstacle')
  assert.equal(scene.obstacles.children.size, 1)
}

// --- Coin ---
{
  const scene = mockScene()
  const coin = spawnCoin(scene, CONFIG)
  assert.ok(coin, 'coin spawned')
  assert.equal(coin.x, CONFIG.width + 40)
  assert.equal(coin.radius, 8)
  assert.ok(coin.y > CONFIG.height - 220 && coin.y <= CONFIG.height - 120,
    `y in (420,520], got ${coin.y}`)
  assertBodyTravelsLeft(coin, 'coin')
  assert.equal(scene.coins.children.size, 1)
}

// --- No spawn after game over ---
{
  const scene = mockScene()
  scene.gameOver = true
  assert.equal(spawnObstacle(scene, CONFIG), null)
  assert.equal(spawnCoin(scene, CONFIG), null)
  assert.equal(scene.obstacles.children.size, 0)
  assert.equal(scene.coins.children.size, 0)
}

// --- Off-screen cleanup on spawn ---
{
  const scene = mockScene()
  const staleObstacle = { x: -100, width: 24, body: new MockBody(), destroyed: false, destroy() { this.destroyed = true } }
  const staleCoin = { x: -20, radius: 8, body: new MockBody(), destroyed: false, destroy() { this.destroyed = true } }
  scene.obstacles.items.push(staleObstacle)
  scene.coins.items.push(staleCoin)
  spawnObstacle(scene, CONFIG)
  spawnCoin(scene, CONFIG)
  assert.equal(staleObstacle.destroyed, true, 'off-screen obstacle destroyed')
  assert.equal(staleCoin.destroyed, true, 'off-screen coin destroyed')
}

console.log('PASS: spawn-logic obstacle/coin spawn, move left, and clean up correctly')
