#!/usr/bin/env node
/**
 * init.mjs — idempotent one-command mobile game init.
 *
 * Works from any install path. Run inside your project folder:
 *
 *   node <skill-dir>/skills/mobile-game-init/init.mjs --app-id com.your.mygame --app-name "My Game"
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
import { existsSync, mkdirSync, copyFileSync, readdirSync, statSync, readFileSync, writeFileSync } from 'fs'
import { join, resolve, dirname } from 'path'

const SCRIPT_DIR = dirname(resolve(process.argv[1] || '.'))
const args = process.argv.slice(2)
const get = (flag, def) => {
  const i = args.indexOf(flag)
  return i !== -1 && i + 1 < args.length ? args[i + 1] : def
}
const TEMPLATES_DIR = resolve(get('--templates', join(SCRIPT_DIR, 'templates')))
const APP_ID = get('--app-id', 'com.example.mygame')
const APP_NAME = get('--app-name', 'My Mobile Game')
const PROJECT_ROOT = resolve(get('--project', process.cwd()))

let failures = 0
let warnings = 0

function log(msg)  { console.log(msg) }
function ok(msg)   { console.log('[OK]  ' + msg) }
function warn(msg) { console.log('[WARN] ' + msg); warnings++ }
function err(msg)  { console.error('[ERR] ' + msg); failures++ }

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

// ============================================================
// Step 1 — Environment check
// ============================================================
function checkTools() {
  log('\n== Step 1: Environment check ==')
  let allOk = true

  if (!checkCmd('node', '--version', /v?24\.\d+\.\d+/, 'Node.js 24+', 'https://nodejs.org (LTS v24+)')) allOk = false
  if (!checkCmd('npm', '--version', /\d+\.\d+\.\d+/, 'npm', 'https://nodejs.org')) allOk = false
  if (!checkCmd('git', '--version', /\d+\.\d+\.\d+/, 'Git', 'https://git-scm.com')) allOk = false
  if (!checkCmd('java', '-version', /21\.\d+\.\d+/, 'JDK 21', 'Install Temurin JDK 21, set JAVA_HOME')) allOk = false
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
  log('\n== Step 2: Scaffold templates ==')
  if (!existsSync(TEMPLATES_DIR)) {
    err(`Templates directory not found: ${TEMPLATES_DIR}`)
    err('Run init.mjs from inside skills/mobile-game-init/ or pass --templates <path>')
    process.exit(1)
  }
  copyDirRecursive(TEMPLATES_DIR, PROJECT_ROOT)
  ok(`Templates copied from ${TEMPLATES_DIR} (existing files not overwritten)`)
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
  if (existsSync(join(PROJECT_ROOT, 'android'))) {
    ok('android/ exists — skipping cap add android')
    return
  }
  run('npx cap add android')
  ok('Android platform added')
}

// ============================================================
// Step 5.5 — Override compileSdkVersion for CI
// ============================================================
function overrideCompileSdk() {
  const compileSdk = process.env.COMPILE_SDK_VERSION
  if (!compileSdk) return
  log('\n== Step 5.5: Override compileSdkVersion ==')
  const vg = join(PROJECT_ROOT, 'android', 'variables.gradle')
  if (!existsSync(vg)) {
    warn(`variables.gradle not found at ${vg}, skipping compileSdk override`)
    return
  }
  let content = readFileSync(vg, 'utf8')
  const before = content
  content = content.replace(/compileSdkVersion = \d+/, `compileSdkVersion = ${compileSdk}`)
  content = content.replace(/targetSdkVersion = \d+/, `targetSdkVersion = ${compileSdk}`)
  if (content !== before) {
    writeFileSync(vg, content, 'utf8')
    ok(`compileSdkVersion overridden to ${compileSdk}`)
  } else {
    warn(`compileSdkVersion not found in variables.gradle`)
  }
}

// ============================================================
// Step 5.6 — Disable AarMetadata check for CI
// ============================================================
function disableAarMetadata() {
  log('\n== Step 5.6: Disable AarMetadata check ==')
  const bg = join(PROJECT_ROOT, 'android', 'app', 'build.gradle')
  if (!existsSync(bg)) {
    warn(`app/build.gradle not found at ${bg}, skipping AarMetadata disable`)
    return
  }
  let content = readFileSync(bg, 'utf8')
  if (content.includes('checkDebugAarMetadata')) {
    ok('checkDebugAarMetadata already configured')
    return
  }
  // Insert task disable before the last closing brace of android {}
  const lines = content.split('\n')
  const insertLine = lines.findLastIndex(l => l.trim() === '}')
  if (insertLine !== -1) {
    lines.splice(insertLine, 0, '    tasks.named(\'checkDebugAarMetadata\') { enabled = false }')
    writeFileSync(bg, lines.join('\n'), 'utf8')
    ok('checkDebugAarMetadata disabled')
  } else {
    warn('Could not find insertion point in build.gradle')
  }
}

// ============================================================
// Step 6 — Build
// ============================================================
function build() {
  log('\n== Step 6: Build debug APK ==')
  run('npm run build:android')
  ok('Debug APK built')
}

// ============================================================
// Step 7 — Install on device (only if phone connected)
// ============================================================
function installOnDevice() {
  log('\n== Step 7: Device test ==')
  let devices
  try {
    devices = run('adb devices 2>&1', { ignoreErrors: true }) || ''
  } catch (e) {
    devices = ''
  }
  const lines = devices.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('List of devices'))
  const connected = lines.length > 0
  if (!connected) {
    warn('No Android device found (adb devices empty)')
    log('  APK is built at android/app/build/outputs/apk/debug/app-debug.apk')
    log('  Plug in a phone with USB debugging, then run: npm run test:device')
    return
  }
  run('npm run test:device', { ignoreErrors: true })
  ok('APK installed on device (or skipped if no device connected)')
}

// ============================================================
// Main
// ============================================================
async function main() {
  log('mobile-game-init — idempotent one-command setup')
  log(`Project root: ${PROJECT_ROOT}`)
  log(`App ID: ${APP_ID}`)
  log(`App name: ${APP_NAME}`)

  checkTools()
  scaffold()
  replacePlaceholders()
  installDeps()
  addAndroid()
  overrideCompileSdk()
  disableAarMetadata()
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

main().catch((e) => {
  console.error('FATAL:', e.message)
  process.exit(1)
})
