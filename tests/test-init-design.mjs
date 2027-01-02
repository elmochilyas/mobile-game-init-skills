// Tests the question-driven initializer's pure logic:
//   skills/mobile-game-init/rules.mjs          (decidePath)
//   skills/mobile-game-init/validate-config.mjs (validateGameConfig)
//   skills/mobile-game-init/game-doc.mjs        (renderGameDoc/writeGameDoc)
//
// 13 game ideas expressed as answers: runner = supported, other 2D genres =
// experimental (blank starter), everything else = unsupported advice-only.
// Also verifies every JSON example in the init SKILL.md and the fixtures
// passes the validator.
//
// Run: node tests/test-init-design.mjs

import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { decidePath } from '../skills/mobile-game-init/rules.mjs'
import { validateGameConfig } from '../skills/mobile-game-init/validate-config.mjs'
import { renderGameDoc, renderGodotGameDoc, writeGameDoc, getDefaultCoreLoop } from '../skills/mobile-game-init/game-doc.mjs'

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

function makeConfig(answers, extra = {}) {
  return {
    version: 1,
    idea: 'A test game idea',
    appName: 'Test Game',
    appId: 'com.example.testgame',
    ...extra,
    answers,
  }
}

const BASE = { genre: 'runner', dimension: '2d', players: 'single', platform: ['android'], enginePreference: 'phaser', orientation: 'portrait' }

// --- decidePath: 13 game ideas as answers ---
const cases = [
  // Supported: only the runner genre, full template.
  { name: 'neon endless runner', answers: { ...BASE }, support: 'supported', path: 'phaser-capacitor', reasonIncludes: 'runner' },
  { name: 'runner with legacy string platform', answers: { ...BASE, platform: 'android' }, support: 'supported', path: 'phaser-capacitor', reasonIncludes: 'runner' },
  // Experimental: other 2D genres generate the blank starter.
  { name: '2D platformer', answers: { ...BASE, genre: 'platformer', orientation: 'landscape' }, support: 'experimental', path: 'phaser-capacitor-blank', reasonIncludes: 'experimental' },
  { name: 'match-3 puzzle (android+ios multi-select)', answers: { ...BASE, genre: 'puzzle', platform: ['android', 'ios'], enginePreference: 'no-preference' }, support: 'experimental', path: 'phaser-capacitor-blank', reasonIncludes: 'experimental', adviceIncludes: 'iOS' },
  { name: 'top-down shooter, local players', answers: { ...BASE, genre: 'shooter', players: 'local' }, support: 'experimental', path: 'phaser-capacitor-blank', reasonIncludes: 'experimental' },
  { name: 'tower defense (engine omitted)', answers: { genre: 'tower-defense', dimension: '2d', players: 'single', platform: ['android'] }, support: 'experimental', path: 'phaser-capacitor-blank', reasonIncludes: 'experimental' },
  { name: 'free-text pet care (genre other)', answers: { ...BASE, genre: 'other' }, support: 'experimental', path: 'phaser-capacitor-blank', reasonIncludes: 'experimental' },
  // Godot: any 2D single-device Android game builds the Godot starter (experimental until the CI
  // godot-starter job builds it and it is verified on a phone through init.mjs).
  { name: 'godot runner', answers: { ...BASE, enginePreference: 'godot' }, support: 'experimental', path: 'godot-android', reasonIncludes: 'Godot starter' },
  { name: 'godot puzzle android+ios', answers: { ...BASE, genre: 'puzzle', enginePreference: 'godot', platform: ['android', 'ios'] }, support: 'experimental', path: 'godot-android', reasonIncludes: 'Godot starter' },
  { name: 'godot 3d unsupported', answers: { ...BASE, genre: 'racing', dimension: '3d', enginePreference: 'godot' }, support: 'unsupported', path: 'advice-only', reasonIncludes: '3D' },
  { name: 'godot online unsupported', answers: { ...BASE, genre: 'platformer', players: 'online', enginePreference: 'godot' }, support: 'unsupported', path: 'advice-only', reasonIncludes: 'Online multiplayer' },
  { name: 'godot no-android unsupported', answers: { ...BASE, genre: 'platformer', platform: ['ios'], enginePreference: 'godot' }, support: 'unsupported', path: 'advice-only', reasonIncludes: 'Android is not selected' },
  // Unsupported: advice only, nothing generated.
  { name: '3D dragon racer in Unity', answers: { ...BASE, genre: 'racing', dimension: '3d', enginePreference: 'unity' }, support: 'unsupported', path: 'advice-only', reasonIncludes: '3D' },
  { name: 'online multiplayer soccer with servers', answers: { ...BASE, genre: 'platformer', players: 'online' }, support: 'unsupported', path: 'advice-only', reasonIncludes: 'Online multiplayer' },
  { name: 'desktop-first Godot sim', answers: { ...BASE, genre: 'rpg', platform: ['desktop'], enginePreference: 'godot' }, support: 'unsupported', path: 'advice-only', reasonIncludes: 'Android is not selected' },
  { name: 'iOS-only 2D platformer', answers: { ...BASE, genre: 'platformer', platform: ['ios'] }, support: 'unsupported', path: 'advice-only', reasonIncludes: 'Android is not selected', adviceIncludes: 'iOS' },
  { name: 'web-only online card game (players precedence)', answers: { ...BASE, genre: 'card', players: 'online', platform: ['web'] }, support: 'unsupported', path: 'advice-only', reasonIncludes: 'Online multiplayer' },
  { name: 'native console action game', answers: { ...BASE, genre: 'platformer', platform: ['console'], enginePreference: 'native' }, support: 'unsupported', path: 'advice-only', reasonIncludes: 'Android is not selected' },
]

