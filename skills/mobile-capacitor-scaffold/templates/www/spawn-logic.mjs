// Spawn logic for the mobile game — no Phaser import, duck-typed scene.
// Imported by www/main.js (the game) and by tests/test-phaser-spawn.mjs (tests),
// so the tests exercise the exact code that runs on the phone.
//
// Bug this guards against: body properties must be set AFTER adding the
// object to a physics group. Adding to the group resets body properties
// (gravity allowance, immovability, velocity), so setting them first
// silently loses them — obstacles/coins then fall under gravity instead
// of travelling left.

/** Spawn an obstacle at the right edge, travelling left. Returns it, or null if game over. */
export function spawnObstacle(scene, config) {
  if (scene.gameOver) return null
  const h = 40 + Math.random() * 60
  const obstacle = scene.add.rectangle(
    config.width + 20,
    config.height - 56 - h / 2,
    24,
    h,
    0xf87171
  )
  // Add to group FIRST, then set body properties — adding to a physics
  // group resets body properties, so they must be set after.
  scene.obstacles.add(obstacle)
  obstacle.body.setAllowGravity(false)
  obstacle.body.setImmovable(true)
  obstacle.body.setVelocityX(-config.obstacleSpeed)

  scene.obstacles.children.iterate((obj) => {
    if (obj.x + obj.width / 2 < 0) {
      obj.destroy()
    }
  })
  return obstacle
}

/** Spawn a coin at the right edge, travelling left. Returns it, or null if game over. */
export function spawnCoin(scene, config) {
  if (scene.gameOver) return null
  const y = config.height - 120 - Math.random() * 100
  const coin = scene.add.circle(config.width + 40, y, 8, 0xfacc15)
  // Add to group FIRST, then set body properties — adding to a physics
  // group resets body properties, so they must be set after.
  scene.coins.add(coin)
  coin.body.setAllowGravity(false)
  coin.body.setImmovable(true)
  coin.body.setVelocityX(-config.obstacleSpeed)

  scene.coins.children.iterate((obj) => {
    if (obj.x + obj.radius < 0) {
      obj.destroy()
    }
  })
  return coin
}
