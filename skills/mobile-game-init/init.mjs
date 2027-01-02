#!/usr/bin/env node
/**
 * init.mjs — idempotent one-command mobile game init.
 *
 * Works from any install path. Run inside your project folder:
 *
 *   node <skill-dir>/skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"
 *
 * Or question-driven mode with a validated game.json (see SKILL.md / interview.mjs):
 *
 *   node <skill-dir>/skills/mobile-game-init/init.mjs --config game.json
 *
 * --config mode validates first, then routes via rules.mjs: runner ->
 * supported Phaser+Capacitor template, other 2D genres -> experimental blank
 * starter, unsupported -> advice only, exit code 2, nothing generated.
 * Invalid config exits 1 and also generates nothing. Without --config the
 * original command above behaves exactly as before.
 *
 * Steps (all idempotent — safe to re-run):
 *   1. Check tools (Node 24+, JDK 21, Android SDK 37, adb, sdkmanager, JAVA_HOME, ANDROID_HOME)
 *   2. Copy templates into project (never overwrites existing user files)
 *   3. Replace {{APP_ID}} / {{APP_NAME}} placeholders
 *   4. npm install (skipped if node_modules exists)
 *   5. npx cap add android (skipped if android/ exists)
 *   6. npm run build:android (Vite build + cap sync + Gradle debug APK)
 *   7. npm run test:device (adb install -r, only if a phone is connected)
 */

