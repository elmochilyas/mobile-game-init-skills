import Phaser from 'phaser'
import { App } from '@capacitor/app'
import { destroyOffScreenCoins, shouldRespawnCoin } from './coin-logic.mjs'

const CONFIG = {
  width: 360,
  height: 640,
  gravity: 1400,
  jump: -520,
  obstacleSpeed: 220,
  spawnInterval: 1400,
}

let audioCtx = null
let audioUnlocked = false

// --- Audio unlock (WebView requires user gesture before AudioContext works) ---
const unlockAudio = () => {
  if (audioUnlocked) return
  audioCtx = new (window.AudioContext || window.webkitAudioContext)()
  // Play an empty buffer to unlock
  const buf = audioCtx.createBuffer(1, 1, 22050)
  const src = audioCtx.createBufferSource()
  src.buffer = buf
  src.connect(audioCtx.destination)
  src.start(0)
  audioUnlocked = true
}

const playTone = (freq, type = 'square', duration = 0.05) => {
  if (!audioUnlocked || !audioCtx) return
  const osc = audioCtx.createOscillator()
  const gain = audioCtx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime)
  gain.gain.setValueAtTime(0.1, audioCtx.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration)
  osc.connect(gain)
  gain.connect(audioCtx.destination)
  osc.start()
  osc.stop(audioCtx.currentTime + duration)
}

const playJumpSfx = () => playTone(440, 'square', 0.06)
const playCoinSfx = () => playTone(880, 'sine', 0.08)
const playDieSfx = () => playTone(150, 'sawtooth', 0.3)

// --- Haptics (Vibration API) ---
const vibrate = (pattern) => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    navigator.vibrate(pattern)
  }
}

// --- Orientation lock ---
const lockOrientation = () => {
  if (typeof screen !== 'undefined' && screen.orientation && screen.orientation.lock) {
    screen.orientation.lock('portrait').catch(() => {})
  }
}

class BootScene extends Phaser.Scene {
  preload() {
    // No external assets — everything is drawn programmatically
  }

  create() {
    lockOrientation()
    this.scene.start('GameScene')
  }
}

