// Coin logic for the mobile game — pure functions, no Phaser dependency.
// Imported by www/main.js and by tests.

/** Destroy coins that have moved off the left edge of the screen. */
export function destroyOffScreenCoins(coins) {
  let destroyed = 0
  coins.children.iterate((obj) => {
    if (obj.x + obj.radius < 0) {
      obj.destroy()
      destroyed++
    }
  })
  return destroyed
}

/** Return true when a new coin should be spawned (no coins, no timer pending, game active). */
export function shouldRespawnCoin(gameOver, paused, coinTimer, coins) {
  return !gameOver && !paused && !coinTimer && coins.children.size === 0
}