import { execSync } from 'child_process'
import { existsSync, mkdirSync, copyFileSync, readdirSync, statSync, readFileSync, writeFileSync, realpathSync } from 'fs'
import { join, resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { decidePath } from './rules.mjs'
import { validateGameConfig, deriveAppName, appIdFromAppName } from './validate-config.mjs'
import { renderGameDoc, renderGodotGameDoc, writeGameDoc } from './game-doc.mjs'

const SCRIPT_DIR = dirname(resolve(process.argv[1] || '.'))
const args = process.argv.slice(2)
// Simple argument parser supporting both --flag value and --flag=value formats
const values = {}
let i = 0
while (i < args.length) {
  const arg = args[i]
  if (arg.startsWith('--')) {
    const eqIdx = arg.indexOf('=')
    if (eqIdx !== -1) {
      values[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1)
    } else if (i + 1 < args.length && !args[i + 1].startsWith('--')) {
      values[arg.slice(2)] = args[++i]
    } else {
      values[arg.slice(2)] = true
    }
  }
  i++
}
const PROJECT_ROOT = resolve(values.project ?? process.cwd())
// Templates live in mobile-capacitor-scaffold/: templates/ is the supported
// runner set, templates-blank/ is the experimental blank starter.
// Resolution order:
// 1. --templates <path> if provided (wins in both modes)
// 2. --config experimental -> ../mobile-capacitor-scaffold/templates-blank/
// 3. SCRIPT_DIR/../mobile-capacitor-scaffold/templates/ (default, unchanged)
let TEMPLATES_DIR = resolve(values.templates ?? join(SCRIPT_DIR, '..', 'mobile-capacitor-scaffold', 'templates'))
// Godot starter templates (used when gameDecision.path === 'godot-android').
let GODOT_TEMPLATES_DIR = resolve(join(SCRIPT_DIR, '..', 'mobile-capacitor-scaffold', 'templates-godot'))
// Godot executable: --godot <path> or GODOT_PATH env var. Required to build a
// Godot project; the build uses the Godot command line, not the MCP.
let GODOT_PATH = values.godot ?? process.env.GODOT_PATH ?? null
// Precedence: explicit CLI flags > game.json > defaults (resolved in loadConfig).
let APP_ID = values['app-id'] ?? 'com.example.mygame'
let APP_NAME = values['app-name'] ?? 'My Mobile Game'
// --config state (null in the original no-config command path)
let gameConfig = null
let gameDecision = null

let failures = 0
let warnings = 0

function log(msg)  { console.log(msg) }
function ok(msg)   { console.log('[OK]  ' + msg) }
function warn(msg) { console.log('[WARN] ' + msg); warnings++ }
function err(msg)  { console.error('[ERR] ' + msg); failures++ }

// If an existing capacitor.config.json disagrees with the effective identity
// (game.json/derived/CLI), stop before printing/building anything: template
// copy never overwrites it and placeholder replacement only fills {{...}}
// tokens, so continuing would print one ID while building another — and
// rewriting the config alone would not change the native Android appId.
// Untouched template placeholders ({{APP_ID}}/{{APP_NAME}}) are not a conflict.
function assertIdentityMatchesCapacitorConfig() {
  const capPath = join(PROJECT_ROOT, 'capacitor.config.json')
  if (!existsSync(capPath)) return
  let cap
  try {
    cap = JSON.parse(readFileSync(capPath, 'utf8'))
  } catch (e) {
    console.error(`[ERR] capacitor.config.json is not valid JSON (${e.message}) — stopping before any build. Fix it or remove it, then re-run. Nothing was generated or changed.`)
    process.exit(1)
  }
  const mismatches = []
  if (cap.appId !== undefined && cap.appId !== '{{APP_ID}}' && String(cap.appId) !== APP_ID) {
    mismatches.push(`appId mismatch: effective "${APP_ID}" (game.json/CLI) != capacitor.config.json "${cap.appId}"`)
  }
  if (cap.appName !== undefined && cap.appName !== '{{APP_NAME}}' && String(cap.appName) !== APP_NAME) {
    mismatches.push(`appName mismatch: effective "${APP_NAME}" (game.json/CLI) != capacitor.config.json "${cap.appName}"`)
  }
  if (mismatches.length === 0) return
  console.error('[ERR] Identity mismatch between game.json and capacitor.config.json — stopping before any build:')
  for (const mismatch of mismatches) console.error(`  - ${mismatch}`)
  console.error('Refusing to build one identity while printing another. To proceed, either:')
  console.error('  1. update capacitor.config.json appId/appName to the effective values above')
  console.error('     (and the native Android applicationId too, if android/ already exists), or')
  console.error('  2. fix game.json — or pass --app-id/--app-name — to match capacitor.config.json, or')
  console.error('  3. run in a new empty project folder.')
  console.error('Nothing was generated or changed.')
  process.exit(1)
}

// ============================================================
// --config game.json: load, validate, decide — BEFORE anything is generated.
// Invalid config -> exit 1, nothing created. Unsupported -> advice, exit 2,
// nothing created (not even the project dir or GAME.md).
// ============================================================
function loadConfig() {
  if (!values.config) return
  const configPath = resolve(values.config)
  log(`\n== Config: ${configPath} ==`)
  let rawText
  try {
    rawText = readFileSync(configPath, 'utf8')
  } catch (e) {
    console.error(`[ERR] Cannot read config ${configPath}: ${e.message}`)
    process.exit(1)
  }
  let raw
  try {
    raw = JSON.parse(rawText)
  } catch (e) {
    console.error(`[ERR] Config is not valid JSON: ${e.message}`)
    process.exit(1)
  }
  const { valid, errors, config } = validateGameConfig(raw)
  if (!valid) {
    console.error('[ERR] Invalid game config — nothing generated:')
    for (const error of errors) console.error(`  - ${error}`)
    process.exit(1)
  }
  gameDecision = decidePath(config.answers)
  // Placeholders copied from a previous/default config are NOT real values:
  // appName "My Mobile Game" / appId "com.example.mygame" in game.json are
  // treated as absent — derive a per-game identity from the idea and say so.
  let effectiveAppName = config.appName
  let effectiveAppId = config.appId
  if (raw.appName === 'My Mobile Game') {
    effectiveAppName = values['app-name'] ?? deriveAppName(config.idea)
    log(`appName "My Mobile Game" in game.json is a placeholder — deriving "${effectiveAppName}" from the idea. Set a real appName in game.json or pass --app-name to change it.`)
  }
  if (raw.appId === 'com.example.mygame') {
    effectiveAppId = values['app-id'] ?? appIdFromAppName(effectiveAppName)
    log(`appId "com.example.mygame" in game.json is a placeholder — deriving ${effectiveAppId} from "${effectiveAppName}" (not the shared default). Set a real appId in game.json or pass --app-id to change it.`)
  }
  gameConfig = { ...config, appName: effectiveAppName, appId: effectiveAppId }
  // --config never falls back silently to the shared com.example.mygame
  // default: the validator has already derived a per-game identity from
  // the idea/appName when game.json omits them — say so out loud.
  if (raw.appId === undefined && !values['app-id']) {
    log(`No appId in game.json — derived ${config.appId} from "${config.appName}" (not the com.example.mygame default). Set appId in game.json or pass --app-id to change it.`)
  }
  if (raw.appName === undefined && !values['app-name']) {
    log(`No appName in game.json — derived "${config.appName}" from the idea. Set appName in game.json or pass --app-name to change it.`)
  }
  APP_ID = values['app-id'] ?? effectiveAppId ?? APP_ID
  APP_NAME = values['app-name'] ?? effectiveAppName ?? APP_NAME
  log(`Path: ${gameDecision.path}  Support: ${gameDecision.support}`)
  log(`Reason: ${gameDecision.reason}`)
  if (gameDecision.support === 'experimental') {
    log('Experimental blank starter will be generated (title/pause/save/back button, no runner gameplay).')
  }
  for (const tip of gameDecision.advice) log(`  - ${tip}`)

  if (gameDecision.support === 'unsupported') {
    console.error('[ERR] Unsupported idea — advice only, nothing generated. Exit code 2.')
    process.exit(2)
  }

  assertIdentityMatchesCapacitorConfig()

  if (!values.templates && gameDecision.support === 'experimental') {
    TEMPLATES_DIR = resolve(join(SCRIPT_DIR, '..', 'mobile-capacitor-scaffold', 'templates-blank'))
  }
}

function run(cmd, { cwd = PROJECT_ROOT, ignoreErrors = false } = {}) {
  try {
    const out = execSync(cmd, { cwd, stdio: 'pipe', encoding: 'utf8', maxBuffer: 50 * 1024 * 1024, shell: true })
    return out.trim()
  } catch (e) {
    if (ignoreErrors) return null
    throw e
  }
}

function checkCmd(cmd, arg, pattern, name, hint) {
  try {
    const out = run(`${cmd} ${arg} 2>&1`, { ignoreErrors: true })
    if (out === null || out === '') {
      err(`${name} not found — ${hint}`)
      return false
    }
    if (pattern.test(out)) {
      ok(`${name}: ${out.split(/\r?\n/).filter(Boolean)[0].trim()}`)
      return true
    } else {
      err(`${name}: found but version didn't match ${pattern}`)
      return false
    }
  } catch (e) {
    err(`${name}: error — ${hint}`)
    return false
  }
}

export const MIN_NODE_MAJOR = 24

export function checkNodeVersion(output) {
  const firstLine = String(output || '').split(/\r?\n/).map(l => l.trim()).find(Boolean) || ''
  const match = firstLine.match(/v?(\d+)\.(\d+)\.(\d+)/)
  if (!match) {
    const label = firstLine || '(empty output)'
    return {
      ok: false,
      detected: label,
      message: `could not parse Node.js version from "${label}" — Node.js ${MIN_NODE_MAJOR} or higher is required`,
      firstLine,
    }
  }
  const major = Number(match[1])
  const detected = match[0]
  if (major >= MIN_NODE_MAJOR) {
    return { ok: true, major, detected, firstLine }
  }
  return {
    ok: false,
    major,
    detected,
    firstLine,
    message: `found ${detected}, but Node.js ${MIN_NODE_MAJOR} or higher is required`,
  }
}

export function checkJdkVersion(output) {
  const text = String(output || '')
  const firstLine = text.split(/\r?\n/).map(l => l.trim()).find(Boolean) || ''
  const quotedMatch = text.match(/\bversion\s+"([^"]+)"/i)
  const fallbackMatch = !quotedMatch
    ? firstLine.match(/^(?:(?:openjdk|java)\s+)?(\d+(?:\.\d+)*(?:[-+]\S*)?)(?:\s|$)/i)
    : null
  const ver = quotedMatch ? quotedMatch[1] : (fallbackMatch ? fallbackMatch[1] : null)
  if (!ver) {
    const label = firstLine || '(empty output)'
    return {
      ok: false,
      detected: label,
      firstLine,
      message: `could not parse JDK version from "${label}" — JDK 21 is required`,
    }
  }
  if (/^21(?:\.\d+)*(?:[-+].*)?$/.test(ver)) {
    return { ok: true, detected: ver, firstLine }
  }
  return {
    ok: false,
    detected: ver,
    firstLine,
    message: `found JDK ${ver}, but JDK 21 is required`,
  }
}

