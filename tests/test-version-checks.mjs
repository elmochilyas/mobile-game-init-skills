// Tests numeric Node.js >= 24 and JDK 21 (21.0.x and plain "21") version checks
// across init.mjs, both check-mobile-tools.js templates, check-mobile-tools.sh,
// check-mobile-tools.ps1, and package.json engines fields.
//
// Run: node tests/test-version-checks.mjs

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, chmodSync, existsSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, dirname, delimiter } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import * as initMod from '../skills/mobile-game-init/init.mjs'

const require = createRequire(import.meta.url)
const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const INIT_PATH = join(REPO_ROOT, 'skills/mobile-game-init/init.mjs')
const TEMPLATE_CHECK_JS = join(REPO_ROOT, 'skills/mobile-capacitor-scaffold/templates/scripts/check-mobile-tools.js')
const BLANK_CHECK_JS = join(REPO_ROOT, 'skills/mobile-capacitor-scaffold/templates-blank/scripts/check-mobile-tools.js')
const CHECK_SH = join(REPO_ROOT, 'skills/mobile-env-setup/check-mobile-tools.sh')
const CHECK_PS1 = join(REPO_ROOT, 'skills/mobile-env-setup/check-mobile-tools.ps1')

const templateCheckMod = require(TEMPLATE_CHECK_JS)
const blankCheckMod = require(BLANK_CHECK_JS)

// 1. Both template check-mobile-tools.js files must stay identical.
assert.equal(
  readFileSync(TEMPLATE_CHECK_JS, 'utf8'),
  readFileSync(BLANK_CHECK_JS, 'utf8'),
  'templates/ and templates-blank/ check-mobile-tools.js must be identical'
)
console.log('[PASS] templates/ and templates-blank/ check-mobile-tools.js are identical')

// 2. All package.json files must declare engines.node = ">=24".
for (const rel of [
  'package.json',
  'skills/mobile-capacitor-scaffold/templates/package.json',
  'skills/mobile-capacitor-scaffold/templates-blank/package.json',
]) {
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, rel), 'utf8'))
  assert.equal(pkg.engines?.node, '>=24', `${rel} must specify engines.node ">=24"`)
}
console.log('[PASS] all 3 package.json files declare "engines": { "node": ">=24" }')

// 3. Unit tests for Node and JDK version parsers across all 3 JS modules.
const nodeCases = [
  { input: 'v22.14.0', ok: false, expectSubstr: 'v22.14.0' },
  { input: 'v23.9.0', ok: false, expectSubstr: 'v23.9.0' },
  { input: 'v9.11.2', ok: false, expectSubstr: 'v9.11.2' },
  { input: 'v24.0.0', ok: true },
  { input: 'v24.20.0', ok: true },
  { input: 'v25.0.0', ok: true },
  { input: 'v26.0.0', ok: true },
  { input: 'v26.1.0', ok: true },
  { input: '26.0.0', ok: true },
  { input: 'v100.0.0', ok: true },
  { input: 'not-a-version', ok: false, expectSubstr: '24 or higher is required' },
]

const jdkCases = [
  { input: 'openjdk version "21.0.6" 2025-01-21 LTS\nOpenJDK Runtime Environment', ok: true },
  { input: 'openjdk version "21.0.13.1" 2026-11-17 LTS\nOpenJDK Runtime Environment', ok: true },
  { input: 'openjdk version "21" 2023-09-19 LTS\nOpenJDK Runtime Environment', ok: true },
  { input: 'java version "21" 2023-09-19 LTS\nJava(TM) SE Runtime Environment', ok: true },
  { input: 'openjdk version "21-ea" 2023-07-01', ok: true },
  { input: '21', ok: true },
  { input: '21.0.5', ok: true },
  { input: 'openjdk version "17.0.14" 2025-01-21 LTS', ok: false },
  { input: 'openjdk version "17.0.21" 2026-01-20 LTS', ok: false },
  { input: 'openjdk version "22.0.1" 2024-04-16', ok: false },
  { input: 'openjdk version "210.0.1"', ok: false },
]

