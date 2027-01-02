// Tests the unsupported-inferred-setup flow (agent mode):
//   - questions.json carries ONE meta-question for this branch,
//     `unsupportedNext`: 2-3 choices (supported 2D version / advice on an
//     engine that fits / stop), recommended first, default = first option
//   - mobile-game-init SKILL.md: an unsupported inferred setup is NEVER
//     confirmed — it is explained right away, then the single
//     unsupportedNext question is asked; only a supported/experimental
//     setup (original inference or the picked 2D reframe) gets confirmSetup
//   - never suggest Phaser for a 3D idea: rules.mjs advice for 3D answers
//     names a 3D engine and never mentions Phaser; the SKILL.md text says so
//     explicitly, while user-visible option descriptions carry no agent-only
//     rule notes
//   - mobile-game-router SKILL.md mirrors the same branch
//   - unsupportedNext is a meta-question, not a game.json answers field
//
// Run: node tests/test-unsupported-flow.mjs

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { decidePath } from '../skills/mobile-game-init/rules.mjs'
import { validateGameConfig } from '../skills/mobile-game-init/validate-config.mjs'

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(join(REPO_ROOT, rel), 'utf8')

const BASE = { genre: 'runner', dimension: '2d', players: 'single', platform: ['android'], enginePreference: 'phaser', orientation: 'portrait' }

// --- questions.json: the unsupportedNext meta-question ---
const qdoc = JSON.parse(read('skills/mobile-game-init/questions.json'))
const byId = Object.fromEntries(qdoc.questions.map((q) => [q.id, q]))
const unsupportedNext = byId.unsupportedNext
assert.ok(unsupportedNext, 'questions.json must define unsupportedNext')
assert.equal(unsupportedNext.type, 'choice', 'unsupportedNext is a choice question')
assert.ok(unsupportedNext.header.length >= 1 && unsupportedNext.header.length <= 12,
  `unsupportedNext header "${unsupportedNext.header}" must be 1-12 chars`)
assert.equal(unsupportedNext.options.length, 3,
  'unsupportedNext offers exactly 3 choices (2D version / engine advice / stop)')
assert.deepEqual(
  unsupportedNext.options.map((o) => o.value),
  ['reframe-2d', 'engine-advice', 'stop'],
  'unsupportedNext choices are: supported 2D version, fitting-engine advice, stop',
)
assert.ok(unsupportedNext.options[0].label.endsWith('(Recommended)'), 'unsupportedNext: recommended option first')
assert.equal(unsupportedNext.default, unsupportedNext.options[0].value, 'unsupportedNext: default is the first option')
for (const option of unsupportedNext.options) {
  assert.ok(option.label.trim().split(/\s+/).length <= 5, `unsupportedNext option "${option.label}" is 1-5 words`)
  assert.ok(option.description.trim().length > 0, `unsupportedNext option "${option.label}" has a description`)
}
const [reframe, engineAdvice, stop] = unsupportedNext.options
assert.match(reframe.description, /2D/, 'reframe-2d describes a supported 2D version')
assert.match(engineAdvice.description, /engine that fits/i, 'engine-advice describes an engine that fits the original idea')
assert.ok(!/phaser/i.test(engineAdvice.description),
  `engine-advice description is user-visible and must not carry the agent-only "never Phaser" rule: ${engineAdvice.description}`)
assert.match(stop.description, /nothing/i, 'stop choice generates/writes nothing')
console.log('[PASS] questions.json unsupportedNext: one question, 3 choices (2D version / engine advice / stop), recommended-first')

// unsupportedNext is meta — it must never leak into a game.json answers object.
{
  const config = {
    version: 1, idea: 'A test idea', appName: 'Test Game', appId: 'com.example.testgame',
    answers: { ...BASE, unsupportedNext: 'reframe-2d' },
  }
  const { valid } = validateGameConfig(config)
  assert.equal(valid, false, 'unsupportedNext must not be a game.json answers field')
  console.log('[PASS] unsupportedNext is a meta-question (rejected as a game.json answer)')
}

// --- rules.mjs: 3D advice never suggests Phaser, names a 3D engine ---
for (const answers of [
  { ...BASE, genre: 'racing', dimension: '3d', enginePreference: 'unity' },
  { ...BASE, genre: 'runner', dimension: '3d', enginePreference: 'phaser' },
  { ...BASE, genre: 'shooter', dimension: '3d', players: 'online', enginePreference: 'threejs' },
]) {
  const decision = decidePath(answers)
  assert.equal(decision.support, 'unsupported', `3D answers (${answers.dimension}/${answers.enginePreference}) are unsupported`)
  assert.match(decision.reason, /3D/, '3D unsupported reason names 3D')
  const advice = decision.advice.join('\n')
  assert.ok(!/phaser/i.test(advice), `3D advice must never suggest Phaser, got:\n${advice}`)
  assert.match(advice, /Unity|Godot|Three\.js|Babylon/, '3D advice names a fitting 3D engine')
}
console.log('[PASS] decidePath: 3D advice names a 3D engine (Unity/Godot/Three.js) and never Phaser')

