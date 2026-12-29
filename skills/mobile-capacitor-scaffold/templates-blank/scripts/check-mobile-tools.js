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

const MIN_NODE_MAJOR = 24

function checkNodeVersion(output) {
  const firstLine = String(output || '').split(/\r?\n/).map(l => l.trim()).find(Boolean) || ''
  const match = firstLine.match(/v?(\d+)\.(\d+)\.(\d+)/)
  if (!match) {
    const label = firstLine || '(empty output)'
    return {
      ok: false,
      detected: label,
      firstLine,
      message: `could not parse Node.js version from "${label}" — Node.js ${MIN_NODE_MAJOR} or higher is required`,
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

function checkJdkVersion(output) {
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

function main() {
  // --- Command + version checks ---
  console.log('== Mobile game dev toolchain ==\n')

  const nodeOut = run('node --version')
  if (nodeOut === null) {
    missingTool('Node.js 24+ - install: https://nodejs.org (LTS v24+)')
  } else {
    const res = checkNodeVersion(nodeOut)
    if (res.ok) ok(`Node.js 24+ : ${res.firstLine}`)
    else warn(`Node.js 24+ : ${res.message} - install: https://nodejs.org (LTS v24+)`)
  }
  checkCmd('npm', 'npm', '--version', /\d+\.\d+\.\d+/, 'https://nodejs.org (LTS v24+)')
  checkCmd('Git', 'git', '--version', /\d+\.\d+\.\d+/, 'https://git-scm.com')
  const javaOut = run('java -version')
  if (javaOut === null) {
    missingTool('JDK 21 - install: Install Temurin JDK 21, set JAVA_HOME')
  } else {
    const res = checkJdkVersion(javaOut)
    if (res.ok) ok(`JDK 21 : ${res.firstLine}`)
    else warn(`JDK 21 : ${res.message} - install: Install Temurin JDK 21, set JAVA_HOME`)
  }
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
}

if (require.main === module) {
  main()
}

module.exports = { MIN_NODE_MAJOR, checkNodeVersion, checkJdkVersion }
