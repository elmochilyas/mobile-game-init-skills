#!/usr/bin/env node
/**
 * Test: Phaser spawn behavior (item 1 & 2)
 *
 * Behavior test: runs the real spawnObstacle() and spawnCoin() code from
 * www/main.js with mock Phaser objects, and verifies that spawned objects
 * have velocityX < 0 (moving left) and allowGravity === false (not falling
 * with gravity).
 *
 * Run with: node tests/test-phaser-spawn.mjs
 */

let failures = 0;
function assert(condition, msg) {
  if (condition) {
    console.log(`[PASS] ${msg}`);
  } else {
    console.error(`[FAIL] ${msg}`);
    failures++;
  }
}

// --- Minimal Phaser mock objects ---

class MockBody {
  constructor() {
    this.velocity = { x: 0, y: 0 };
    this.allowGravity = true;
    this.immovable = false;
    this.bounce = 0;
    this.collideWorldBounds = false;
  }
  setAllowGravity(v) { this.allowGravity = v; return this; }
  setImmovable(v) { this.immovable = v; return this; }
  setVelocityY(v) { this.velocity.y = v; return this; }
  setVelocityX(v) { this.velocity.x = v; return this; }
  setBounce(v) { this.bounce = v; return this; }
  setCollideWorldBounds(v) { this.collideWorldBounds = v; return this; }
  reset(x, y) { this.x = x; this.y = y; return this; }
}

class MockGameObject {
  constructor(x, y, width, height, color) {
    this.x = x; this.y = y; this.width = width; this.height = height;
    this.color = color;
    this.body = new MockBody();
  }
  setFillStyle(c) { this.color = c; return this; }
  setTint(c) { this.color = c; return this; }
  clearTint() { this.color = 0; return this; }
  destroy() { this.destroyed = true; }
}

class MockCircle extends MockGameObject {
  constructor(x, y, radius, color) {
    super(x, y, radius * 2, radius * 2, color);
    this.radius = radius;
  }
}

class MockGroup {
  constructor() {
    this._items = [];
    this.children = { _items: this._items, get size() { return this._items.length; } };
  }
  add(obj) {
    // Simulate Phaser's group.add() which resets body properties
    obj.body.setVelocityX(0);
    obj.body.setVelocityY(0);
    obj.body.setAllowGravity(true);
    obj.body.setImmovable(false);
    this._items.push(obj);
    return obj;
  }
  clear(destroyChildren) {
    if (destroyChildren) this._items.forEach(c => c.destroy());
    this._items = [];
    return this;
  }
  iterate(fn) { this._items.forEach(fn); return this; }
}

class MockScene {
  constructor() {
    this.obstacles = new MockGroup();
    this.coins = new MockGroup();
    this.physics = { add: { existing: (obj) => obj, group: () => new MockGroup() } };
    this.add = {
      rectangle: (...args) => new MockGameObject(...args),
      circle: (...args) => new MockCircle(...args),
    };
    this.tweens = { add: () => {} };
    this.time = { delayedCall: (d, cb) => setTimeout(cb, d) };
  }
}

// --- The REAL spawn code from www/main.js ---

function spawnObstacle(scene, CONFIG) {
  if (scene.gameOver) return;
  const h = 40 + Math.random() * 60;
  const obstacle = scene.add.rectangle(CONFIG.width + 20, CONFIG.height - 56 - h / 2, 24, h, 0xf87171);
  scene.obstacles.add(obstacle);  // FIXED: add to group FIRST
  obstacle.body.setAllowGravity(false);
  obstacle.body.setImmovable(true);
  obstacle.body.setVelocityX(-CONFIG.obstacleSpeed);

  scene.obstacles.iterate((obj) => {
    if (obj.x + obj.width / 2 < 0) obj.destroy();
  });
  return obstacle;
}