// ============================================================
// Step 1 — Environment check
// ============================================================
function checkTools() {
  log('\n== Step 1: Environment check ==')
  let allOk = true

  const nodeOut = run('node --version 2>&1', { ignoreErrors: true })
  if (nodeOut === null || nodeOut === '') {
    err('Node.js 24+ not found — https://nodejs.org (LTS v24+)')
    allOk = false
  } else {
    const res = checkNodeVersion(nodeOut)
    if (res.ok) ok(`Node.js 24+: ${res.firstLine}`)
    else { err(`Node.js 24+: ${res.message} — https://nodejs.org (LTS v24+)`); allOk = false }
  }
  if (!checkCmd('npm', '--version', /\d+\.\d+\.\d+/, 'npm', 'https://nodejs.org')) allOk = false
  if (!checkCmd('git', '--version', /\d+\.\d+\.\d+/, 'Git', 'https://git-scm.com')) allOk = false
  const javaOut = run('java -version 2>&1', { ignoreErrors: true })
  if (javaOut === null || javaOut === '') {
    err('JDK 21 not found — Install Temurin JDK 21, set JAVA_HOME')
    allOk = false
  } else {
    const res = checkJdkVersion(javaOut)
    if (res.ok) ok(`JDK 21: ${res.firstLine}`)
    else { err(`JDK 21: ${res.message} — Install Temurin JDK 21, set JAVA_HOME`); allOk = false }
  }
  if (!checkCmd('adb', 'version', /Android Debug Bridge version 1\.\d+\.\d+/, 'adb', 'Install Android SDK platform-tools, set ANDROID_HOME')) allOk = false
  if (!checkCmd('sdkmanager', '--version', /\d+\.\d+/, 'sdkmanager', 'Install Android SDK command-line tools, set ANDROID_HOME')) allOk = false

  const sdkOut = run('sdkmanager --list_installed 2>&1', { ignoreErrors: true }) || ''
  for (const pkg of ['platform-tools', 'platforms;android-37', 'build-tools;37.0.0']) {
    if (sdkOut.includes(pkg)) {
      ok(`SDK ${pkg} installed`)
    } else {
      err(`SDK ${pkg} not installed — run: sdkmanager "${pkg}"`)
      allOk = false
    }
  }

  if (process.env.JAVA_HOME) { ok(`JAVA_HOME: ${process.env.JAVA_HOME}`) }
  else { err('JAVA_HOME not set — set it to your JDK 21 folder'); allOk = false }
  if (process.env.ANDROID_HOME) { ok(`ANDROID_HOME: ${process.env.ANDROID_HOME}`) }
  else { err('ANDROID_HOME not set — set it to your Android SDK folder'); allOk = false }

  if (!allOk) {
    log('\nFix the missing tools above, then re-run init.mjs.')
    process.exit(1)
  }
  ok('Environment check passed')
}