// Other unsupported branches still route to unsupported (the question applies beyond 3D).
// 2D Godot IS buildable (experimental); other non-Phaser engines are NOT.
for (const [name, answers] of [
  ['online multiplayer', { ...BASE, genre: 'platformer', players: 'online' }],
  ['iOS-only', { ...BASE, genre: 'platformer', platform: ['ios'] }],
  ['2D Unity engine', { ...BASE, genre: 'rpg', enginePreference: 'unity' }],
  ['2D threejs engine', { ...BASE, genre: 'rpg', enginePreference: 'threejs' }],
]) {
  assert.equal(decidePath(answers).support, 'unsupported', `${name} routes to unsupported`)
}
console.log('[PASS] decidePath: online / no-android / non-Phaser-engine (except Godot) inferences are unsupported too')

// 2D Godot is buildable (experimental) for single-device Android.
for (const [name, answers] of [
  ['2D Godot runner', { ...BASE, enginePreference: 'godot' }],
  ['2D Godot puzzle', { ...BASE, genre: 'puzzle', enginePreference: 'godot' }],
]) {
  const decision = decidePath(answers)
  assert.equal(decision.support, 'experimental', `${name} routes to experimental (Godot buildable)`)
  assert.equal(decision.path, 'godot-android', `${name} uses the godot-android path`)
}
console.log('[PASS] decidePath: 2D Godot is buildable (experimental) for single-device Android')

// --- mobile-game-init SKILL.md: explain-first, never confirm unsupported ---
const initSkill = read('skills/mobile-game-init/SKILL.md')
const askLess = initSkill.slice(initSkill.indexOf('### Ask less'), initSkill.indexOf('### How to ask'))
assert.ok(askLess.length > 0, 'init SKILL.md has an "Ask less" section')
assert.match(askLess, /do not ask `confirmSetup`/i, 'init SKILL.md: do not ask confirmSetup for an unsupported inferred setup')
assert.match(initSkill, /do not ask the user to confirm it/i, 'init SKILL.md: never ask the user to confirm an unsupported setup')
assert.ok(
  askLess.indexOf('Explain why right away') >= 0
    && askLess.indexOf('Explain why right away') < askLess.indexOf('unsupportedNext'),
  'init SKILL.md: explain why right away BEFORE asking unsupportedNext',
)
assert.match(askLess, /never Phaser for a 3D idea/i, 'init SKILL.md: never suggest Phaser for a 3D idea')
assert.match(initSkill, /Never suggest Phaser for a 3D idea/, 'init SKILL.md states the Phaser-for-3D ban verbatim')

const unsupportedBranch = askLess.slice(askLess.indexOf('Unsupported inferred setup'), askLess.indexOf('Supported/experimental inferred setup'))
assert.ok(unsupportedBranch.length > 0, 'init SKILL.md "Ask less" has an unsupported branch')
assert.match(unsupportedBranch, /supported 2D version of the idea/i, 'unsupported branch offers a supported 2D version')
assert.match(unsupportedBranch, /advice on an engine that fits/i, 'unsupported branch offers fitting-engine advice')
assert.match(unsupportedBranch, /or \(c\) stop|or stop/i, 'unsupported branch offers stop')
assert.match(unsupportedBranch, /\*reframed\* setup/i, 'unsupported branch: only the reframed setup goes on to confirmation')
const supportedBranch = askLess.slice(askLess.indexOf('Supported/experimental inferred setup'))
assert.match(supportedBranch, /confirmSetup/, 'supported/experimental branch still confirms with confirmSetup')
console.log('[PASS] init SKILL.md: unsupported inferred setup is explained right away, never confirmed; one unsupportedNext question (2D version / engine advice / stop)')

// --- router SKILL.md mirrors the branch ---
const router = read('router/SKILL.md')
assert.match(router, /unsupportedNext/, 'router mentions unsupportedNext')
assert.match(router, /never asks the user to confirm an unsupported/i, 'router: never confirm an unsupported inferred setup')
assert.match(router, /explains why right away/i, 'router: explain why right away')
assert.match(router, /never Phaser for a 3D idea/i, 'router: never suggest Phaser for a 3D idea')
console.log('[PASS] router SKILL.md: same explain-first unsupported branch, never Phaser for 3D')

console.log('\nALL TESTS PASSED')
