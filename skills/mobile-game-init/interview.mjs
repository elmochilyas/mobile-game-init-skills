#!/usr/bin/env node
/**
 * interview.mjs — manual terminal interview for the question-driven initializer.
 *
 * Asks at most MAX_QUESTIONS (8) questions, adaptively: the core-loop and
 * orientation questions are only asked when the routing answers still lead to
 * a generated project (supported or experimental). "not sure" is always
 * accepted and maps to the stated default; invalid input re-asks the same
 * question (up to 3 attempts).
 *
 *   node interview.mjs [--out game.json]
 *   node interview.mjs --out game.json   # then: node init.mjs --config game.json
 *
 * Agent mode (see SKILL.md): the agent asks the same questions in chat
 * (inferring most answers and confirming a summary), writes game.json
 * itself, and runs init.mjs --config. This file is the manual equivalent
 * and produces the identical game.json shape. Question wording, options
 * (max 3 shown, recommended first), and defaults all come from the single
 * source questions.json next to this file; typed answers may still use any
 * valid enum value from rules.mjs even when not shown as an option.
 */

import { resolve, dirname, join } from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { readFileSync, writeFileSync } from 'fs'
import { createInterface } from 'node:readline/promises'
import { GENRES, DIMENSIONS, PLAYERS, PLATFORMS, ENGINES, ORIENTATIONS, normalizePlatform, decidePath } from './rules.mjs'
import { validateGameConfig, deriveAppIdentity } from './validate-config.mjs'
import { getDefaultCoreLoop } from './game-doc.mjs'

export const MAX_QUESTIONS = 8
const MAX_ATTEMPTS = 3
const NOT_SURE = new Set(['not sure', 'unsure', 'idk', "i don't know", 'dont know', "don't know", 'dunno', '?'])

// Single source of truth for question wording/options/defaults.
export const QUESTION_DEFS = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'questions.json'), 'utf8'),
).questions
const DEF_BY_ID = Object.fromEntries(QUESTION_DEFS.map((q) => [q.id, q]))
// Full valid enum values per field — answers typed beyond the <=3 displayed
// options are still accepted (and validated against these lists).
const FULL_CHOICES = {
  genre: GENRES, dimension: DIMENSIONS, players: PLAYERS,
  platform: PLATFORMS, enginePreference: ENGINES, orientation: ORIENTATIONS,
}

export const DEFAULT_IDEA = DEF_BY_ID.idea.default

function isNotSure(raw) {
  return NOT_SURE.has(String(raw).trim().toLowerCase().replace(/\s+/g, ' '))
}

function defQuestion(id, overrides = {}) {
  const def = DEF_BY_ID[id]
  return {
    id: def.id,
    header: def.header,
    prompt: def.question,
    kind: def.type === 'open' ? 'free' : def.type,
    options: def.options,
    choices: FULL_CHOICES[id] ?? def.options.map((o) => o.value),
    defaultValue: structuredClone(def.default),
    ...overrides,
  }
}

/**
 * The next question to ask given the answers collected so far, or null when
 * the interview is complete. Distinct questions never exceed MAX_QUESTIONS.
 */
export function nextQuestion(answers = {}) {
  if (answers.idea === undefined) return defQuestion('idea')
  if (answers.genre === undefined) return defQuestion('genre')
  if (answers.dimension === undefined) return defQuestion('dimension')
  if (answers.players === undefined) return defQuestion('players')
  if (answers.platform === undefined) return defQuestion('platform')
  if (answers.enginePreference === undefined) return defQuestion('enginePreference')

  // Routing answers are complete: core loop + orientation only matter when a
  // project will actually be generated (supported or experimental).
  if (decidePath(answers).support === 'unsupported') return null

  if (answers.coreLoop === undefined) {
    const experimental = decidePath(answers).support === 'experimental'
    const prompt = experimental
      ? `Your genre uses the experimental blank starter (no gameplay yet). ${DEF_BY_ID.coreLoop.question} (or "not sure" for the ${answers.genre} default)`
      : `${DEF_BY_ID.coreLoop.question} (or "not sure" for the genre default)`
    return defQuestion('coreLoop', { prompt, defaultValue: getDefaultCoreLoop(answers.genre) })
  }
  if (answers.orientation === undefined) return defQuestion('orientation')
  return null
}

/**
 * Normalize one raw answer for a question. Throws Error on invalid input
 * (runInterview re-asks); "not sure" maps to the question's stated default.
 */
function matchOptionLabel(question, text) {
  if (!Array.isArray(question.options)) return null
  const wanted = text.trim().toLowerCase().replace(/\s*\(recommended\)\s*$/, '')
  return question.options.find(
    (o) => String(o.label).trim().toLowerCase().replace(/\s*\(recommended\)\s*$/, '') === wanted,
  ) ?? null
}