function checkGodot() {
  log('\n== Step 1b: Godot executable ==')
  if (!GODOT_PATH) {
    err('Godot executable not found — pass --godot <path to Godot 4.x console/editor exe> or set GODOT_PATH')
    return
  }
  if (!existsSync(GODOT_PATH) || !statSync(GODOT_PATH).isFile()) {
    err(`Godot executable not found at ${GODOT_PATH} — pass --godot <path> or set GODOT_PATH`)
    return
  }
  ok(`Godot: ${GODOT_PATH}`)
}

// ============================================================
// Step 2 — Copy templates (never overwrite user files)
// ============================================================
function copyDirRecursive(src, dest) {
  if (!existsSync(src)) return
  const entries = readdirSync(src, { withFileTypes: true })
  for (const entry of entries) {
    const s = join(src, entry.name)
    const d = join(dest, entry.name)
    if (entry.isDirectory()) {
      if (!existsSync(d)) mkdirSync(d, { recursive: true })
      copyDirRecursive(s, d)
    } else {
      if (!existsSync(d)) {
        copyFileSync(s, d)
      }
      // If dest exists, skip — never overwrite user files
    }
  }
}

function scaffold() {
  const isGodot = Boolean(gameConfig && gameDecision && gameDecision.path === 'godot-android')
  const templateDir = isGodot ? GODOT_TEMPLATES_DIR : TEMPLATES_DIR
  log('\n== Step 2: Scaffold templates ==')
  if (!existsSync(templateDir)) {
    err(`Templates directory not found: ${templateDir}`)
    err('Run init.mjs from inside skills/mobile-game-init/ or pass --templates <path>')
    process.exit(1)
  }
  if (!existsSync(PROJECT_ROOT)) mkdirSync(PROJECT_ROOT, { recursive: true })
  copyDirRecursive(templateDir, PROJECT_ROOT)
  ok(`Templates copied from ${templateDir} (existing files not overwritten)`)
  if (gameConfig && gameDecision && gameDecision.support !== 'unsupported') {
    const result = isGodot
      ? writeGameDoc(PROJECT_ROOT, renderGodotGameDoc(gameConfig, gameDecision))
      : writeGameDoc(PROJECT_ROOT, renderGameDoc(gameConfig, gameDecision))
    if (result.action === 'written') ok('GAME.md generated from game.json')
    else if (result.action === 'unchanged') ok('GAME.md already up to date')
    else warn(`GAME.md already exists and differs (edited?) — wrote ${result.path} instead; GAME.md was NOT overwritten. Review ${result.path} and move it yourself if wanted.`)
  }
}

