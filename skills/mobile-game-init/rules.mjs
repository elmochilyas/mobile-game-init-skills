// Deterministic routing rules for the question-driven initializer.
// Pure logic: no I/O, no randomness, no dates, and the input is never mutated.
//
// decidePath(answers) -> { path, support, reason, advice }
//
//   support 'supported'   — genre is "runner" with Phaser (Phaser+Capacitor
//                           runner template), OR any 2D single-device Android
//                           game with the Godot engine (Godot starter template).
//   support 'experimental'— any other 2D genre that fits Phaser+Capacitor:
//                           generates the blank starter (templates-blank/,
//                           title/pause/save/back button, no runner gameplay).
//   support 'unsupported' — anything else: advice only, nothing is generated.
//
// Precedence for the unsupported reason is fixed (first match wins):
//   missing/invalid answer > dimension (3d) > players (online)
//   > platform (android not selected) > engine (not Phaser/no-preference/godot).

export const GENRES = [
  'runner', 'platformer', 'puzzle', 'shooter', 'racing',
  'tower-defense', 'rpg', 'card', 'other',
]
export const DIMENSIONS = ['2d', '3d']
export const PLAYERS = ['single', 'local', 'online']
export const PLATFORMS = ['android', 'ios', 'web', 'desktop', 'console']
export const ENGINES = ['phaser', 'unity', 'godot', 'threejs', 'native', 'no-preference']
export const ORIENTATIONS = ['portrait', 'landscape']

const PLATFORM_ADVICE = {
  ios: 'iOS: advice only in phase 1 — this pack generates the Android project; add iOS later on macOS with `npx cap add ios`.',
  web: 'Web: advice only in phase 1 — the generated project is an Android Capacitor app (its Phaser game also runs in a browser via `npm run dev`).',
  desktop: 'Desktop: advice only in phase 1 — use Unity or Godot desktop export, or port the Phaser web build.',
  console: 'Console: advice only in phase 1 — console export needs the platform SDK/toolchain for that console.',
}

function unsupported(reason, advice) {
  return {
    path: 'advice-only',
    support: 'unsupported',
    reason,
    advice: [...advice, 'Want a generated project? Reframe as a 2D, single-device game for Android and re-run — anything else 2D gets the experimental blank starter.'],
  }
}

/**
 * Normalize a platform answer (array, or comma/space-separated string) to a
 * deduped array in canonical PLATFORMS order. Returns null if invalid/empty.
 * Always returns a new array; the input is never mutated or sorted in place.
 */
export function normalizePlatform(value) {
  const tokens = Array.isArray(value)
    ? value.flatMap((v) => String(v).toLowerCase().split(/[\s,]+/))
    : typeof value === 'string'
      ? value.toLowerCase().split(/[\s,]+/)
      : []
  const picked = tokens.filter(Boolean)
  if (picked.length === 0 || picked.some((t) => !PLATFORMS.includes(t))) return null
  return PLATFORMS.filter((p) => picked.includes(p))
}