for (const c of cases) {
  const before = structuredClone(c.answers)
  const decision = decidePath(c.answers)
  assert.equal(decision.support, c.support, `${c.name}: support`)
  assert.equal(decision.path, c.path, `${c.name}: path`)
  assert.ok(decision.reason.includes(c.reasonIncludes), `${c.name}: reason "${decision.reason}" should include "${c.reasonIncludes}"`)
  assert.ok(Array.isArray(decision.advice) && decision.advice.length > 0, `${c.name}: advice`)
  if (c.adviceIncludes) assert.ok(decision.advice.join('\n').includes(c.adviceIncludes), `${c.name}: advice should mention ${c.adviceIncludes}`)
  assert.deepEqual(c.answers, before, `${c.name}: decidePath must not mutate its input`)
  assert.deepEqual(decidePath(c.answers), decision, `${c.name}: decidePath must be deterministic`)
  console.log(`[PASS] ${c.name} -> ${decision.path} (${decision.support})`)
}

// Missing decisive answer fails safe to advice-only.
{
  const decision = decidePath({ genre: 'runner', players: 'single', platform: ['android'] })
  assert.equal(decision.support, 'unsupported')
  assert.ok(decision.reason.includes('missing or invalid answer: dimension'))
  console.log('[PASS] missing dimension -> advice-only')
}

// --- Validation: fixtures and every SKILL.md JSON example must pass ---
for (const fixture of ['tests/fixtures/runner-game.json', 'tests/fixtures/blank-game.json']) {
  const raw = JSON.parse(readFileSync(join(REPO_ROOT, fixture), 'utf8'))
  const { valid, errors, config } = validateGameConfig(raw)
  assert.ok(valid, `${fixture} must pass the validator: ${errors.join('; ')}`)
  assert.ok(config, `${fixture}: normalized config returned`)
  console.log(`[PASS] fixture ${fixture} validates (support: ${decidePath(config.answers).support})`)
}

{
  const skill = readFileSync(join(REPO_ROOT, 'skills/mobile-game-init/SKILL.md'), 'utf8')
  const blocks = [...skill.matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1])
  assert.ok(blocks.length >= 2, `SKILL.md should contain at least 2 game.json examples, found ${blocks.length}`)
  for (const [idx, block] of blocks.entries()) {
    const { valid, errors } = validateGameConfig(JSON.parse(block))
    assert.ok(valid, `SKILL.md JSON example #${idx + 1} must pass the validator: ${errors.join('; ')}`)
  }
  console.log(`[PASS] all ${blocks.length} SKILL.md JSON examples pass the validator`)
}

