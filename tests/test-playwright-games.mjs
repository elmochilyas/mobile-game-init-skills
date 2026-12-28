// Headless-browser tests (Playwright) against the REAL built games.
//
// Builds each template set with Vite (runner + blank starter, portrait and
// landscape), serves dist/ over HTTP, and drives the actual Phaser canvas:
//   runner: obstacles and coins move left, tap jumps, game over → restart
//   blank:  every button is fully inside the canvas; start/pause/resume/save
// Assertions read screenshot pixels (Phaser canvas colours) and DOM text
// (#score/#hint), plus localStorage for the blank starter's save.
//
// Run all:    node tests/test-playwright-games.mjs
// Run subset: node tests/test-playwright-games.mjs blank-portrait runner-landscape
//
// Requires Chromium: `npx playwright install chromium` (CI does this).

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { PNG } from 'pngjs'

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const VITE_BIN = join(REPO_ROOT, 'node_modules', 'vite', 'bin', 'vite.js')

const VARIANTS = [
  { id: 'runner-portrait', kind: 'runner', orientation: 'portrait', viewport: { width: 420, height: 760 } },
  { id: 'runner-landscape', kind: 'runner', orientation: 'landscape', viewport: { width: 760, height: 420 } },
  { id: 'blank-portrait', kind: 'blank', orientation: 'portrait', viewport: { width: 420, height: 760 } },
  { id: 'blank-landscape', kind: 'blank', orientation: 'landscape', viewport: { width: 760, height: 420 } },
]

const COLORS = {
  obstacle: [248, 113, 113], // 0xf87171
  coin: [250, 204, 21],      // 0xfacc15
  player: [56, 189, 248],    // 0x38bdf8
  buttonBg: [30, 41, 59],    // 0x1e293b (Phaser text backgroundColor)
}

// ---------------------------------------------------------------------------
// Build + serve helpers
// ---------------------------------------------------------------------------

function buildVariant(workRoot, variant) {
  const srcDir = join(REPO_ROOT, 'skills/mobile-capacitor-scaffold', variant.kind === 'runner' ? 'templates' : 'templates-blank')
  const projectDir = join(workRoot, variant.id)
  cpSync(srcDir, projectDir, { recursive: true })

  const appName = `Playwright ${variant.kind === 'runner' ? 'Runner' : 'Blank'} ${variant.orientation}`
  const appId = `com.example.playwright${variant.kind}${variant.orientation}`
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name)
      if (entry.isDirectory()) walk(p)
      else if (/\.(json|md|html|js|css)$/.test(entry.name)) {
        const text = readFileSync(p, 'utf8').replaceAll('{{APP_NAME}}', appName).replaceAll('{{APP_ID}}', appId)
        writeFileSync(p, text, 'utf8')
      }
    }
  }
  walk(projectDir)

  // Apply orientation exactly like init.mjs does for --config projects:
  // canvas size + orientation lock in www/main.js.
  const mainPath = join(projectDir, 'www', 'main.js')
  const width = variant.orientation === 'landscape' ? 640 : 360
  const height = variant.orientation === 'landscape' ? 360 : 640
  let main = readFileSync(mainPath, 'utf8')
  main = main.replace(/width:\s*\d+,\s*\n(\s*)height:\s*\d+,/, `width: ${width},\n$1height: ${height},`)
  main = main.replace(/lock\('(?:portrait|landscape)'\)/, `lock('${variant.orientation}')`)
  writeFileSync(mainPath, main, 'utf8')

  const result = spawnSync(process.execPath, [VITE_BIN, 'build'], { cwd: projectDir, encoding: 'utf8' })
  assert.equal(result.status, 0, `vite build failed for ${variant.id}:\n${result.stdout}\n${result.stderr}`)
  return join(projectDir, 'dist')
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' }