export function decidePath(answers = {}) {
  const genre = typeof answers.genre === 'string' ? answers.genre.trim().toLowerCase() : answers.genre
  const dimension = typeof answers.dimension === 'string' ? answers.dimension.trim().toLowerCase() : answers.dimension
  const players = typeof answers.players === 'string' ? answers.players.trim().toLowerCase() : answers.players
  const platforms = normalizePlatform(answers.platform)
  const engine = answers.enginePreference == null
    ? 'no-preference'
    : typeof answers.enginePreference === 'string'
      ? answers.enginePreference.trim().toLowerCase()
      : answers.enginePreference

  // Missing/invalid answers fail safe to advice-only (generate nothing).
  if (!GENRES.includes(genre)) return unsupported(`missing or invalid answer: genre (${genre ?? 'none'})`, ['Answer the genre question with one of: ' + GENRES.join(', ') + '.'])
  if (!DIMENSIONS.includes(dimension)) return unsupported(`missing or invalid answer: dimension (${dimension ?? 'none'})`, ['Answer the dimension question: 2d or 3d (default: 2d).'])
  if (!PLAYERS.includes(players)) return unsupported(`missing or invalid answer: players (${players ?? 'none'})`, ['Answer the players question: single, local, or online (default: single).'])
  if (!platforms) return unsupported(`missing or invalid answer: platform (${answers.platform ?? 'none'})`, ['Answer the platform question with one or more of: ' + PLATFORMS.join(', ') + ' (default: android).'])
  if (!ENGINES.includes(engine)) return unsupported(`missing or invalid answer: enginePreference (${engine ?? 'none'})`, ['Answer the engine question with one of: ' + ENGINES.join(', ') + ' (default: no-preference).'])

  if (dimension === '3d') {
    return unsupported('3D games are not supported by the Phaser+Capacitor templates (dimension: 3d)', [
      'Use a 3D engine with mobile export: Unity, Godot (4.x), or Three.js/Babylon.js inside Capacitor for custom-code 3D.',
      'Or reframe the idea as a 2D game (side/top-down versions of racers, RPGs and shooters work well) that this pack can generate for Android.',
    ])
  }

  if (players === 'online') {
    return unsupported('Online multiplayer needs a server backend, which this pack does not generate (players: online)', [
      'Use an authoritative backend (e.g. Colyseus, Nakama, PlayFab, or your own WebSocket server) — Phaser can be the client, but the server is a separate project.',
      'Or reframe as single-player or local same-device multiplayer, which needs no server.',
    ])
  }

  if (!platforms.includes('android')) {
    return unsupported(`Android is not selected, and this pack only generates Android projects (platform: ${platforms.join(', ')})`, [
      ...platforms.map((p) => PLATFORM_ADVICE[p]),
      'Add android to the platform selection if you want a generated project.',
    ])
  }

  // From here on an Android project will be generated. Extra platforms are
  // advice-only. Engine preference decides which starter template is used:
  // Phaser (supported runner / experimental blank) or Godot (supported Godot
  // starter for any 2D single-device Android game).
  const platformAdvice = platforms
    .filter((p) => p !== 'android')
    .map((p) => PLATFORM_ADVICE[p])

  if (engine === 'godot') {
    return {
      path: 'godot-android',
      // Label Godot EXPERIMENTAL until the CI "godot-starter" job builds the
      // starter APK through init.mjs AND it is verified on a phone through
      // init.mjs. After that, promote to 'supported'.
      support: 'experimental',
      reason: `2D ${genre} for Android fits the Godot starter template (enginePreference: godot, dimension: 2d, players: single, platform includes android)`,
      advice: [
        'Generating the EXPERIMENTAL Godot starter — a neutral 2D Android project with one interaction (tap to change a counter) plus GAME.md and game.json.',
        'Build/export/install from the Godot command line (no MCP required): see the "What it does" section in the mobile-game-init SKILL.md.',
        ...platformAdvice,
      ],
    }
  }

  if (engine !== 'phaser' && engine !== 'no-preference') {
    return unsupported(`Engine "${engine}" is not Phaser or Godot — only the Phaser+Capacitor and Godot starter paths are generated (enginePreference: ${engine})`, [
      `Build it in ${engine === 'threejs' ? 'Three.js' : engine[0].toUpperCase() + engine.slice(1)} with its mobile/Android export.`,
      'Or switch to Phaser (2D touch games) or Godot (this pack generates a Godot starter for 2D Android games).',
    ])
  }

  if (genre === 'runner') {
    return {
      path: 'phaser-capacitor',
      support: 'supported',
      reason: '2D runner for Android fits the Phaser+Capacitor template (genre: runner, dimension: 2d, platform includes android)',
      advice: [
        'Generating the Phaser+Capacitor runner template — adapt the core loop in www/main.js (see GAME.md).',
        ...platformAdvice,
      ],
    }
  }

  return {
    path: 'phaser-capacitor-blank',
    support: 'experimental',
    reason: `Only the runner genre is supported; a 2D ${genre} for Android is experimental (genre: ${genre}, dimension: 2d, platform includes android)`,
    advice: [
      'Generating the EXPERIMENTAL blank Phaser starter (title, pause, save, back button) — it contains NO runner gameplay; build your core loop in www/main.js (see GAME.md).',
      ...platformAdvice,
    ],
  }
}