for (const [label, mod] of [
  ['init.mjs', initMod],
  ['templates/check-mobile-tools.js', templateCheckMod],
  ['templates-blank/check-mobile-tools.js', blankCheckMod],
]) {
  assert.equal(mod.MIN_NODE_MAJOR, 24, `${label}: MIN_NODE_MAJOR === 24`)
  for (const tc of nodeCases) {
    const res = mod.checkNodeVersion(tc.input)
    assert.equal(res.ok, tc.ok, `${label} node(${JSON.stringify(tc.input)}): expected ok=${tc.ok}, got ${JSON.stringify(res)}`)
    if (!tc.ok) {
      assert.ok(res.message.includes('24 or higher is required'), `${label} node(${tc.input}): message missing requirement: ${res.message}`)
      assert.ok(res.message.includes(tc.expectSubstr), `${label} node(${tc.input}): message missing "${tc.expectSubstr}": ${res.message}`)
    }
  }
  for (const tc of jdkCases) {
    const res = mod.checkJdkVersion(tc.input)
    assert.equal(res.ok, tc.ok, `${label} jdk(${JSON.stringify(tc.input)}): expected ok=${tc.ok}, got ${JSON.stringify(res)}`)
  }
  console.log(`[PASS] unit tests for ${label}`)
}

// Helper: build env with normalized PATH key (handles Windows Path vs PATH casing).
function envWithBin(binDir, extra = {}) {
  const env = {}
  let existingPath = ''
  for (const [k, v] of Object.entries(process.env)) {
    if (k.toLowerCase() === 'path') {
      existingPath = v || ''
      continue
    }
    env[k] = v
  }
  const pathKey = process.platform === 'win32' ? 'Path' : 'PATH'
  env[pathKey] = existingPath ? `${binDir}${delimiter}${existingPath}` : binDir
  Object.assign(env, extra)
  return env
}

function makeTempShims({ nodeVer, javaFirstLine, style }) {
  const dir = mkdtempSync(join(tmpdir(), 'vercheck-shims-'))
  if (style === 'windows') {
    writeFileSync(join(dir, 'node.cmd'), `@echo off\r\necho ${nodeVer}\r\n`, 'utf8')
    writeFileSync(join(dir, 'npm.cmd'), '@echo off\r\necho 11.0.0\r\n', 'utf8')
    writeFileSync(join(dir, 'git.cmd'), '@echo off\r\necho git version 2.47.0\r\n', 'utf8')
    // Escape quotes for echo in cmd.exe? cmd echoes literal quotes fine without escaping.
    writeFileSync(join(dir, 'java.cmd'), `@echo off\r\necho ${javaFirstLine} 1>&2\r\n`, 'utf8')
    writeFileSync(join(dir, 'adb.cmd'), '@echo off\r\necho Android Debug Bridge version 1.0.41\r\n', 'utf8')
    writeFileSync(
      join(dir, 'sdkmanager.cmd'),
      '@echo off\r\nif "%1"=="--list_installed" (\r\n  echo platform-tools\r\n  echo platforms;android-37\r\n  echo build-tools;37.0.0\r\n) else (\r\n  echo 12.0\r\n)\r\n',
      'utf8'
    )
  } else {
    const mk = (name, body) => {
      const p = join(dir, name)
      writeFileSync(p, `#!/bin/sh\n${body}\n`, 'utf8')
      chmodSync(p, 0o755)
    }
    mk('node', `printf '%s\\n' '${nodeVer}'`)
    mk('npm', `printf '%s\\n' '11.0.0'`)
    mk('git', `printf '%s\\n' 'git version 2.47.0'`)
    mk('java', `printf '%s\\n' '${javaFirstLine}' >&2`)
    mk('adb', `printf '%s\\n' 'Android Debug Bridge version 1.0.41'`)
    mk('sdkmanager', `if [ "$1" = "--list_installed" ]; then printf 'platform-tools\\nplatforms;android-37\\nbuild-tools;37.0.0\\n'; else printf '12.0\\n'; fi`)
  }
  return dir
}