function serveDir(distDir) {
  const server = createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '')
    const filePath = resolve(join(distDir, rel))
    if (!filePath.startsWith(resolve(distDir)) || !existsSync(filePath) || !statSync(filePath).isFile()) {
      res.writeHead(404); res.end('not found'); return
    }
    res.writeHead(200, { 'content-type': MIME[extname(filePath)] ?? 'application/octet-stream' })
    res.end(readFileSync(filePath))
  })
  return new Promise((res) => {
    server.listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((r) => server.close(r)) }))
  })
}

// ---------------------------------------------------------------------------
// Screenshot pixel analysis
// ---------------------------------------------------------------------------

async function canvasBox(page) {
  const box = await page.locator('#game canvas').boundingBox()
  assert.ok(box && box.width > 50 && box.height > 50, `canvas not visible: ${JSON.stringify(box)}`)
  return box
}

async function screenshot(page) {
  return PNG.sync.read(await page.screenshot({ type: 'png' }))
}

function pixelAt(img, box, relX, relY) {
  const x = Math.round(box.x + relX); const y = Math.round(box.y + relY)
  const idx = (y * img.width + x) * 4
  return [img.data[idx], img.data[idx + 1], img.data[idx + 2]]
}

/** Connected components of a colour mask inside the canvas (canvas-relative bboxes). */
function colorComponents(img, box, [r, g, b], tolerance = 14, minCount = 50) {
  const x0 = Math.floor(box.x); const y0 = Math.floor(box.y)
  const w = Math.floor(box.width); const h = Math.floor(box.height)
  const mask = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = ((y0 + y) * img.width + (x0 + x)) * 4
      if (Math.abs(img.data[idx] - r) <= tolerance && Math.abs(img.data[idx + 1] - g) <= tolerance && Math.abs(img.data[idx + 2] - b) <= tolerance) {
        mask[y * w + x] = 1
      }
    }
  }
  const visited = new Uint8Array(w * h)
  const comps = []
  const stack = []
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || visited[start]) continue
    let count = 0; let minX = w; let maxX = -1; let minY = h; let maxY = -1
    stack.length = 0; stack.push(start); visited[start] = 1
    while (stack.length > 0) {
      const cur = stack.pop()
      const cx = cur % w; const cy = Math.floor(cur / w)
      count++
      if (cx < minX) minX = cx; if (cx > maxX) maxX = cx
      if (cy < minY) minY = cy; if (cy > maxY) maxY = cy
      const neighbours = []
      if (cx > 0) neighbours.push(cur - 1)
      if (cx < w - 1) neighbours.push(cur + 1)
      if (cy > 0) neighbours.push(cur - w)
      if (cy < h - 1) neighbours.push(cur + w)
      for (const n of neighbours) {
        if (mask[n] && !visited[n]) { visited[n] = 1; stack.push(n) }
      }
    }
    if (count >= minCount) {
      comps.push({
        count, minX, maxX, minY, maxY,
        width: maxX - minX + 1, height: maxY - minY + 1,
        centerX: (minX + maxX) / 2, centerY: (minY + maxY) / 2,
      })
    }
  }
  return comps.sort((a, b) => b.count - a.count)
}