export function normalizeAnswer(question, raw, answersSoFar = {}) {
  const text = String(raw ?? '').trim()
  if (question.kind === 'multi') {
    if (isNotSure(text)) return [...question.defaultValue]
    const byLabel = matchOptionLabel(question, text)
    if (byLabel) return structuredClone(byLabel.value)
    const parsed = normalizePlatform(text)
    if (!parsed) throw new Error(`"${raw}" is not a valid platform selection`)
    return parsed
  }
  if (question.kind === 'choice') {
    if (isNotSure(text)) return structuredClone(question.defaultValue)
    const byLabel = matchOptionLabel(question, text)
    if (byLabel) return structuredClone(byLabel.value)
    const value = text.toLowerCase()
    // Accept every valid enum value, not only the <=3 displayed options.
    const allowed = question.choices ?? FULL_CHOICES[question.id] ?? (question.options ?? []).map((o) => o.value)
    if (!allowed.includes(value)) {
      throw new Error(`"${raw}" is not one of: ${allowed.join(', ')}`)
    }
    return value
  }
  // free text
  if (question.id === 'coreLoop' && isNotSure(text)) return getDefaultCoreLoop(answersSoFar.genre)
  if (question.id === 'idea' && isNotSure(text)) return DEFAULT_IDEA
  if (!text) throw new Error('answer must not be empty (or say "not sure")')
  return text
}

/**
 * Run the interview with an injected async ask(question) -> raw string.
 * Returns the collected answers object (canonical values).
 */
export async function runInterview(ask, initialAnswers = {}) {
  let answers = { ...initialAnswers }
  let asked = 0
  for (;;) {
    const question = nextQuestion(answers)
    if (!question) break
    if (asked >= MAX_QUESTIONS) throw new Error(`interview exceeded ${MAX_QUESTIONS} questions`)
    asked++
    let lastError = null
    let value
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const raw = await ask(question)
      try {
        value = normalizeAnswer(question, raw, answers)
        lastError = null
        break
      } catch (e) {
        lastError = e
      }
    }
    if (lastError) throw new Error(`invalid answer for "${question.id}" after ${MAX_ATTEMPTS} attempts: ${lastError.message}`)
    answers = { ...answers, [question.id]: value }
  }
  return answers
}

/** Build a game.json config object from collected answers.
 * appName/appId: explicit answers win; otherwise derived from the idea
 * (appId = com.example.<slug of appName>) so every game gets its own id. */
export function buildGameConfig(answers) {
  const ordered = [
    'genre', 'dimension', 'players', 'platform',
    'enginePreference', 'coreLoop', 'orientation',
  ]
  const normalized = {}
  for (const key of ordered) {
    if (answers[key] !== undefined) normalized[key] = answers[key]
  }
  const derived = deriveAppIdentity(answers.idea)
  return {
    version: 1,
    idea: answers.idea,
    appName: answers.appName ?? derived.appName,
    appId: answers.appId ?? derived.appId,
    answers: normalized,
  }
}

async function main() {
  const args = process.argv.slice(2)
  let out = 'game.json'
  for (let idx = 0; idx < args.length; idx++) {
    if (args[idx] === '--out' && args[idx + 1]) out = args[++idx]
    else if (args[idx].startsWith('--out=')) out = args[idx].slice('--out='.length)
  }
  const outPath = resolve(out)

  const rl = createInterface({ input: process.stdin })
  // Buffered line queue: rl.question() loses piped lines that arrive before
  // it is called and hangs silently at EOF. Buffer lines instead, and treat
  // EOF as empty answers so an truncated pipe fails loudly via the retries.
  const pendingLines = []
  const waiters = []
  let closed = false
  rl.on('line', (line) => {
    if (waiters.length > 0) waiters.shift()(line)
    else pendingLines.push(line)
  })
  rl.on('close', () => {
    closed = true
    while (waiters.length > 0) waiters.shift()('')
  })
  const ask = async (question) => {
    const shown = question.options?.length
      ? ` [${question.options.map((o) => o.label).join(' / ')}]${question.kind === 'multi' ? ' (comma-separated values)' : ''}`
      : ''
    process.stdout.write(`${question.prompt}${shown}\n> `)
    if (pendingLines.length > 0) return pendingLines.shift()
    if (closed) return ''
    return new Promise((res) => waiters.push(res))
  }

  try {
    const answers = await runInterview(ask)
    const config = buildGameConfig(answers)
    const { valid, errors, config: normalized } = validateGameConfig(config)
    if (!valid) {
      console.error('Generated config is invalid — nothing written:')
      for (const e of errors) console.error(`  - ${e}`)
      process.exit(1)
    }
    const decision = decidePath(normalized.answers)
    writeFileSync(outPath, JSON.stringify(normalized, null, 2) + '\n', 'utf8')
    console.log(`\nWrote ${outPath}`)
    console.log(`App name: ${normalized.appName}  App ID: ${normalized.appId}`)
    console.log('Derived from the idea unless you set appName/appId in game.json; override at init time with --app-name/--app-id.')
    console.log(`Path: ${decision.path}  Support: ${decision.support}`)
    console.log(`Reason: ${decision.reason}`)
    for (const tip of decision.advice) console.log(`  - ${tip}`)
    if (decision.support === 'unsupported') {
      console.log('\nNothing will be generated for this idea (advice only). Exit code from init.mjs will be 2.')
    } else {
      console.log(`\nNext: node ${joinInitPath()} --config ${outPath}`)
    }
  } finally {
    rl.close()
  }
}

function joinInitPath() {
  return resolve(dirname(fileURLToPath(import.meta.url)), 'init.mjs')
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href
if (isMain) {
  main().catch((e) => {
    console.error('FATAL:', e.message)
    process.exit(1)
  })
}
