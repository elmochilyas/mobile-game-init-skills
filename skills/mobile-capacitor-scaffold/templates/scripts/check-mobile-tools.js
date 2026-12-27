#!/usr/bin/env node
// Cross-platform mobile game dev toolchain checker.
// Works on Windows, macOS and Linux. Run:  node scripts/check-mobile-tools.js
// Exits 0 when everything is present, 1 when something is missing.

const { execSync } = require('child_process')

let missing = 0

function ok(msg) {
  console.log('[OK]      ' + msg)
}
function missingTool(msg) {
  console.log('[MISSING] ' + msg)
  missing++
}
function warn(msg) {
  console.log('[WARN]    ' + msg)
  missing++
}

// Merge stderr into stdout (java -version writes to stderr). shell: true so
// `2>&1` is interpreted on Windows (cmd) and macOS/Linux (sh).
function run(cmd) {
  try {
    return execSync(`${cmd} 2>&1`, { shell: true, stdio: 'pipe', encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 })
  } catch (e) {
    return null
  }
}

function checkCmd(name, cmd, versionArg, versionPattern, hint) {
  const out = run(`${cmd} ${versionArg}`)
  if (out === null) {
    missingTool(`${name} - install: ${hint}`)
    return
  }
  const combined = String(out)
  if (versionPattern.test(combined)) {
    const line = combined.split(/\r?\n/).filter(Boolean)[0]
    ok(`${name} : ${line.trim()}`)
  } else {
    warn(`${name} : found but version didn't match ${versionPattern}\n         output: ${combined.split(/\r?\n/).filter(Boolean).slice(0, 3).join(' | ')}`)
  }
}

// --- Command + version checks ---
console.log('== Mobile game dev toolchain ==\n')

checkCmd('Node.js 24+', 'node', '--version', /v?24\.\d+\.\d+/, 'https://nodejs.org (LTS v24+)')
checkCmd('npm', 'npm', '--version', /\d+\.\d+\.\d+/, 'https://nodejs.org (LTS v24+)')
checkCmd('Git', 'git', '--version', /\d+\.\d+\.\d+/, 'https://git-scm.com')
checkCmd('JDK 21', 'java', '-version', /21\.\d+\.\d+/, 'Install Temurin JDK 21, set JAVA_HOME')
checkCmd('adb', 'adb', 'version', /Android Debug Bridge version 1\.\d+\.\d+/, 'Install Android SDK platform-tools, set ANDROID_HOME')
checkCmd('sdkmanager', 'sdkmanager', '--version', /\d+\.\d+/, 'Install Android SDK command-line tools, set ANDROID_HOME')

// --- SDK package checks ---
console.log('\n-- SDK packages --')
const sdkmanagerOut = run('sdkmanager --list_installed') || ''
for (const pkg of ['platform-tools', 'platforms;android-37', 'build-tools;37.0.0']) {
  if (sdkmanagerOut.includes(pkg)) {
    ok(`SDK ${pkg} installed`)
  } else {
    missingTool(`SDK ${pkg} not installed - run: sdkmanager "${pkg}"`)
  }
}

// --- Env vars ---
console.log('\n-- Environment --')
if (process.env.JAVA_HOME) {
  ok(`JAVA_HOME set: ${process.env.JAVA_HOME}`)
} else {
  missingTool('JAVA_HOME env var - set it to your JDK 21 folder')
}
if (process.env.ANDROID_HOME) {
  ok(`ANDROID_HOME set: ${process.env.ANDROID_HOME}`)
} else {
  missingTool('ANDROID_HOME env var - set it to your Android SDK folder')
}

console.log('\nQuick fixes:')
console.log('  * JDK 21: https://adoptium.net (set JAVA_HOME after install)')
console.log('  * Android SDK 37: https://developer.android.com/studio#command-tools (set ANDROID_HOME)')
console.log('  * Test: plug in an Android phone with USB debugging, then run: adb devices')
console.log('  * iOS builds need a Mac with Xcode')

console.log(`\nSummary: ${missing === 0 ? 'all OK' : missing + ' missing'}`)
process.exit(missing === 0 ? 0 : 1)