// ============================================================
// Step 3 — Replace placeholders
// ============================================================
function replacePlaceholders() {
  log('\n== Step 3: Replace placeholders ==')
  const FILES = [
    'capacitor.config.json',
    'package.json',
    'AGENTS.md',
    'www/index.html',
    ...(Boolean(gameDecision && gameDecision.path === 'godot-android') ? ['project.godot', 'export_presets.cfg'] : []),
  ]
  let replaced = 0
  for (const file of FILES) {
    const full = join(PROJECT_ROOT, file)
    if (!existsSync(full)) continue
    let content = readFileSync(full, 'utf8')
    const before = content
    content = content.replace(/\{\{APP_ID\}\}/g, APP_ID)
    content = content.replace(/\{\{APP_NAME\}\}/g, APP_NAME)
    if (content !== before) {
      writeFileSync(full, content, 'utf8')
      replaced++
      ok(`Replaced placeholders in ${file}`)
    }
  }
  if (replaced === 0) log('  (no placeholder files found or already replaced)')
}

// ============================================================
// Step 4 — npm install (skip if node_modules exists)
// ============================================================
function installDeps() {
  log('\n== Step 4: Install dependencies ==')
  if (Boolean(gameDecision && gameDecision.path === 'godot-android')) {
    ok('Godot project — no Node dependencies to install')
    return
  }
  if (existsSync(join(PROJECT_ROOT, 'node_modules'))) {
    ok('node_modules exists — skipping npm install')
    return
  }
  run('npm install')
  ok('npm install complete')
}

// ============================================================
// Step 5 — cap add android (skip if android/ exists)
// ============================================================
function addAndroid() {
  log('\n== Step 5: Add Android platform ==')
  if (Boolean(gameDecision && gameDecision.path === 'godot-android')) {
    ok('Godot project — Android is part of the Godot export, no Capacitor platform to add')
    return
  }
  if (existsSync(join(PROJECT_ROOT, 'android'))) {
    ok('android/ exists — skipping cap add android')
    return
  }
  run('npx cap add android')
  ok('Android platform added')
}