async function waitFor(page, fn, timeoutMs, label) {
  const deadline = Date.now() + timeoutMs
  let lastError = null
  while (Date.now() < deadline) {
    try {
      const value = await fn()
      if (value) return value
    } catch (e) { lastError = e }
    await page.waitForTimeout(150)
  }
  throw new Error(`timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ---------------------------------------------------------------------------
// Runner test
// ---------------------------------------------------------------------------

async function testRunner(browser, distDir, variant) {
  const { url, close } = await serveDir(distDir)
  const context = await browser.newContext({ viewport: variant.viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  try {
    await page.goto(url, { waitUntil: 'load' })
    await page.locator('#game canvas').waitFor({ state: 'visible', timeout: 15000 })
    await page.waitForTimeout(600)
    const box = await canvasBox(page)
    const tapFraction = async (fx, fy) => page.touchscreen.tap(box.x + fx * box.width, box.y + fy * box.height)
    const compsOf = async (color, minCount) => colorComponents(await screenshot(page), box, COLORS[color], 16, minCount)

    // One screenshot per sample, all colours from the same frame. (Taking a
    // fresh screenshot per colour is slow in CI and lets the game overtake
    // the test — the obstacle would kill the player before a later probe.)
    const sampleAll = async () => {
      const img = await screenshot(page)
      return {
        obstacles: colorComponents(img, box, COLORS.obstacle, 16, 150).filter((c) => c.height >= 25),
        coins: colorComponents(img, box, COLORS.coin, 16, 60).filter((c) => c.width >= 8 && c.width <= 45),
        player: colorComponents(img, box, COLORS.player, 16, 200)[0] ?? null,
      }
    }
    const leftmost = (list) => list.reduce((a, b) => (a.minX < b.minX ? a : b))
    const nearestTo = (list, prev) => (list.length ? list.reduce((best, c) => (Math.abs(c.minX - prev.minX) < Math.abs(best.minX - prev.minX) ? c : best)) : null)

    // Baseline sample early (player still alive and settled), then tap BETWEEN
    // the two movement samples so the obstacle cannot end the run first.
    const first = await waitFor(page, async () => {
      const s = await sampleAll()
      return s.obstacles.length > 0 && s.coins.length > 0 && s.player ? s : null
    }, 8000, 'obstacle, coin and player on screen together')
    const obstacleA = leftmost(first.obstacles)
    const coinA = leftmost(first.coins)
    const playerBefore = first.player
    const sampleAAt = Date.now()
    const hintBeforeTap = await page.locator('#hint').innerText()
    await tapFraction(0.5, 0.5)

    // Sample for ~1200ms: capture the movement sample >=450ms after baseline
    // and the highest jump point, whichever screenshots we manage to get.
    let obstacleB = null; let coinB = null; let minPlayerY = Infinity
    const sampleDeadline = Date.now() + 1200
    while (Date.now() < sampleDeadline && (!obstacleB || !coinB || minPlayerY >= playerBefore.centerY - 25)) {
      const s = await sampleAll()
      if (s.player) minPlayerY = Math.min(minPlayerY, s.player.centerY)
      if (!obstacleB && Date.now() - sampleAAt >= 450) {
        obstacleB = nearestTo(s.obstacles, obstacleA)
        coinB = nearestTo(s.coins, coinA)
      }
      await page.waitForTimeout(75)
    }
    assert.ok(obstacleB && coinB, 'obstacle and coin still tracked after 450ms')
    assert.ok(obstacleB.minX < obstacleA.minX - 25,
      `obstacle must move left: x ${obstacleA.minX} -> ${obstacleB.minX}`)
    assert.ok(coinB.minX < coinA.minX - 25,
      `coin must move left: x ${coinA.minX} -> ${coinB.minX}`)
    console.log(`[PASS] ${variant.id}: obstacles and coins move left`)
    assert.ok(minPlayerY < playerBefore.centerY - 25,
      `tap must jump (player y ${playerBefore.centerY} -> min ${minPlayerY}; hint before tap: "${hintBeforeTap}")`)
    console.log(`[PASS] ${variant.id}: tap jumps`)

    // Game over (stop tapping; an obstacle will hit), then tap restarts.
    await waitFor(page, async () => {
      const hint = await page.locator('#hint').innerText()
      return hint.includes('Game Over') ? hint : null
    }, 15000, '"Game Over" hint')
    console.log(`[PASS] ${variant.id}: game over reached`)

    await tapFraction(0.5, 0.5)
    await waitFor(page, async () => {
      const hint = await page.locator('#hint').innerText()
      return hint.includes('Tap to jump') ? hint : null
    }, 8000, 'restart hint "Tap to jump"')
    const score = (await page.locator('#score').innerText()).trim()
    assert.equal(score, 'Score: 0', `score resets on restart, got "${score}"`)
    const playerRestarted = await waitFor(page, async () => {
      const player = (await compsOf('player', 200))[0] ?? null
      return player && player.centerY > box.height * 0.75 ? player : null
    }, 8000, 'the player settled near the ground after restart')
    assert.ok(playerRestarted.centerY > box.height * 0.75,
      `player back near the ground after restart (centerY ${playerRestarted.centerY} / canvas ${box.height})`)
    console.log(`[PASS] ${variant.id}: restart works after game over`)
    assert.deepEqual(pageErrors, [], `no page errors: ${pageErrors.join('; ')}`)
  } finally {
    await context.close()
    await close()
  }
}

// ---------------------------------------------------------------------------
// Blank starter test
// ---------------------------------------------------------------------------

async function testBlank(browser, distDir, variant) {
  const { url, close } = await serveDir(distDir)
  const context = await browser.newContext({ viewport: variant.viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  try {
    await page.goto(url, { waitUntil: 'load' })
    await page.locator('#game canvas').waitFor({ state: 'visible', timeout: 15000 })
    await page.waitForTimeout(600)
    const box = await canvasBox(page)
    const tapFraction = async (fx, fy) => page.touchscreen.tap(box.x + fx * box.width, box.y + fy * box.height)
    const tapAt = async (relX, relY) => page.touchscreen.tap(box.x + relX, box.y + relY)
    const buttonComps = async () => colorComponents(await screenshot(page), box, COLORS.buttonBg, 10, 120)

    const assertButtonsInside = (comps, label) => {
      assert.ok(comps.length > 0, `${label}: expected at least one button`)
      const W = Math.floor(box.width); const H = Math.floor(box.height)
      const clipped = comps.filter((c) => c.minX < 2 || c.minY < 2 || c.maxX > W - 3 || c.maxY > H - 3)
      assert.deepEqual(clipped.map((c) => ({ minX: c.minX, minY: c.minY, maxX: c.maxX, maxY: c.maxY })),
        [], `${label}: every button must be fully inside the canvas (${W}x${H}); clipped: ${JSON.stringify(clipped)}`)
    }
    const pauseButtonOf = (comps) => comps
      .filter((c) => c.centerY < box.height * 0.18 && c.centerX > box.width * 0.5)
      .sort((a, b) => b.count - a.count)[0]

    // Title: Start button fully inside, then tap it.
    const titleComps = await waitFor(page, async () => {
      const comps = await buttonComps()
      return comps.length > 0 ? comps : null
    }, 8000, 'the Start button on the title scene')
    assertButtonsInside(titleComps, `${variant.id} title`)
    await tapFraction(0.5, 0.52)
    await page.waitForTimeout(500)

    // Play scene: Pause button appears — this is the regression check.
    const playComps = await waitFor(page, async () => {
      const comps = await buttonComps()
      return pauseButtonOf(comps) ? comps : null
    }, 8000, 'the Pause button on the play scene')
    assertButtonsInside(playComps, `${variant.id} play scene (pause button)`)
    console.log(`[PASS] ${variant.id}: every button fully inside the canvas (title + play)`)

    // Count a tap, then pause via the Pause button.
    await tapFraction(0.5, 0.7)
    await page.waitForTimeout(150)
    const pauseBtn = pauseButtonOf(playComps)
    await tapAt(pauseBtn.centerX, pauseBtn.centerY)
    await page.waitForTimeout(400)
    const pausedComps = await buttonComps()
    assertButtonsInside(pausedComps, `${variant.id} paused overlay`)
    // In landscape the overlay buttons are spaced closer than their height,
    // so their backgrounds can merge into one pixel component — assert on
    // total button area and a central component instead of a component count.
    const pausedButtonArea = pausedComps.reduce((sum, c) => sum + c.count, 0)
    const playButtonArea = playComps.reduce((sum, c) => sum + c.count, 0)
    assert.ok(pausedButtonArea > playButtonArea * 2, `paused overlay adds resume/save/title buttons (button area ${playButtonArea} -> ${pausedButtonArea})`)
    assert.ok(pausedComps.some((c) => c.centerX > box.width * 0.3 && c.centerX < box.width * 0.7 && c.centerY > box.height * 0.3 && c.centerY < box.height * 0.75),
      'paused overlay has a central button')
    const cornerDim = pixelAt(await screenshot(page), box, 6, 6)
    assert.ok(cornerDim[0] < 10, `pause overlay dims the canvas (corner pixel ${cornerDim})`)
    console.log(`[PASS] ${variant.id}: pause works`)

    // Resume via its button.
    await tapFraction(0.5, 0.44)
    await page.waitForTimeout(400)
    const resumedComps = await buttonComps()
    assert.equal(resumedComps.length, 1, `after resume only the Pause button remains, found ${resumedComps.length}`)
    const cornerLive = pixelAt(await screenshot(page), box, 6, 6)
    assert.ok(cornerLive[0] > 10, 'resume undims the canvas')
    console.log(`[PASS] ${variant.id}: resume works`)

    // Pause again and Save; the save must land in localStorage.
    const pauseBtn2 = pauseButtonOf(resumedComps)
    assert.ok(pauseBtn2, 'Pause button present again after resume')
    await tapAt(pauseBtn2.centerX, pauseBtn2.centerY)
    await page.waitForTimeout(400)
    await tapFraction(0.5, 0.54) // Save button in the overlay
    await page.waitForTimeout(400)
    const saved = await page.evaluate(() => localStorage.getItem('blank-starter-save-v1'))
    assert.ok(saved, 'Save writes blank-starter-save-v1 to localStorage')
    const parsed = JSON.parse(saved)
    assert.ok(typeof parsed.taps === 'number' && parsed.taps >= 1, `saved taps recorded, got ${saved}`)
    console.log(`[PASS] ${variant.id}: save works (localStorage taps=${parsed.taps})`)

    // Reload: saved state shows Start + Continue, both fully inside.
    await page.reload({ waitUntil: 'load' })
    await page.locator('#game canvas').waitFor({ state: 'visible', timeout: 15000 })
    await page.waitForTimeout(600)
    const reloadedComps = await waitFor(page, async () => {
      const comps = await buttonComps()
      return comps.length >= 2 ? comps : null
    }, 8000, 'Start + Continue buttons after reload with a save')
    assertButtonsInside(reloadedComps, `${variant.id} title after reload`)
    console.log(`[PASS] ${variant.id}: save persists across reload (Continue button)`)
    assert.deepEqual(pageErrors, [], `no page errors: ${pageErrors.join('; ')}`)
  } finally {
    await context.close()
    await close()
  }
}

// ---------------------------------------------------------------------------

async function main() {
  const selected = process.argv.slice(2)
  const variants = selected.length ? VARIANTS.filter((v) => selected.includes(v.id)) : VARIANTS
  if (variants.length === 0) {
    console.error(`usage: node tests/test-playwright-games.mjs [${VARIANTS.map((v) => v.id).join(' ')}]`)
    process.exit(2)
  }
  assert.ok(existsSync(VITE_BIN), `vite not found at ${VITE_BIN} — run npm install first`)

  const workRoot = mkdtempSync(join(REPO_ROOT, '.tmp-playwright-'))
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  try {
    for (const variant of variants) {
      const distDir = buildVariant(workRoot, variant)
      if (variant.kind === 'runner') await testRunner(browser, distDir, variant)
      else await testBlank(browser, distDir, variant)
    }
  } finally {
    await browser.close()
    rmSync(workRoot, { recursive: true, force: true })
  }
  console.log('\nALL PLAYWRIGHT TESTS PASSED')
}

main().catch((e) => {
  console.error(`\nFAIL: ${e.message}`)
  process.exit(1)
})