const cliMatrix = [
  { label: 'Node 22 + JDK 21.0.6', nodeVer: 'v22.14.0', javaFirstLine: 'openjdk version "21.0.6" 2025-01-21 LTS', ok: false, expect: ['v22.14.0', '24 or higher is required'] },
  { label: 'Node 24 + JDK 21.0.6', nodeVer: 'v24.0.0', javaFirstLine: 'openjdk version "21.0.6" 2025-01-21 LTS', ok: true },
  { label: 'Node 26 + JDK 21.0.6', nodeVer: 'v26.0.0', javaFirstLine: 'openjdk version "21.0.6" 2025-01-21 LTS', ok: true },
  { label: 'Node 24 + JDK plain "21"', nodeVer: 'v24.0.0', javaFirstLine: 'openjdk version "21" 2023-09-19 LTS', ok: true },
  { label: 'Node 26 + JDK bare 21', nodeVer: 'v26.0.0', javaFirstLine: '21', ok: true },
  { label: 'Node 24 + JDK 17.0.21', nodeVer: 'v24.0.0', javaFirstLine: 'openjdk version "17.0.21" 2026-01-20 LTS', ok: false, expect: ['17.0.21', 'JDK 21 is required'] },
]

const shimStyle = process.platform === 'win32' ? 'windows' : 'posix'

// 4. End-to-end CLI tests for both check-mobile-tools.js scripts.
for (const [label, scriptPath] of [
  ['templates/check-mobile-tools.js', TEMPLATE_CHECK_JS],
  ['templates-blank/check-mobile-tools.js', BLANK_CHECK_JS],
]) {
  for (const tc of cliMatrix) {
    const binDir = makeTempShims({ nodeVer: tc.nodeVer, javaFirstLine: tc.javaFirstLine, style: shimStyle })
    try {
      const res = spawnSync(process.execPath, [scriptPath], {
        encoding: 'utf8',
        env: envWithBin(binDir, { JAVA_HOME: '/fake/jdk21', ANDROID_HOME: '/fake/sdk' }),
      })
      const out = `${res.stdout ?? ''}\n${res.stderr ?? ''}`
      assert.equal(res.status, tc.ok ? 0 : 1, `${label} [${tc.label}]: exit ${res.status}\n${out}`)
      for (const s of tc.expect ?? []) {
        assert.ok(out.includes(s), `${label} [${tc.label}]: expected output to include "${s}"\n${out}`)
      }
    } finally {
      rmSync(binDir, { recursive: true, force: true })
    }
  }
  console.log(`[PASS] CLI matrix for ${label}`)
}

// 5. End-to-end CLI tests for init.mjs (unset ANDROID_HOME so it stops right after checkTools).
for (const tc of cliMatrix) {
  const binDir = makeTempShims({ nodeVer: tc.nodeVer, javaFirstLine: tc.javaFirstLine, style: shimStyle })
  const projectDir = mkdtempSync(join(tmpdir(), 'vercheck-init-'))
  try {
    const env = envWithBin(binDir, { JAVA_HOME: '/fake/jdk21' })
    delete env.ANDROID_HOME
    const res = spawnSync(process.execPath, [INIT_PATH, '--project', projectDir], {
      encoding: 'utf8',
      env,
    })
    const out = `${res.stdout ?? ''}\n${res.stderr ?? ''}`
    assert.equal(res.status, 1, `init.mjs [${tc.label}]: expected exit 1 (ANDROID_HOME unset)\n${out}`)
    if (tc.nodeVer === 'v22.14.0') {
      assert.ok(out.includes('[ERR] Node.js 24+:'), `init.mjs [${tc.label}]: expected Node ERR\n${out}`)
      assert.ok(out.includes('v22.14.0') && out.includes('24 or higher is required'), `init.mjs [${tc.label}]: missing details\n${out}`)
    } else {
      assert.ok(out.includes(`[OK]  Node.js 24+: ${tc.nodeVer}`), `init.mjs [${tc.label}]: expected Node OK\n${out}`)
    }
    if (tc.javaFirstLine.includes('17.0.21')) {
      assert.ok(out.includes('[ERR] JDK 21:') && out.includes('17.0.21'), `init.mjs [${tc.label}]: expected JDK ERR\n${out}`)
    } else {
      assert.ok(out.includes('[OK]  JDK 21:'), `init.mjs [${tc.label}]: expected JDK OK\n${out}`)
    }
  } finally {
    rmSync(binDir, { recursive: true, force: true })
    rmSync(projectDir, { recursive: true, force: true })
  }
}
console.log('[PASS] CLI matrix for init.mjs')