// ============================================================
// Step 5b — Apply orientation (--config mode only)
// Sets android:screenOrientation on MainActivity in the generated
// AndroidManifest.xml, and matches the web shell canvas size + lock in
// www/main.js. Re-running with the same orientation is a no-op.
// ============================================================
function applyOrientation() {
  if (!gameConfig) return
  const orientation = gameConfig.answers.orientation ?? 'portrait'
  log('\n== Step 5b: Apply orientation ==')

  // Godot: window/handheld/orientation in project.godot (1 = portrait,
  // 0 = landscape). The template ships portrait; flip to landscape when asked.
  if (Boolean(gameDecision && gameDecision.path === 'godot-android')) {
    const projectPath = join(PROJECT_ROOT, 'project.godot')
    if (existsSync(projectPath)) {
      const before = readFileSync(projectPath, 'utf8')
      const value = orientation === 'landscape' ? 0 : 1
      let content = before.replace(/window\/handheld\/orientation=\d+/, `window/handheld/orientation=${value}`)
      if (content !== before) {
        writeFileSync(projectPath, content, 'utf8')
        ok(`project.godot: window/handheld/orientation=${value} (${orientation})`)
      } else {
        log(`  (project.godot already ${orientation})`)
      }
    }
    return
  }

  const width = orientation === 'landscape' ? 640 : 360
  const height = orientation === 'landscape' ? 360 : 640

  // Web shell: canvas CONFIG + orientation lock (both template main.js
  // files use the same width/height lines and lock('portrait') call).
  const mainPath = join(PROJECT_ROOT, 'www', 'main.js')
  if (existsSync(mainPath)) {
    const before = readFileSync(mainPath, 'utf8')
    let content = before.replace(/width:\s*\d+,\s*\n(\s*)height:\s*\d+,/, `width: ${width},\n$1height: ${height},`)
    content = content.replace(/lock\('(?:portrait|landscape)'\)/, `lock('${orientation}')`)
    if (content !== before) {
      writeFileSync(mainPath, content, 'utf8')
      ok(`www/main.js: canvas ${width}x${height}, orientation lock '${orientation}'`)
    } else {
      log(`  (www/main.js already ${orientation})`)
    }
  }

  // Android project: MainActivity screenOrientation in the manifest.
  const manifestPath = join(PROJECT_ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml')
  if (!existsSync(manifestPath)) {
    warn(`AndroidManifest not found at ${manifestPath} — skipping manifest orientation`)
    return
  }
  const manifest = readFileSync(manifestPath, 'utf8')
  const activityRe = /<activity\b[^>]*MainActivity[^>]*>/
  if (!activityRe.test(manifest)) {
    warn('MainActivity <activity> not found in AndroidManifest.xml — skipping manifest orientation')
    return
  }
  const updated = manifest.replace(activityRe, (tag) => {
    if (/android:screenOrientation="[^"]*"/.test(tag)) {
      return tag.replace(/android:screenOrientation="[^"]*"/, `android:screenOrientation="${orientation}"`)
    }
    return tag.replace(/\s*>$/, ` android:screenOrientation="${orientation}">`)
  })
  if (updated !== manifest) {
    writeFileSync(manifestPath, updated, 'utf8')
    ok(`AndroidManifest.xml: MainActivity screenOrientation="${orientation}"`)
  } else {
    log(`  (AndroidManifest already ${orientation})`)
  }
}

// ============================================================
// Step 6 — Build
// ============================================================
function build() {
  const isGodot = Boolean(gameDecision && gameDecision.path === 'godot-android')
  log('\n== Step 6: Build debug APK ==')
  if (isGodot) {
    if (!GODOT_PATH) {
      err('Godot executable not found — pass --godot <path> or set GODOT_PATH')
      return
    }
    const buildDir = join(PROJECT_ROOT, 'build')
    if (!existsSync(buildDir)) mkdirSync(buildDir, { recursive: true })
    const apk = join(buildDir, 'game-debug.apk')
    run(`"${GODOT_PATH}" --headless --path "${PROJECT_ROOT}" --export-debug Android "${apk}"`)
    ok('Godot debug APK built')
    return
  }
  run('npm run build:android')
  ok('Debug APK built')
}

