// Tests the adaptive interview + init.mjs --config CLI gate:
//   skills/mobile-game-init/interview.mjs (runInterview/nextQuestion/normalizeAnswer)
//   init.mjs --config with an unsupported config exits 2 and creates nothing;
//   an invalid config exits 1 and creates nothing.
//
// Run: node tests/test-init-interview.mjs

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { runInterview, nextQuestion, normalizeAnswer, buildGameConfig, MAX_QUESTIONS } from '../skills/mobile-game-init/interview.mjs'
import { decidePath } from '../skills/mobile-game-init/rules.mjs'
import { validateGameConfig } from '../skills/mobile-game-init/validate-config.mjs'

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const INIT = join(REPO_ROOT, 'skills/mobile-game-init/init.mjs')

function scriptedAsk(script) {
  const queue = [...script]
  const askedIds = []
  const ask = async (question) => {
    askedIds.push(question.id)
    assert.ok(queue.length > 0, `interview asked unexpected extra question "${question.id}"`)
    return queue.shift()
  }
  return { ask, askedIds, remaining: () => queue.length }
}

// --- Supported runner: full 8 questions, "not sure" defaults, multi-select platform ---
{
  const { ask, askedIds, remaining } = scriptedAsk([
    'A neon runner where you tap to jump', // idea
    'not sure',                             // genre -> runner (stated default)
    'not sure',                             // dimension -> 2d
    'single',                               // players
    'android, ios',                         // platform (multi-select)
    'not sure',                             // engine -> phaser (recommended default in questions.json)
    'Tap to jump, grab coins, crash ends the run', // coreLoop
    'landscape',                            // orientation
  ])
  const answers = await runInterview(ask)
  assert.equal(remaining(), 0, 'all scripted answers consumed')
  assert.deepEqual(askedIds, ['idea', 'genre', 'dimension', 'players', 'platform', 'enginePreference', 'coreLoop', 'orientation'])
  assert.ok(askedIds.length <= MAX_QUESTIONS, 'within the 8-question cap')
  assert.equal(answers.genre, 'runner', 'genre "not sure" defaults to runner')
  assert.equal(answers.dimension, '2d', 'dimension "not sure" defaults to 2d')
  assert.deepEqual(answers.platform, ['android', 'ios'])
  assert.equal(answers.enginePreference, 'phaser', 'engine "not sure" defaults to the recommended phaser option')
  const { valid, errors, config } = validateGameConfig(buildGameConfig(answers))
  assert.ok(valid, `interview config must validate: ${errors.join('; ')}`)
  const decision = decidePath(config.answers)
  assert.equal(decision.support, 'supported')
  assert.ok(decision.advice.join('\n').includes('iOS'), 'extra platform (iOS) is advice-only while Android generates')
  console.log('[PASS] supported runner interview: 8 questions, not-sure defaults, multi-select platform')
}

// --- Unsupported 3D: coreLoop and orientation questions are skipped (6 asked) ---
{
  const { ask, askedIds, remaining } = scriptedAsk([
    'A 3D dragon racing game', // idea
    'racing',                  // genre
    '3d',                      // dimension -> unsupported routing
    'single',                  // players
    'android',                 // platform
    'unity',                   // engine
  ])
  const answers = await runInterview(ask)
  assert.equal(remaining(), 0)
  assert.deepEqual(askedIds, ['idea', 'genre', 'dimension', 'players', 'platform', 'enginePreference'])
  assert.equal(nextQuestion(answers), null, 'interview ends after routing when unsupported')
  const { valid, errors, config } = validateGameConfig(buildGameConfig(answers))
  assert.ok(valid, `unsupported interview config must still validate: ${errors.join('; ')}`)
  assert.equal(config.answers.orientation, 'portrait', 'orientation defaults to portrait in normalized config')
  assert.equal(decidePath(config.answers).support, 'unsupported')
  console.log('[PASS] unsupported 3D interview: stops at 6 questions (loop/orientation skipped)')
}

// --- Invalid input re-asks the same question, then completes ---
{
  const { ask, askedIds } = scriptedAsk([
    '',                          // idea: empty -> re-ask
    'Gem swapping puzzle',       // idea
    'banana',                    // genre: invalid -> re-ask
    'puzzle',                    // genre
    '5d',                        // dimension: invalid -> re-ask
    '2d',                        // dimension
    'not sure',                  // players -> single
    'not sure',                  // platform -> [android]
    'phaser',                    // engine
    'not sure',                  // coreLoop -> puzzle default
    'not sure',                  // orientation -> portrait
  ])
  const answers = await runInterview(ask)
  assert.equal(askedIds.filter((id) => id === 'idea').length, 2, 'idea re-asked after empty input')
  assert.equal(askedIds.filter((id) => id === 'genre').length, 2, 'genre re-asked after invalid input')
  assert.equal(askedIds.filter((id) => id === 'dimension').length, 2, 'dimension re-asked after invalid input')
  assert.equal(new Set(askedIds).size, 8, 'still only 8 distinct questions despite retries')
  assert.deepEqual(answers.platform, ['android'], 'platform "not sure" defaults to android')
  assert.ok(answers.coreLoop.includes('Swap'), 'coreLoop "not sure" defaults to the puzzle loop')
  const decision = decidePath(answers)
  assert.equal(decision.support, 'experimental', 'puzzle is experimental (blank starter)')
  console.log('[PASS] invalid input re-asks; not-sure defaults for players/platform/coreLoop/orientation')
}

