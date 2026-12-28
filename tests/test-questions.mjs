// Tests questions.json (the single source for the initializer's questions):
//   - every question: id, header <= 12 chars, question text, type
//   - choice/multi questions: 2-3 options, label + description, recommended
//     option first (label ends "(Recommended)"), default == first option,
//     no "Other"/"Not sure" options
//   - open questions: no options (asked in plain chat)
//   - every option value and every valid enum value (even ones not shown as
//     options) passes the game.json validator when substituted into a config
//   - interview.mjs serves these exact definitions (single source)
//
// Run: node tests/test-questions.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { GENRES, DIMENSIONS, PLAYERS, PLATFORMS, ENGINES, ORIENTATIONS, decidePath } from '../skills/mobile-game-init/rules.mjs'
import { validateGameConfig } from '../skills/mobile-game-init/validate-config.mjs'
import { nextQuestion, normalizeAnswer } from '../skills/mobile-game-init/interview.mjs'
import { getDefaultCoreLoop } from '../skills/mobile-game-init/game-doc.mjs'

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const qdoc = JSON.parse(readFileSync(join(REPO_ROOT, 'skills/mobile-game-init/questions.json'), 'utf8'))
const questions = qdoc.questions
const byId = Object.fromEntries(questions.map((q) => [q.id, q]))

const FULL_ENUMS = {
  genre: GENRES, dimension: DIMENSIONS, players: PLAYERS,
  platform: PLATFORMS, enginePreference: ENGINES, orientation: ORIENTATIONS,
}
// Config answers are built per-field below; platform is multi (arrays).
const BASE_ANSWERS = {
  genre: 'runner', dimension: '2d', players: 'single', platform: ['android'],
  enginePreference: 'phaser', orientation: 'portrait',
}
function configWith(field, value) {
  return {
    version: 1,
    idea: 'A test game idea for the questions test',
    appName: 'Test Game',
    appId: 'com.example.testgame',
    answers: { ...BASE_ANSWERS, [field]: value },
  }
}
function assertValidConfig(field, value, label) {
  const { valid, errors } = validateGameConfig(configWith(field, value))
  assert.ok(valid, `${label}: ${field}=${JSON.stringify(value)} must pass the validator: ${errors.join('; ')}`)
}

// --- Structure and limits ---
assert.equal(qdoc.version, 1)
assert.ok(Array.isArray(questions) && questions.length >= 8, 'questions present')
const ids = questions.map((q) => q.id)
assert.equal(new Set(ids).size, ids.length, 'question ids are unique')
for (const expected of ['idea', 'confirmSetup', 'unsupportedNext', 'genre', 'dimension', 'players', 'platform', 'enginePreference', 'coreLoop', 'orientation']) {
  assert.ok(byId[expected], `missing question: ${expected}`)
}
for (const q of questions) {
  assert.ok(typeof q.id === 'string' && q.id.length > 0, `${q.id}: id`)
  assert.ok(typeof q.header === 'string' && q.header.length >= 1 && q.header.length <= 12,
    `${q.id}: header "${q.header}" must be 1-12 chars, got ${q.header.length}`)
  assert.ok(typeof q.question === 'string' && q.question.trim().length > 0, `${q.id}: question text`)
  assert.ok('default' in q, `${q.id}: has a default`)
  if (q.type === 'open') {
    assert.deepEqual(q.options, [], `${q.id}: open questions carry no options (plain chat)`)
    continue
  }
  assert.ok(['choice', 'multi'].includes(q.type), `${q.id}: type is choice/multi/open`)
  assert.ok(Array.isArray(q.options) && q.options.length >= 2 && q.options.length <= 3,
    `${q.id}: must have 2-3 options, got ${q.options?.length}`)
  for (const option of q.options) {
    assert.ok(typeof option.label === 'string' && option.label.trim().length > 0, `${q.id}: option label`)
    assert.ok(option.label.trim().split(/\s+/).length <= 5, `${q.id}: label "${option.label}" is 1-5 words`)
    assert.ok(typeof option.description === 'string' && option.description.trim().length > 0, `${q.id}: option description`)
    assert.ok(!/^(other|not sure)$/i.test(option.label.trim()), `${q.id}: no "${option.label}" option`)
    assert.ok(!/^(other|not sure)$/i.test(String(option.value).trim()), `${q.id}: no "${option.value}" option value`)
  }
  assert.ok(q.options[0].label.endsWith('(Recommended)'), `${q.id}: recommended option first and marked in its label`)
  assert.deepEqual(q.default, q.options[0].value, `${q.id}: default is the recommended (first) option`)
}
console.log(`[PASS] questions.json structure: ${questions.length} questions, headers <=12 chars, 2-3 recommended-first options, no Other/Not sure`)