// 6. End-to-end CLI tests for check-mobile-tools.ps1 (PowerShell on Windows, or pwsh if installed).
const psExe = process.platform === 'win32'
  ? 'powershell.exe'
  : (spawnSync('pwsh', ['-Command', 'echo ok'], { encoding: 'utf8' }).status === 0 ? 'pwsh' : null)

if (process.platform === 'win32' && !psExe) {
  throw new Error('powershell.exe not found on Windows')
}
if (psExe) {
  for (const tc of cliMatrix) {
    const binDir = makeTempShims({ nodeVer: tc.nodeVer, javaFirstLine: tc.javaFirstLine, style: shimStyle })
    try {
      const res = spawnSync(psExe, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', CHECK_PS1], {
        encoding: 'utf8',
        env: envWithBin(binDir, { JAVA_HOME: '/fake/jdk21', ANDROID_HOME: '/fake/sdk' }),
      })
      const out = `${res.stdout ?? ''}\n${res.stderr ?? ''}`
      assert.equal(res.status, tc.ok ? 0 : 1, `check-mobile-tools.ps1 [${tc.label}]: exit ${res.status}\n${out}`)
      for (const s of tc.expect ?? []) {
        assert.ok(out.includes(s), `check-mobile-tools.ps1 [${tc.label}]: expected output to include "${s}"\n${out}`)
      }
    } finally {
      rmSync(binDir, { recursive: true, force: true })
    }
  }
  console.log('[PASS] CLI matrix for check-mobile-tools.ps1')
} else {
  console.log('[SKIP] check-mobile-tools.ps1 (pwsh not installed on non-Windows)')
}

// 7. End-to-end CLI tests for check-mobile-tools.sh.
function findWorkingBash() {
  const candidates = process.platform === 'win32'
    ? ['C:\\Program Files\\Git\\bin\\bash.exe', 'C:\\Program Files (x86)\\Git\\bin\\bash.exe', 'bash']
    : ['bash']
  for (const c of candidates) {
    if (c.includes('\\') && !existsSync(c)) continue
    const probe = spawnSync(c, ['-c', 'echo ok'], { encoding: 'utf8' })
    if (probe.status === 0 && (probe.stdout || '').trim() === 'ok') return c
  }
  return null
}

const bashExe = findWorkingBash()
if (process.platform !== 'win32' && !bashExe) {
  throw new Error('bash not found on POSIX platform')
}
if (bashExe) {
  const toPosixPath = (p) => {
    if (process.platform !== 'win32') return p
    const normalized = p.replace(/\\/g, '/')
    const m = normalized.match(/^([A-Za-z]):\/(.*)$/)
    return m ? `/${m[1].toLowerCase()}/${m[2]}` : normalized
  }
  for (const tc of cliMatrix) {
    const binDir = makeTempShims({ nodeVer: tc.nodeVer, javaFirstLine: tc.javaFirstLine, style: 'posix' })
    try {
      const shPath = toPosixPath(CHECK_SH)
      const posixBin = toPosixPath(binDir)
      const res = spawnSync(bashExe, ['-c', `PATH="${posixBin}:$PATH" JAVA_HOME=/fake/jdk21 ANDROID_HOME=/fake/sdk bash "${shPath}"`], {
        encoding: 'utf8',
      })
      const out = `${res.stdout ?? ''}\n${res.stderr ?? ''}`
      assert.equal(res.status, tc.ok ? 0 : 1, `check-mobile-tools.sh [${tc.label}]: exit ${res.status}\n${out}`)
      for (const s of tc.expect ?? []) {
        assert.ok(out.includes(s), `check-mobile-tools.sh [${tc.label}]: expected output to include "${s}"\n${out}`)
      }
    } finally {
      rmSync(binDir, { recursive: true, force: true })
    }
  }
  console.log('[PASS] CLI matrix for check-mobile-tools.sh')
} else {
  console.log('[SKIP] check-mobile-tools.sh (no working bash found on Windows)')
}

console.log('\nALL VERSION CHECK TESTS PASSED')