// --- Validation: normalization defaults and invalid configs ---
{
  const raw = makeConfig({ genre: 'Puzzle', dimension: '2D', players: 'Single', platform: 'android, ios' })
  delete raw.answers.orientation
  const { valid, errors, config } = validateGameConfig(raw)
  assert.ok(valid, `normalization case: ${errors.join('; ')}`)
  assert.equal(config.answers.genre, 'puzzle')
  assert.deepEqual(config.answers.platform, ['android', 'ios'])
  assert.equal(config.answers.enginePreference, 'no-preference', 'missing engine defaults to no-preference')
  assert.equal(config.answers.orientation, 'portrait', 'missing orientation defaults to portrait')
  console.log('[PASS] normalization: lowercase enums, platform list, stated defaults')
}

const invalidCases = [
  ['missing idea', { answers: { ...BASE } }],
  ['unknown genre', makeConfig({ ...BASE, genre: 'battle-royale' })],
  ['bad appId (no dot)', makeConfig({ ...BASE }, { appId: 'mygame' })],
  ['bad appId (uppercase)', makeConfig({ ...BASE }, { appId: 'Com.Example.Game' })],
  ['unknown top-level key', { ...makeConfig({ ...BASE }), surprise: true }],
  ['unknown answer key', makeConfig({ ...BASE, lives: 3 })],
  ['empty platform list', makeConfig({ ...BASE, platform: [] })],
  ['invalid platform token', makeConfig({ ...BASE, platform: ['toaster'] })],
  ['bad orientation', makeConfig({ ...BASE, orientation: 'diagonal' })],
  ['numeric coreLoop', makeConfig({ ...BASE, coreLoop: 42 })],
  ['version 2', makeConfig({ ...BASE }, { version: 2 })],
]
for (const [name, raw] of invalidCases) {
  const { valid, errors, config } = validateGameConfig(raw)
  assert.equal(valid, false, `${name}: must be invalid`)
  assert.ok(errors.length > 0, `${name}: errors reported`)
  assert.equal(config, null, `${name}: no normalized config on failure`)
  console.log(`[PASS] invalid config rejected: ${name}`)
}

// --- GAME.md rendering ---
{
  const runnerConfig = validateGameConfig(JSON.parse(readFileSync(join(REPO_ROOT, 'tests/fixtures/runner-game.json'), 'utf8'))).config
  const doc = renderGameDoc(runnerConfig, decidePath(runnerConfig.answers))
  assert.ok(doc.includes('support: **supported**') || doc.includes('Support: **supported**'))
  assert.ok(doc.includes(runnerConfig.answers.coreLoop), 'GAME.md contains the stated core loop')
  assert.ok(doc.includes('orientation**: portrait') || doc.includes('Orientation: portrait'))
  assert.equal(renderGameDoc(runnerConfig, decidePath(runnerConfig.answers)), doc, 'renderGameDoc is deterministic')
  console.log('[PASS] GAME.md (supported runner) contains core loop and is deterministic')

  const blankConfig = validateGameConfig(JSON.parse(readFileSync(join(REPO_ROOT, 'tests/fixtures/blank-game.json'), 'utf8'))).config
  const blankDecision = decidePath(blankConfig.answers)
  const blankDoc = renderGameDoc(blankConfig, blankDecision)
  assert.ok(blankDecision.support === 'experimental')
  assert.ok(blankDoc.includes('Experimental blank starter'))
  assert.ok(blankDoc.includes('no runner gameplay'))
  assert.ok(blankDoc.includes(blankConfig.answers.coreLoop))
  assert.ok(blankDoc.includes('iOS'), 'multi-platform advice (iOS) appears in GAME.md')
  console.log('[PASS] GAME.md (experimental blank) clearly says blank starter, no runner gameplay')

  const godotConfig = validateGameConfig(makeConfig({ ...BASE, genre: 'puzzle', enginePreference: 'godot' })).config
  const godotDecision = decidePath(godotConfig.answers)
  const godotDoc = renderGodotGameDoc(godotConfig, godotDecision)
  assert.ok(godotDecision.support === 'experimental')
  assert.ok(godotDoc.includes('Path: `godot-android`'))
  assert.ok(godotDoc.includes('Support: **experimental**'))
  assert.ok(godotDoc.includes('godot --headless --path <project> --export-debug Android build/game-debug.apk'))
  assert.ok(godotDoc.includes('no MCP required'))
  assert.ok(godotDoc.includes(getDefaultCoreLoop('puzzle')), 'genre default core loop used when omitted')
  console.log('[PASS] GAME.md (godot starter) says experimental, Godot command-line build, no MCP')

  const noLoop = validateGameConfig(makeConfig({ ...BASE, genre: 'platformer' })).config
  const fallbackDoc = renderGameDoc(noLoop, decidePath(noLoop.answers))
  assert.ok(fallbackDoc.includes(getDefaultCoreLoop('platformer')), 'genre default core loop used when omitted')
  console.log('[PASS] GAME.md falls back to the genre default core loop')
}

