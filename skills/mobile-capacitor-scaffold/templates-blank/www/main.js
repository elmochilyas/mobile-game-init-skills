import Phaser from 'phaser'
import { App } from '@capacitor/app'

// Blank Phaser starter (experimental): title scene, a tappable play scene,
// pause (button / Esc / P / app background), save to localStorage, and the
// Android back button. Deliberately no gameplay — build your core loop here.

const CONFIG = {
  width: 360,
  height: 640,
}

const SAVE_KEY = 'blank-starter-save-v1'

const lockOrientation = () => {
  if (typeof screen !== 'undefined' && screen.orientation && screen.orientation.lock) {
    screen.orientation.lock('portrait').catch(() => {})
  }
}

// Single back-button handler for the whole app (registered once).
let activeScene = null
try {
  App.addListener('backButton', () => {
    if (activeScene && typeof activeScene.handleBackButton === 'function') {
      activeScene.handleBackButton()
    } else if (App.exitApp) {
      App.exitApp().catch(() => {})
    }
  })
} catch (e) {
  // Capacitor not available (plain web dev) — back button not applicable
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch (e) {
    return null
  }
}

function makeButton(scene, x, y, label, onTap) {
  const btn = scene.add.text(x, y, label, {
    fontSize: '28px',
    color: '#e2e8f0',
    backgroundColor: '#1e293b',
    padding: { x: 18, y: 10 },
  }).setOrigin(0.5).setInteractive({ useHandCursor: true })
  btn.on('pointerdown', onTap)
  return btn
}

class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene')
  }

  create() {
    activeScene = this
    lockOrientation()
    this.add.rectangle(0, 0, CONFIG.width, CONFIG.height, 0x0f172a).setOrigin(0)

    const title = (typeof document !== 'undefined' && document.title) || 'My Game'
    this.add.text(CONFIG.width / 2, CONFIG.height * 0.28, title, {
      fontSize: '40px', color: '#f8fafc', align: 'center', wordWrap: { width: CONFIG.width - 40 },
    }).setOrigin(0.5)

    this.add.text(CONFIG.width / 2, CONFIG.height * 0.36, 'Blank starter — add your gameplay here', {
      fontSize: '18px', color: '#94a3b8', align: 'center', wordWrap: { width: CONFIG.width - 40 },
    }).setOrigin(0.5)

    makeButton(this, CONFIG.width / 2, CONFIG.height * 0.52, '▶  Start', () => {
      this.scene.start('PlayScene', { taps: 0 })
    })

    const save = loadSave()
    if (save && typeof save.taps === 'number') {
      this.add.text(CONFIG.width / 2, CONFIG.height * 0.62, `Saved: ${save.taps} taps`, {
        fontSize: '18px', color: '#94a3b8',
      }).setOrigin(0.5)
      makeButton(this, CONFIG.width / 2, CONFIG.height * 0.70, '↩  Continue', () => {
        this.scene.start('PlayScene', { taps: save.taps })
      })
    }
  }

  handleBackButton() {
    if (App.exitApp) App.exitApp().catch(() => {})
  }
}

class PlayScene extends Phaser.Scene {
  constructor() {
    super('PlayScene')
    this.taps = 0
    this.paused = false
  }

  init(data) {
    this.taps = (data && typeof data.taps === 'number') ? data.taps : 0
    this.paused = false
  }

  create() {
    activeScene = this
    this.add.rectangle(0, 0, CONFIG.width, CONFIG.height, 0x0f172a).setOrigin(0)

    this.countText = this.add.text(CONFIG.width / 2, CONFIG.height * 0.30, `Taps: ${this.taps}`, {
      fontSize: '36px', color: '#f8fafc',
    }).setOrigin(0.5)

    this.add.text(CONFIG.width / 2, CONFIG.height * 0.38, 'Tap anywhere — this is your blank canvas', {
      fontSize: '17px', color: '#94a3b8', align: 'center', wordWrap: { width: CONFIG.width - 40 },
    }).setOrigin(0.5)

    this.pauseButton = makeButton(this, CONFIG.width - 16, 36, '❚❚ Pause', () => this.pauseGame())
    // Anchor by the right edge (not the centre) at width-16, so the button
    // is fully on screen in both portrait and landscape.
    this.pauseButton.setOrigin(1, 0.5)

    this.statusText = this.add.text(CONFIG.width / 2, CONFIG.height * 0.80, '', {
      fontSize: '18px', color: '#38bdf8',
    }).setOrigin(0.5)

    // Pause overlay (hidden until paused)
    this.overlay = this.add.container(0, 0)
    const dim = this.add.rectangle(0, 0, CONFIG.width, CONFIG.height, 0x020617, 0.72).setOrigin(0)
    dim.setInteractive()
    this.overlay.add(dim)
    this.overlay.add(this.add.text(CONFIG.width / 2, CONFIG.height * 0.32, 'Paused', {
      fontSize: '36px', color: '#f8fafc',
    }).setOrigin(0.5))
    const resumeBtn = makeButton(this, CONFIG.width / 2, CONFIG.height * 0.44, '▶  Resume', () => this.resumeGame())
    const saveBtn = makeButton(this, CONFIG.width / 2, CONFIG.height * 0.54, '💾  Save', () => this.saveGame())
    const titleBtn = makeButton(this, CONFIG.width / 2, CONFIG.height * 0.64, '🏠  Title', () => {
      this.scene.start('TitleScene')
    })
    this.overlay.add([resumeBtn, saveBtn, titleBtn])
    this.overlay.setVisible(false)

    // Tap counter (the only "play" in the blank starter)
    this.input.on('pointerdown', (pointer) => {
      if (this.paused) return
      // Ignore taps on the pause button itself (it pauses via its own handler)
      if (pointer) {
        const pb = this.pauseButton.getBounds()
        if (pointer.x >= pb.x && pointer.x <= pb.x + pb.width && pointer.y >= pb.y && pointer.y <= pb.y + pb.height) return
      }
      this.taps++
      this.countText.setText(`Taps: ${this.taps}`)
    })

    if (this.input.keyboard) {
      this.input.keyboard.on('keydown-P', () => this.togglePause())
      this.input.keyboard.on('keydown-ESC', () => this.togglePause())
    }

    const onVisibility = () => {
      if (document.hidden && !this.paused) this.pauseGame()
    }
    document.addEventListener('visibilitychange', onVisibility)
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', onVisibility))
  }

  togglePause() {
    if (this.paused) this.resumeGame()
    else this.pauseGame()
  }

  pauseGame() {
    if (this.paused) return
    this.paused = true
    this.overlay.setVisible(true)
    this.pauseButton.setVisible(false)
  }

  resumeGame() {
    if (!this.paused) return
    this.paused = false
    this.overlay.setVisible(false)
    this.pauseButton.setVisible(true)
  }

  saveGame() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ taps: this.taps }))
      this.statusText.setText('Saved ✓')
    } catch (e) {
      this.statusText.setText('Could not save')
    }
  }

  handleBackButton() {
    // Back while playing pauses; back while paused returns to the title.
    if (this.paused) this.scene.start('TitleScene')
    else this.pauseGame()
  }
}

const config = {
  type: Phaser.AUTO,
  width: CONFIG.width,
  height: CONFIG.height,
  parent: 'game',
  backgroundColor: '#0f172a',
  scene: [TitleScene, PlayScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
}

new Phaser.Game(config)
