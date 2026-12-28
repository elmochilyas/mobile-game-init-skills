// Tests per-game app identity derivation:
//   - two different ideas produce different appIds (never the shared
//     com.example.mygame default) via deriveAppIdentity, via validator
//     normalization of configs that omit appName/appId, via interview
//     buildGameConfig, and via init.mjs --config (unsupported path logs the
//     derivation and exits 2 before generating anything).
//
// Run: node tests/test-app-identity.mjs

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { deriveAppName, appIdFromAppName, deriveAppIdentity, validateGameConfig } from '../skills/mobile-game-init/validate-config.mjs'
import { buildGameConfig } from '../skills/mobile-game-init/interview.mjs'

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const INIT = join(REPO_ROOT, 'skills/mobile-game-init/init.mjs')

const ANSWERS = { genre: 'card', dimension: '2d', players: 'single', platform: ['android'], enginePreference: 'phaser', orientation: 'portrait' }

// --- Derivation: deterministic, per-idea ---
{
  const memory = deriveAppIdentity('Memory matching card game where you flip pairs')
  const runner = deriveAppIdentity('Tap to jump over neon obstacles and grab coins in an endless runner')
  assert.equal(memory.appName, 'Memory Matching')
  assert.equal(memory.appId, 'com.example.memorymatching')
  assert.equal(runner.appId, 'com.example.tapjump')
  assert.notEqual(memory.appId, runner.appId, 'different ideas -> different appIds')
  assert.notEqual(memory.appId, 'com.example.mygame')
  assert.notEqual(runner.appId, 'com.example.mygame')
  assert.deepEqual(deriveAppIdentity('Memory matching card game where you flip pairs'), memory, 'derivation is deterministic')
  assert.equal(appIdFromAppName('Gem Garden'), 'com.example.gemgarden')
  assert.equal(appIdFromAppName('123 Racing'), 'com.example.app123racing', 'digit-leading slugs get a letter prefix')
  console.log(`[PASS] deriveAppIdentity: "memory matching..." -> ${memory.appId}, runner idea -> ${runner.appId} (different, never com.example.mygame)`)
}

// --- Validator normalization fills identity when omitted ---
{
  const a = validateGameConfig({ version: 1, idea: 'Memory matching card game where you flip pairs', answers: { ...ANSWERS } })
  const b = validateGameConfig({ version: 1, idea: 'Tap to jump over neon obstacles and grab coins in an endless runner', answers: { ...ANSWERS, genre: 'runner' } })
  assert.ok(a.valid && b.valid, `both configs valid: ${a.errors} ${b.errors}`)
  assert.ok(a.config.appName && a.config.appId, 'normalized config always carries appName+appId')
  assert.notEqual(a.config.appId, b.config.appId, 'two ideas -> two different normalized appIds')
  assert.notEqual(a.config.appId, 'com.example.mygame')
  console.log(`[PASS] validator derives identity: ${a.config.appId} != ${b.config.appId}`)

  // appName given, appId omitted -> derived from the given name.
  const named = validateGameConfig({ version: 1, idea: 'whatever the idea is', appName: 'Gem Garden', answers: { ...ANSWERS } })
  assert.ok(named.valid)
  assert.equal(named.config.appName, 'Gem Garden')
  assert.equal(named.config.appId, 'com.example.gemgarden')

  // appId given, appName omitted -> name derived from idea, id kept verbatim.
  const identified = validateGameConfig({ version: 1, idea: 'Tap to jump over neon obstacles', appId: 'com.yourname.gems', answers: { ...ANSWERS } })
  assert.ok(identified.valid)
  assert.equal(identified.config.appId, 'com.yourname.gems')
  assert.equal(identified.config.appName, 'Tap Jump')
  console.log('[PASS] validator: appId derived from given appName; given appId kept verbatim')
}

// --- interview buildGameConfig writes derived identity; overrides win ---
{
  const a = buildGameConfig({ idea: 'Memory matching card game where you flip pairs', ...ANSWERS })
  const b = buildGameConfig({ idea: 'Tap to jump over neon obstacles and grab coins in an endless runner', ...ANSWERS, genre: 'runner' })
  assert.notEqual(a.appId, b.appId, 'two ideas via buildGameConfig -> different appIds')
  assert.equal(a.appId, 'com.example.memorymatching')
  assert.ok(validateGameConfig(a).valid && validateGameConfig(b).valid)

  const custom = buildGameConfig({ idea: 'Memory matching card game', appName: 'Gem Garden', appId: 'com.yourname.gems', ...ANSWERS })
  assert.equal(custom.appName, 'Gem Garden', 'user-changed appName wins')
  assert.equal(custom.appId, 'com.yourname.gems', 'user-changed appId wins')
  console.log('[PASS] buildGameConfig derives per-idea ids and respects user-changed appName/appId')
}

// --- init.mjs --config: derivation is logged, default never used silently ---
{
  const dir = mkdtempSync(join(tmpdir(), 'app-identity-cli-'))
  const project = join(dir, 'project')
  const configPath = join(dir, 'game.json')
  // Unsupported (3d) on purpose: loadConfig logs the derivation, then exits 2
  // before any tool check or generation — safe in any environment.
  writeFileSync(configPath, JSON.stringify({
    version: 1,
    idea: 'A 3D space racing game with laps',
    answers: { genre: 'racing', dimension: '3d', players: 'single', platform: ['android'], enginePreference: 'unity' },
  }, null, 2), 'utf8')

  const result = spawnSync(process.execPath, [INIT, '--config', configPath, '--project', project], { encoding: 'utf8' })
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`
  const expected = deriveAppIdentity('A 3D space racing game with laps')
  assert.equal(result.status, 2, `unsupported --config exits 2:\n${output}`)
  assert.ok(output.includes(`derived ${expected.appId}`), `init logs the derived appId:\n${output}`)
  assert.ok(output.includes('not the com.example.mygame default'), 'init explicitly rejects the shared default')
  assert.ok(!output.includes('App ID: com.example.mygame'), 'never silently uses com.example.mygame')
  assert.ok(!existsSync(project), 'nothing generated')
  console.log(`[PASS] init --config without appId logs derived ${expected.appId} (exit 2, nothing created)`)
}

console.log('\nALL TESTS PASSED')