// --- Template sets: blank starter exists, shared scaffolding has not drifted ---
{
  const shared = ['package.json', 'vite.config.js', 'capacitor.config.json',
    'scripts/check-mobile-tools.js', 'scripts/run-gradlew.js', 'scripts/scaffold.js', 'www/style.css']
  for (const file of shared) {
    const runner = readFileSync(join(REPO_ROOT, 'skills/mobile-capacitor-scaffold/templates', file), 'utf8')
    const blank = readFileSync(join(REPO_ROOT, 'skills/mobile-capacitor-scaffold/templates-blank', file), 'utf8')
    assert.equal(blank, runner, `templates-blank/${file} must match templates/${file} (no scaffolding drift)`)
  }
  const blankMain = readFileSync(join(REPO_ROOT, 'skills/mobile-capacitor-scaffold/templates-blank/www/main.js'), 'utf8')
  assert.ok(blankMain.includes('class TitleScene'), 'blank starter has a title scene')
  assert.ok(blankMain.includes('Pause') && blankMain.includes('Save'), 'blank starter has pause and save')
  assert.ok(blankMain.includes('backButton'), 'blank starter handles the back button')
  assert.ok(!blankMain.includes('spawnObstacleImpl') && !blankMain.includes('spawn-logic'), 'blank starter has no runner gameplay')
  const runnerMain = readFileSync(join(REPO_ROOT, 'skills/mobile-capacitor-scaffold/templates/www/main.js'), 'utf8')
  assert.ok(runnerMain.includes("from './spawn-logic.mjs'"), 'runner template imports spawn-logic.mjs')
  console.log('[PASS] templates-blank: complete blank starter, shared scaffolding identical to templates/')
}

// --- GAME.md writing: never overwrite an edited GAME.md ---
{
  const dir = mkdtempSync(join(tmpdir(), 'game-doc-test-'))
  const generated = '# Generated content\n'
  const first = writeGameDoc(dir, generated)
  assert.equal(first.action, 'written')
  assert.equal(readFileSync(join(dir, 'GAME.md'), 'utf8'), generated)

  const again = writeGameDoc(dir, generated)
  assert.equal(again.action, 'unchanged')
  assert.ok(!existsSync(join(dir, 'GAME.new.md')), 'no GAME.new.md when content is unchanged')

  const edited = '# My edited design — do not touch\n'
  writeFileSync(join(dir, 'GAME.md'), edited, 'utf8')
  const regenerated = '# Regenerated content\n'
  const third = writeGameDoc(dir, regenerated)
  assert.equal(third.action, 'new-file')
  assert.equal(readFileSync(join(dir, 'GAME.md'), 'utf8'), edited, 'edited GAME.md preserved byte-for-byte')
  assert.equal(readFileSync(join(dir, 'GAME.new.md'), 'utf8'), regenerated)
  console.log('[PASS] writeGameDoc never overwrites an edited GAME.md (writes GAME.new.md)')
}

console.log('\nALL TESTS PASSED')
