// Validation + normalization for game.json (the question-driven initializer's
// config). Pure logic: no I/O, and the input object is never mutated.
//
// validateGameConfig(raw) -> { valid, errors: string[], config: normalized|null }
//
// Canonical schema:
//   { version: 1, idea: string, appName?: string, appId?: string,
//     answers: { genre, dimension, players, platform: string[],
//                enginePreference, coreLoop?, orientation } }
// Defaults applied during normalization (stated in the interview prompts too):
//   enginePreference -> 'no-preference', orientation -> 'portrait',
//   appName -> derived from the idea, appId -> com.example.<slug of appName>.
// A normalized config therefore ALWAYS carries a per-game appName/appId —
// never the shared com.example.mygame default.

import {
  GENRES, DIMENSIONS, PLAYERS, PLATFORMS, ENGINES, ORIENTATIONS, normalizePlatform,
} from './rules.mjs'

const TOP_KEYS = ['version', 'idea', 'appName', 'appId', 'answers']
const ANSWER_KEYS = ['genre', 'dimension', 'players', 'platform', 'enginePreference', 'coreLoop', 'orientation']
const APP_ID_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/

function lower(v) {
  return typeof v === 'string' ? v.trim().toLowerCase() : v
}

const DERIVE_STOPWORDS = new Set([
  'a', 'an', 'the', 'to', 'of', 'in', 'on', 'for', 'and', 'or', 'where', 'you', 'your',
  'my', 'make', 'making', 'with', 'by', 'that', 'this', 'it', 'is', 'are', 'can', 'will',
  'from', 'into', 'over', 'under', 'style', 'game', 'games', 'play', 'playing', 'app',
  'mobile', 'idea',
])

/** Deterministic display name from an idea: first two meaningful words, title-cased. */
export function deriveAppName(idea) {
  const words = String(idea ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w.length >= 2 && !DERIVE_STOPWORDS.has(w))
  if (words.length === 0) return 'My Mobile Game'
  return words
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

/** com.example.<slug> from an app name (letters/digits only, letter-first). */
export function appIdFromAppName(appName) {
  let slug = String(appName ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 30)
  if (!slug) slug = 'mymobilegame'
  if (/^[0-9]/.test(slug)) slug = `app${slug}`
  return `com.example.${slug}`
}

/** Per-game identity derived from an idea. Different ideas -> different ids. */
export function deriveAppIdentity(idea) {
  const appName = deriveAppName(idea)
  return { appName, appId: appIdFromAppName(appName) }
}

export function validateGameConfig(raw) {
  const errors = []

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['config: must be a JSON object'], config: null }
  }

  for (const key of Object.keys(raw)) {
    if (!TOP_KEYS.includes(key)) errors.push(`config.${key}: unknown field`)
  }

  if (raw.version !== undefined && raw.version !== 1) {
    errors.push(`config.version: must be 1, got ${JSON.stringify(raw.version)}`)
  }

  let idea = null
  if (typeof raw.idea !== 'string' || !raw.idea.trim()) {
    errors.push('config.idea: required non-empty string')
  } else if (raw.idea.trim().length > 280) {
    errors.push('config.idea: must be at most 280 characters')
  } else {
    idea = raw.idea.trim()
  }

  let appName = null
  if (raw.appName !== undefined) {
    if (typeof raw.appName !== 'string' || !raw.appName.trim()) {
      errors.push('config.appName: must be a non-empty string when present')
    } else if (raw.appName.trim().length > 60) {
      errors.push('config.appName: must be at most 60 characters')
    } else {
      appName = raw.appName.trim()
    }
  }

  let appId = null
  if (raw.appId !== undefined) {
    if (typeof raw.appId !== 'string' || !APP_ID_RE.test(raw.appId.trim())) {
      errors.push(`config.appId: must be reverse-domain like com.example.mygame, got ${JSON.stringify(raw.appId)}`)
    } else {
      appId = raw.appId.trim()
    }
  }

  // Fill missing identity from the idea / appName — a valid normalized config
  // always carries its own appName+appId, never a shared default.
  if (idea !== null) {
    if (appName === null && raw.appName === undefined) appName = deriveAppName(idea)
    if (appId === null && raw.appId === undefined && appName !== null) appId = appIdFromAppName(appName)
  }

  const answers = raw.answers
  const normalizedAnswers = {}
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    errors.push('config.answers: required object')
  } else {
    for (const key of Object.keys(answers)) {
      if (!ANSWER_KEYS.includes(key)) errors.push(`config.answers.${key}: unknown field`)
    }

    const genre = lower(answers.genre)
    if (!GENRES.includes(genre)) errors.push(`config.answers.genre: must be one of ${GENRES.join(', ')}, got ${JSON.stringify(answers.genre)}`)
    else normalizedAnswers.genre = genre

    const dimension = lower(answers.dimension)
    if (!DIMENSIONS.includes(dimension)) errors.push(`config.answers.dimension: must be one of ${DIMENSIONS.join(', ')}, got ${JSON.stringify(answers.dimension)}`)
    else normalizedAnswers.dimension = dimension

    const players = lower(answers.players)
    if (!PLAYERS.includes(players)) errors.push(`config.answers.players: must be one of ${PLAYERS.join(', ')}, got ${JSON.stringify(answers.players)}`)
    else normalizedAnswers.players = players

    const platform = normalizePlatform(answers.platform)
    if (!platform) errors.push(`config.answers.platform: must be one or more of ${PLATFORMS.join(', ')}, got ${JSON.stringify(answers.platform)}`)
    else normalizedAnswers.platform = platform

    if (answers.enginePreference === undefined) {
      normalizedAnswers.enginePreference = 'no-preference'
    } else {
      const engine = lower(answers.enginePreference)
      if (!ENGINES.includes(engine)) errors.push(`config.answers.enginePreference: must be one of ${ENGINES.join(', ')}, got ${JSON.stringify(answers.enginePreference)}`)
      else normalizedAnswers.enginePreference = engine
    }

    if (answers.coreLoop !== undefined) {
      if (typeof answers.coreLoop !== 'string' || !answers.coreLoop.trim()) {
        errors.push('config.answers.coreLoop: must be a non-empty string when present')
      } else if (answers.coreLoop.trim().length > 500) {
        errors.push('config.answers.coreLoop: must be at most 500 characters')
      } else {
        normalizedAnswers.coreLoop = answers.coreLoop.trim()
      }
    }

    if (answers.orientation === undefined) {
      normalizedAnswers.orientation = 'portrait'
    } else {
      const orientation = lower(answers.orientation)
      if (!ORIENTATIONS.includes(orientation)) errors.push(`config.answers.orientation: must be one of ${ORIENTATIONS.join(', ')}, got ${JSON.stringify(answers.orientation)}`)
      else normalizedAnswers.orientation = orientation
    }
  }

  if (errors.length > 0) return { valid: false, errors, config: null }

  const config = { version: 1, idea, answers: normalizedAnswers }
  if (appName !== null) config.appName = appName
  if (appId !== null) config.appId = appId
  // Keep a stable, documented key order for generated files.
  const ordered = { version: config.version, idea: config.idea }
  if (config.appName) ordered.appName = config.appName
  if (config.appId) ordered.appId = config.appId
  ordered.answers = normalizedAnswers
  return { valid: true, errors: [], config: ordered }
}