// --- Every displayed option value passes the validator ---
for (const q of questions) {
  if (q.type === 'open' || q.id === 'confirmSetup' || q.id === 'unsupportedNext') continue // meta-questions, not config fields
  for (const option of q.options) {
    assertValidConfig(q.id, structuredClone(option.value), `${q.id} option "${option.label}"`)
  }
}
console.log('[PASS] every option value in questions.json passes the validator')

// --- Every valid enum value passes the validator, even when not shown ---
for (const [field, values] of Object.entries(FULL_ENUMS)) {
  for (const value of values) {
    assertValidConfig(field, field === 'platform' ? [value] : value, `${field} enum`)
  }
  // String form for platform also normalizes to a valid config.
  if (field === 'platform') {
    const { valid, errors, config } = validateGameConfig(configWith('platform', 'android'))
    assert.ok(valid, `legacy string platform must validate: ${errors.join('; ')}`)
    assert.deepEqual(config.answers.platform, ['android'])
  }
}
console.log('[PASS] every valid enum value (shown or typed) passes the validator')

// --- The inferred card-game setup validates and routes to experimental ---
{
  const config = {
    version: 1,
    idea: 'A solitaire-style card game where you match cards to clear the board',
    answers: {
      genre: 'card',
      dimension: byId.dimension.default,
      players: byId.players.default,
      platform: structuredClone(byId.platform.default),
      enginePreference: byId.enginePreference.default,
      coreLoop: getDefaultCoreLoop('card'),
      orientation: byId.orientation.default,
    },
  }
  const { valid, errors, config: normalized } = validateGameConfig(config)
  assert.ok(valid, `inferred card setup must validate: ${errors.join('; ')}`)
  const decision = decidePath(normalized.answers)
  assert.equal(decision.support, 'experimental', 'card genre routes to the experimental blank starter')
  console.log('[PASS] inferred card-game setup (genre/dimension/players/platform + defaults) validates -> experimental')
}

// --- interview.mjs serves questions.json verbatim (single source) ---
{
  const ideaQ = nextQuestion({})
  assert.equal(ideaQ.id, 'idea')
  assert.equal(ideaQ.header, byId.idea.header)
  assert.equal(ideaQ.prompt, byId.idea.question)

  const genreQ = nextQuestion({ idea: 'x' })
  assert.equal(genreQ.id, 'genre')
  assert.deepEqual(genreQ.options, byId.genre.options, 'genre options come from questions.json (<=3 shown)')
  assert.deepEqual(genreQ.choices, GENRES, 'typed genre answers still accept every valid enum')
  assert.equal(normalizeAnswer(genreQ, 'shooter'), 'shooter', 'unshown valid enum accepted when typed')
  assert.equal(normalizeAnswer(genreQ, 'Card'), 'card', 'option label maps to its value')
  assert.equal(normalizeAnswer(genreQ, 'not sure'), byId.genre.default)

  const platformQ = nextQuestion({ idea: 'x', genre: 'card', dimension: '2d', players: 'single' })
  assert.equal(platformQ.id, 'platform')
  assert.equal(platformQ.options.length, 3)
  assert.deepEqual(normalizeAnswer(platformQ, 'web, android'), ['android', 'web'], 'typed platform combos accepted')
  assert.deepEqual(normalizeAnswer(platformQ, 'Android (Recommended)'), ['android'], 'platform option label maps to its value')
  console.log('[PASS] interview.mjs serves questions.json definitions and accepts typed enum values beyond the options')
}

console.log('\nALL TESTS PASSED')