// --- normalizeAnswer defaults table (direct) ---
{
  assert.equal(normalizeAnswer({ id: 'players', kind: 'choice', choices: ['single', 'local', 'online'], defaultValue: 'single' }, 'Not Sure'), 'single')
  assert.equal(normalizeAnswer({ id: 'orientation', kind: 'choice', choices: ['portrait', 'landscape'], defaultValue: 'portrait' }, 'not sure'), 'portrait')
  assert.deepEqual(normalizeAnswer({ id: 'platform', kind: 'multi', choices: ['android', 'ios'], defaultValue: ['android'] }, 'ios, android, android'), ['android', 'ios'])
  assert.throws(() => normalizeAnswer({ id: 'genre', kind: 'choice', choices: ['runner'], defaultValue: 'runner' }, 'banana'))
  console.log('[PASS] normalizeAnswer: not-sure defaults, multi-select dedupe/order, invalid throws')
}

// --- Manual interview CLI: piped stdin produces a valid game.json ---
{
  const dir = mkdtempSync(join(tmpdir(), 'interview-cli-'))
  const outPath = join(dir, 'game.json')
  const input = [
    'A gem swapping puzzle', 'puzzle', '2d', 'single', 'android', 'phaser',
    'Swap adjacent gems to match three', 'landscape', '',
  ].join('\n')
  const result = spawnSync(process.execPath, [join(REPO_ROOT, 'skills/mobile-game-init/interview.mjs'), '--out', outPath], { encoding: 'utf8', input })
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`
  assert.equal(result.status, 0, `manual interview CLI must exit 0:\n${output}`)
  const written = JSON.parse(readFileSync(outPath, 'utf8'))
  const { valid, errors } = validateGameConfig(written)
  assert.ok(valid, `manual interview game.json must validate: ${errors.join('; ')}`)
  assert.equal(decidePath(written.answers).support, 'experimental')
  console.log('[PASS] interview.mjs CLI (piped stdin) writes a valid experimental game.json')
}

// --- CLI gate: unsupported --config exits 2 and creates nothing ---
{
  const dir = mkdtempSync(join(tmpdir(), 'init-config-cli-'))
  const project = join(dir, 'project')
  const configPath = join(dir, 'game.json')
  writeFileSync(configPath, JSON.stringify({
    version: 1,
    idea: 'A 3D dragon racing game in Unity',
    answers: {
      genre: 'racing', dimension: '3d', players: 'single',
      platform: ['android'], enginePreference: 'unity', orientation: 'landscape',
    },
  }, null, 2), 'utf8')

  const result = spawnSync(process.execPath, [INIT, '--config', configPath, '--project', project], { encoding: 'utf8' })
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`
  assert.equal(result.status, 2, `unsupported --config must exit 2, got ${result.status}:\n${output}`)
  assert.ok(output.includes('advice-only'), 'prints the advice-only path')
  assert.ok(output.includes('3D'), 'prints the reason')
  assert.ok(!existsSync(project), 'unsupported --config creates nothing (project dir absent)')
  console.log('[PASS] init --config unsupported: exit 2, advice printed, nothing created')
}

// --- CLI gate: invalid --config exits 1 and creates nothing ---
{
  const dir = mkdtempSync(join(tmpdir(), 'init-config-invalid-'))
  const project = join(dir, 'project')
  const configPath = join(dir, 'game.json')
  writeFileSync(configPath, JSON.stringify({
    version: 1,
    idea: 'Broken config',
    answers: {
      genre: 'banana', dimension: '2d', players: 'single',
      platform: ['android'], enginePreference: 'phaser', orientation: 'portrait',
    },
  }, null, 2), 'utf8')

  const result = spawnSync(process.execPath, [INIT, '--config', configPath, '--project', project], { encoding: 'utf8' })
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`
  assert.equal(result.status, 1, `invalid --config must exit 1, got ${result.status}:\n${output}`)
  assert.ok(output.includes('Invalid game config'), 'prints validation errors')
  assert.ok(output.includes('genre'), 'names the invalid field')
  assert.ok(!existsSync(project), 'invalid --config creates nothing')
  console.log('[PASS] init --config invalid: exit 1, errors printed, nothing created')
}

console.log('\nALL TESTS PASSED')