class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene')
  }

  create() {
    this.score = 0
    this.gameOver = false
    this.paused = false
    this.lastFrameTime = 0
    this.frameCount = 0
    this.fps = 0
    this.coinTimer = null

    // Background
    this.add.rectangle(0, 0, CONFIG.width, CONFIG.height, 0x0f172a).setOrigin(0)

    // Ground
    this.ground = this.add.rectangle(0, CONFIG.height - 56, CONFIG.width, 56, 0x334155).setOrigin(0)
    this.physics.add.existing(this.ground)
    this.ground.body.setAllowGravity(false)
    this.ground.body.setImmovable(true)

    // Player — gravity comes from the world physics config (set once), not per-body
    this.player = this.add.rectangle(60, CONFIG.height - 112, 32, 32, 0x38bdf8)
    this.physics.add.existing(this.player)
    this.player.body.setCollideWorldBounds(true)
    this.player.body.setBounce(0)
    this.player.jumps = 0
    this.player.maxJumps = 2

    // Obstacles group
    this.obstacles = this.physics.add.group()

    // Coins group
    this.coins = this.physics.add.group()

    // Collisions
    this.physics.add.collider(this.player, this.ground, () => {
      this.player.jumps = 0
    })
    this.physics.add.collider(this.player, this.obstacles, this.hitObstacle, null, this)
    this.physics.add.overlap(this.player, this.coins, this.collectCoin, null, this)

    // Input — unlock audio on first touch, then jump / resume / restart
    const handleInput = () => {
      unlockAudio()
      if (this.gameOver) {
        this.restart()
        return
      }
      if (this.paused) {
        this.resumeGame()
        return
      }
      playJumpSfx()
      vibrate(10)
      this.jump()
    }
    this.input.on('pointerdown', handleInput)
    this.input.keyboard.on('keydown-SPACE', handleInput)
    this.input.keyboard.on('keydown-UP', handleInput)

    // Spawn timer
    this.time.addEvent({
      delay: CONFIG.spawnInterval,
      callback: this.spawnObstacle,
      callbackScope: this,
      loop: true,
    })

    // Initial obstacle + coin
    this.spawnObstacle()
    this.spawnCoin()

    // Pause when app goes to background, resume when it comes back
    window.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pauseGame()
      } else {
        this.resumeGame()
      }
    })

    // Android back button (@capacitor/app)
    try {
      App.addListener('backButton', () => {
        if (this.gameOver) {
          this.restart()
        } else {
          this.pauseGame()
        }
      })
    } catch (e) {
      // Capacitor not available (plain web dev) — back button not applicable
    }

    this.updateScore()
  }

  jump() {
    if (this.gameOver || this.paused) return
    if (this.player.jumps < this.player.maxJumps) {
      this.player.body.setVelocityY(CONFIG.jump)
      this.player.jumps++
      this.tweens.add({
        targets: this.player,
        scaleX: 0.8,
        scaleY: 1.2,
        duration: 100,
        yoyo: true,
      })
    }
  }

  resumeGame() {
    if (this.gameOver) return
    this.paused = false
    this.physics.resume()
    const hint = document.getElementById('hint')
    if (hint) hint.textContent = 'Tap to jump'
  }

  pauseGame() {
    if (this.gameOver) return
    this.paused = true
    this.physics.pause()
    const hint = document.getElementById('hint')
    if (hint) hint.textContent = 'Paused — tap to resume'
  }

  spawnObstacle() {
    if (this.gameOver) return
    const h = 40 + Math.random() * 60
    const obstacle = this.add.rectangle(
      CONFIG.width + 20,
      CONFIG.height - 56 - h / 2,
      24,
      h,
      0xf87171
    )
    // Add to group FIRST, then set body properties — adding to a physics
    // group resets body properties, so they must be set after.
    this.obstacles.add(obstacle)
    obstacle.body.setAllowGravity(false)
    obstacle.body.setImmovable(true)
    obstacle.body.setVelocityX(-CONFIG.obstacleSpeed)

    this.obstacles.children.iterate((obj) => {
      if (obj.x + obj.width / 2 < 0) {
        obj.destroy()
      }
    })
  }

  spawnCoin() {
    if (this.gameOver) return
    const y = CONFIG.height - 120 - Math.random() * 100
    const coin = this.add.circle(CONFIG.width + 40, y, 8, 0xfacc15)
    // Add to group FIRST, then set body properties — adding to a physics
    // group resets body properties, so they must be set after.
    this.coins.add(coin)
    coin.body.setAllowGravity(false)
    coin.body.setImmovable(true)
    coin.body.setVelocityX(-CONFIG.obstacleSpeed)

    this.coins.children.iterate((obj) => {
      if (obj.x + obj.radius < 0) {
        obj.destroy()
      }
    })
  }

  collectCoin(player, coin) {
    coin.destroy()
    this.score += 10
    this.updateScore()
    playCoinSfx()
    vibrate(20)
    // Respawn a coin after a delay (only one coin at a time)
    if (this.coinTimer) {
      this.coinTimer.destroy()
      this.coinTimer = null
    }
    this.coinTimer = this.time.delayedCall(800, () => {
      this.coinTimer = null
      this.spawnCoin()
    })
  }

  hitObstacle() {
    if (this.gameOver) return
    this.gameOver = true
    this.physics.pause()
    // Flash red on game over (setFillStyle, not tint — Rectangle.clearTint is unreliable)
    this.player.setFillStyle(0xff0000)
    playDieSfx()
    vibrate([50, 100, 50])
    // Stop any pending coin respawn
    if (this.coinTimer) {
      this.coinTimer.destroy()
      this.coinTimer = null
    }
    // Save best score
    const best = localStorage.getItem('mygame-best') || 0
    if (this.score > best) {
      localStorage.setItem('mygame-best', this.score)
    }
    this.showGameOver()
  }

  updateScore() {
    const el = document.getElementById('score')
    if (el) el.textContent = `Score: ${this.score}`
  }

  showGameOver() {
    const hint = document.getElementById('hint')
    if (hint) {
      hint.textContent = `Game Over — Best: ${localStorage.getItem('mygame-best') || 0}. Tap to restart.`
      hint.style.opacity = '1'
    }
  }

  restart() {
    this.gameOver = false
    this.paused = false
    this.score = 0
    this.updateScore()
    this.player.body.reset(60, CONFIG.height - 112)
    this.player.body.setVelocityY(0)
    this.player.jumps = 0
    // Restore original player colour (replaces clearTint which crashes on Rectangle)
    this.player.setFillStyle(0x38bdf8)
    // Reset speed so the game doesn't start faster than it began
    CONFIG.obstacleSpeed = 220
    this.obstacles.clear(true, true)
    this.coins.clear(true, true)
    if (this.coinTimer) {
      this.coinTimer.destroy()
      this.coinTimer = null
    }
    this.spawnObstacle()
    this.spawnCoin()
    this.physics.resume()
    const hint = document.getElementById('hint')
    if (hint) hint.textContent = 'Tap to jump'
  }

  update(time, delta) {
    if (this.gameOver || this.paused) return

    // FPS counter
    this.frameCount++
    if (time - this.lastFrameTime >= 1000) {
      this.fps = this.frameCount
      this.frameCount = 0
      this.lastFrameTime = time
      const el = document.getElementById('fps')
      if (el) el.textContent = `FPS: ${this.fps}`
    }

    // Gradually speed up
    if (this.score > 0 && Math.floor(this.score / 100) % 5 === 0) {
      CONFIG.obstacleSpeed = 220 + (this.score / 100) * 10
    }

    // Respawn missed coins: if no coin exists and no respawn is pending, spawn one
    if (shouldRespawnCoin(this.gameOver, this.paused, this.coinTimer, this.coins)) {
      this.spawnCoin()
    }

    // Destroy off-screen coins so a new one can spawn
    destroyOffScreenCoins(this.coins)
  }
}

const config = {
  type: Phaser.AUTO,
  width: CONFIG.width,
  height: CONFIG.height,
  parent: 'game',
  backgroundColor: '#0f172a',
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: CONFIG.gravity }, debug: false },
  },
  scene: [BootScene, GameScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
}

new Phaser.Game(config)