// ============================================================
// Step 7 — Install on device (only if phone connected)
// ============================================================
function installOnDevice() {
  const isGodot = Boolean(gameDecision && gameDecision.path === 'godot-android')
  const apkPath = isGodot
    ? join(PROJECT_ROOT, 'build', 'game-debug.apk')
    : join(PROJECT_ROOT, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk')
  const apkHint = isGodot
    ? 'build/game-debug.apk'
    : 'android/app/build/outputs/apk/debug/app-debug.apk'

  log('\n== Step 7: Device test ==')
  let devices
  try {
    devices = run('adb devices 2>&1', { ignoreErrors: true }) || ''
  } catch (e) {
    devices = ''
  }
  const lines = devices.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('List of devices'))

  let authorizedDevice = null
  for (const line of lines) {
    const [serial, state] = line.split(/\s+/)
    if (state === 'device') {
      authorizedDevice = serial
      break
    } else if (state === 'unauthorized') {
      warn(`Device ${serial} is unauthorized — authorize it on the phone, then re-run`)
    } else if (state === 'offline') {
      warn(`Device ${serial} is offline — check USB connection, then re-run`)
    } else {
      warn(`Device ${serial} has unknown state "${state}" — ignoring`)
    }
  }

  if (!authorizedDevice) {
    warn('No authorized Android device found (all devices unauthorized/offline or none connected)')
    log(`  APK is built at ${apkHint}`)
    log('  Plug in a phone with USB debugging, authorize the computer, then run: npm run test:device')
    return
  }

  const manualHint = isGodot
    ? `adb -s ${authorizedDevice} install -r build/game-debug.apk`
    : `adb -s ${authorizedDevice} install -r android/app/build/outputs/apk/debug/app-debug.apk`

  log(`Installing APK on authorized device ${authorizedDevice}...`)
  const installResult = run(`adb -s ${authorizedDevice} install -r "${apkPath}" 2>&1`, { ignoreErrors: true })
  if (installResult === null || installResult.includes('Failure') || installResult.includes('ERROR')) {
    err(`adb install failed on device ${authorizedDevice}`)
    err(`  Output: ${installResult || '(no output)'}`)
    log(`  APK is at ${apkHint}`)
    log('  Install manually with: ' + manualHint)
    return
  }
  ok(`APK installed on device ${authorizedDevice}`)
}

// ============================================================
// Main
// ============================================================
async function main() {
  log('mobile-game-init — idempotent one-command setup')
  log(`Project root: ${PROJECT_ROOT}`)

  loadConfig()
  // Ensure the project root exists before tool checks run commands inside it
  // (execSync with a nonexistent cwd fails every probe as "not found").
  // Unsupported/invalid --config already exited above, so nothing is created
  // for those paths.
  if (!existsSync(PROJECT_ROOT)) mkdirSync(PROJECT_ROOT, { recursive: true })
  // App id/name after --config resolution (CLI flags > game.json > defaults)
  log(`App ID: ${APP_ID}`)
  log(`App name: ${APP_NAME}`)

  checkTools()
  if (Boolean(gameDecision && gameDecision.path === 'godot-android')) {
    checkGodot()
    if (failures > 0) {
      log('\nFix the missing Godot executable, then re-run init.mjs.')
      process.exit(1)
    }
  }
  scaffold()
  replacePlaceholders()
  installDeps()
  addAndroid()
  applyOrientation()
  build()
  installOnDevice()

  log('\n=== Init complete ===')
  if (failures > 0) {
    log(`Completed with ${failures} error(s).`)
    process.exit(1)
  }
  if (warnings > 0) {
    log(`Completed with ${warnings} warning(s).`)
  } else {
    log('All steps passed.')
  }
}

function isMainModule() {
  if (!process.argv[1]) return false
  const selfPath = fileURLToPath(import.meta.url)
  const entryPath = resolve(process.argv[1])
  try {
    return realpathSync(entryPath) === realpathSync(selfPath)
  } catch {
    return entryPath === selfPath
  }
}

if (isMainModule()) {
  main().catch((e) => {
    console.error('FATAL:', e.message)
    process.exit(1)
  })
}