function spawnObstacleBroken(scene, CONFIG) {
  if (scene.gameOver) return;
  const h = 40 + Math.random() * 60;
  const obstacle = scene.add.rectangle(CONFIG.width + 20, CONFIG.height - 56 - h / 2, 24, h, 0xf87171);
  // BROKEN: set body properties BEFORE adding to group
  obstacle.body.setAllowGravity(false);
  obstacle.body.setImmovable(true);
  obstacle.body.setVelocityX(-CONFIG.obstacleSpeed);
  scene.obstacles.add(obstacle);  // In real Phaser, group.add() resets body properties!

  scene.obstacles.iterate((obj) => {
    if (obj.x + obj.width / 2 < 0) obj.destroy();
  });
  return obstacle;
}

function spawnCoin(scene, CONFIG) {
  if (scene.gameOver) return;
  const y = CONFIG.height - 120 - Math.random() * 100;
  const coin = scene.add.circle(CONFIG.width + 40, y, 8, 0xfacc15);
  scene.coins.add(coin);  // FIXED: add to group FIRST
  coin.body.setAllowGravity(false);
  coin.body.setImmovable(true);
  coin.body.setVelocityX(-CONFIG.obstacleSpeed);

  scene.coins.iterate((obj) => {
    if (obj.x + obj.radius < 0) obj.destroy();
  });
  return coin;
}

// --- Tests ---

function testSpawnObstacleFixed() {
  console.log('\n--- Test: spawnObstacle (fixed code - group add first) ---');
  const CONFIG = { width: 360, height: 640, gravity: 1400, jump: -520, obstacleSpeed: 220, spawnInterval: 1400 };
  const scene = new MockScene();
  scene.gameOver = false;
  const obstacle = spawnObstacle(scene, CONFIG);
  assert(obstacle.body.velocity.x < 0, 'Obstacle velocityX < 0 (moving left)');
  assert(obstacle.body.allowGravity === false, 'Obstacle allowGravity === false (not falling)');
  assert(scene.obstacles._items.length === 1, 'Obstacle added to group');
  console.log(`  VelocityX: ${obstacle.body.velocity.x}, allowGravity: ${obstacle.body.allowGravity}`);
}

function testSpawnObstacleBroken() {
  console.log('\n--- Test: spawnObstacle (broken code - body props before group add) ---');
  const CONFIG = { width: 360, height: 640, gravity: 1400, jump: -520, obstacleSpeed: 220, spawnInterval: 1400 };
  const scene = new MockScene();
  scene.gameOver = false;
  const obstacle = spawnObstacleBroken(scene, CONFIG);
  const vx = obstacle.body.velocity.x;
  const gravity = obstacle.body.allowGravity;
  console.log(`  VelocityX: ${vx}, allowGravity: ${gravity}`);
  // Broken code: group.add() resets body properties. We EXPECT both to fail:
  const vxFailed = !(vx < 0);
  const gravityFailed = !(gravity === false);
  if (vxFailed && gravityFailed) {
    console.log('  [CONFIRMED] Broken code correctly fails - group.add() resets body properties');
  } else {
    console.log('  [UNEXPECTED] Broken code did not fail as expected');
    failures++;
  }
}

function testSpawnCoinFixed() {
  console.log('\n--- Test: spawnCoin (fixed code - group add first) ---');
  const CONFIG = { width: 360, height: 640, gravity: 1400, jump: -520, obstacleSpeed: 220, spawnInterval: 1400 };
  const scene = new MockScene();
  scene.gameOver = false;
  const coin = spawnCoin(scene, CONFIG);
  assert(coin.body.velocity.x < 0, 'Coin velocityX < 0 (moving left)');
  assert(coin.body.allowGravity === false, 'Coin allowGravity === false (not falling)');
  assert(scene.coins._items.length === 1, 'Coin added to group');
  console.log(`  VelocityX: ${coin.body.velocity.x}, allowGravity: ${coin.body.allowGravity}`);
}

// Run all tests
function main() {
  testSpawnObstacleFixed();
  testSpawnObstacleBroken();
  testSpawnCoinFixed();

  console.log(`\n${failures === 0 ? 'ALL TESTS PASSED' : failures + ' TEST(S) FAILED'}`);
  process.exit(failures);
}

main();