#!/usr/bin/env node
// Installs an explicit `/init-mobile-game` trigger for each supported agent.
//
// Supported agents:
//   opencode      -> command Markdown file
//   claude-code   -> command Markdown file
//   gemini-cli    -> command TOML file
//   copilot-cli   -> explicit-invocation skill wrapper (shared .agents/skills)
//   cursor        -> explicit-invocation skill wrapper (shared .agents/skills)
//   codex         -> explicit-invocation skill wrapper (shared .agents/skills;
//                    Codex removed custom slash commands in 0.118.0, so it
//                    exposes the wrapper via `$init-mobile-game` / `/skills`)
//
// Run: node install-commands.mjs [--dry-run] [--home DIR] [--agents LIST]
//                                [--project DIR] [--help]

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const COMMAND_NAME = 'init-mobile-game'
export const COMMAND_DESCRIPTION = 'Run mobile-game-init for any new game idea (question-driven) or explicit setup'

export const SUPPORTED_AGENTS = [
  'opencode',
  'claude-code',
  'gemini-cli',
  'copilot-cli',
  'cursor',
  'codex',
]

// These three agents all read personal/project skills from `.agents/skills`.
export const WRAPPER_AGENTS = ['copilot-cli', 'cursor', 'codex']

export function normalizeAgents(input) {
  if (input === undefined || input === null || input === 'all') return [...SUPPORTED_AGENTS]
  const raw = Array.isArray(input) ? input.join(',') : String(input)
  const names = raw.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  if (names.length === 0) {
    throw new Error(`No agents selected. Use "all" or a comma-separated list of: ${SUPPORTED_AGENTS.join(', ')}`)
  }
  const selected = []
  for (const name of names) {
    if (!SUPPORTED_AGENTS.includes(name)) {
      throw new Error(`Unknown agent "${name}". Supported agents: ${SUPPORTED_AGENTS.join(', ')} (or "all")`)
    }
    if (!selected.includes(name)) selected.push(name)
  }
  return selected
}

function commandInstructions(inputLine) {
  return [
    'The user invoked `/init-mobile-game`.',
    '',
    'Load the `mobile-game-init` skill and follow it exactly. If `mobile-game-init` is not installed, stop and tell the user to install the skill pack (see its README); do not scaffold or substitute another stack.',
    '',
    'For a new game or game idea: do not write code, scaffold a project, or install anything yet. Use the skill\'s question-driven flow: infer the setup from the idea (including 3D, online multiplayer, browser/web, desktop, console, or other unsupported ideas), show the summary, ask the confirmation question, then write `game.json` and run `init.mjs --config game.json`. Unsupported ideas are handled by that flow too: confirm, run `init.mjs --config`, and relay its exit-2 advice; generate nothing and never build a web substitute.',
    '',
    inputLine,
  ].join('\n')
}

export function renderOpenCodeCommand() {
  const body = commandInstructions(
    'User input after the command (may be empty; if present, use it as the game idea or setup request instead of re-asking):\n$ARGUMENTS'
  )
  return [
    '---',
    `description: "${COMMAND_DESCRIPTION}"`,
    '---',
    '',
    body,
    '',
  ].join('\n')
}

export function renderClaudeCommand() {
  const body = commandInstructions(
    'User input after the command (may be empty; if present, use it as the game idea or setup request instead of re-asking):\n$ARGUMENTS'
  )
  return [
    '---',
    `description: "${COMMAND_DESCRIPTION}"`,
    'argument-hint: "[game idea or setup request]"',
    '---',
    '',
    body,
    '',
  ].join('\n')
}

export function renderGeminiCommand() {
  const body = commandInstructions(
    'User input after the command (may be empty; if present, use it as the game idea or setup request instead of re-asking):\n{{args}}'
  )
  return [
    `description = "${COMMAND_DESCRIPTION}"`,
    'prompt = """',
    body,
    '"""',
    '',
  ].join('\n')
}

export function renderExplicitSkillWrapper() {
  const body = commandInstructions(
    'Any text the user typed after `/init-mobile-game` is their game idea or setup request; use it instead of re-asking for what they already said. If no text was supplied, ask for the game idea in plain chat as the skill requires.'
  )
  return [
    '---',
    `name: ${COMMAND_NAME}`,
    'description: "Explicit /init-mobile-game command wrapper: load mobile-game-init and follow its question-first flow before writing any code. Invoke only when the user runs /init-mobile-game or asks for that command explicitly."',
    'disable-model-invocation: true',
    'user-invocable: true',
    '---',
    '',
    body,
    '',
  ].join('\n')
}

function configPaths(home, env) {
  const xdg = typeof env.XDG_CONFIG_HOME === 'string' ? env.XDG_CONFIG_HOME.trim() : ''
  const claude = typeof env.CLAUDE_CONFIG_DIR === 'string' ? env.CLAUDE_CONFIG_DIR.trim() : ''
  return {
    opencodeConfig: xdg ? resolve(xdg) : join(home, '.config'),
    claudeConfig: claude ? resolve(claude) : join(home, '.claude'),
  }
}

export function planCommandTargets(options = {}) {
  const hasExplicitHome = Boolean(options.home)
  const home = resolve(options.home || homedir())
  // A test/alternate --home should not accidentally pick up the real user's
  // XDG/CLAUDE overrides unless the caller passes env explicitly.
  const env = options.env || (hasExplicitHome ? {} : process.env)
  const paths = configPaths(home, env)
  const project = options.project ? resolve(options.project) : null
  const selected = normalizeAgents(options.agents)
  const targets = []

  const add = (agents, kind, scope, path, content) => {
    targets.push({ agents, kind, scope, path, content })
  }

  if (selected.includes('opencode')) {
    const file = join(paths.opencodeConfig, 'opencode', 'commands', `${COMMAND_NAME}.md`)
    add(['opencode'], 'opencode-command', 'global', file, renderOpenCodeCommand())
    if (project) add(['opencode'], 'opencode-command', 'project', join(project, '.opencode', 'commands', `${COMMAND_NAME}.md`), renderOpenCodeCommand())
  }

  if (selected.includes('claude-code')) {
    add(['claude-code'], 'claude-command', 'global', join(paths.claudeConfig, 'commands', `${COMMAND_NAME}.md`), renderClaudeCommand())
    if (project) add(['claude-code'], 'claude-command', 'project', join(project, '.claude', 'commands', `${COMMAND_NAME}.md`), renderClaudeCommand())
  }

  if (selected.includes('gemini-cli')) {
    add(['gemini-cli'], 'gemini-command', 'global', join(home, '.gemini', 'commands', `${COMMAND_NAME}.toml`), renderGeminiCommand())
    if (project) add(['gemini-cli'], 'gemini-command', 'project', join(project, '.gemini', 'commands', `${COMMAND_NAME}.toml`), renderGeminiCommand())
  }

  const wrapperAgents = WRAPPER_AGENTS.filter((agent) => selected.includes(agent))
  if (wrapperAgents.length > 0) {
    add(wrapperAgents, 'explicit-skill-wrapper', 'global', join(home, '.agents', 'skills', COMMAND_NAME, 'SKILL.md'), renderExplicitSkillWrapper())
    if (project) add(wrapperAgents, 'explicit-skill-wrapper', 'project', join(project, '.agents', 'skills', COMMAND_NAME, 'SKILL.md'), renderExplicitSkillWrapper())
  }

  return targets
}

function nextBackupPath(file) {
  let candidate = `${file}.bak`
  let n = 1
  while (existsSync(candidate)) candidate = `${file}.bak.${n++}`
  return candidate
}

export function installCommands(options = {}) {
  const dryRun = Boolean(options.dryRun)
  const targets = planCommandTargets(options)
  const entries = []

  for (const target of targets) {
    const { content, ...meta } = target
    if (!existsSync(target.path)) {
      if (!dryRun) {
        mkdirSync(dirname(target.path), { recursive: true })
        writeFileSync(target.path, content, 'utf8')
      }
      entries.push({ ...meta, status: dryRun ? 'would-write' : 'written' })
      continue
    }

    const current = readFileSync(target.path, 'utf8')
    if (current === content) {
      entries.push({ ...meta, status: 'unchanged' })
      continue
    }

    if (dryRun) {
      entries.push({ ...meta, status: 'would-update' })
      continue
    }

    const backup = nextBackupPath(target.path)
    copyFileSync(target.path, backup)
    writeFileSync(target.path, content, 'utf8')
    entries.push({ ...meta, status: 'updated', backup })
  }

  return entries
}

const HELP = `Usage: node install-commands.mjs [options]

Install the explicit /init-mobile-game command for supported agents.

Options:
  --dry-run          Show what would be written; change nothing
  --home <dir>       Use <dir> as the home directory (default: your home)
  --agents <list>    Comma-separated agents, or "all" (default: all)
                     ${SUPPORTED_AGENTS.join(', ')}
  --project <dir>    Also install project-local copies under <dir>
  -h, --help         Show this help

Per-agent targets:
  opencode      ~/.config/opencode/commands/init-mobile-game.md
  claude-code   ~/.claude/commands/init-mobile-game.md
  gemini-cli    ~/.gemini/commands/init-mobile-game.toml
  copilot-cli   ~/.agents/skills/init-mobile-game/SKILL.md (invoked as /init-mobile-game)
  cursor        ~/.agents/skills/init-mobile-game/SKILL.md (invoked as /init-mobile-game)
  codex         ~/.agents/skills/init-mobile-game/SKILL.md (invoked as $init-mobile-game or /skills;
                Codex has no custom slash commands since 0.118.0)

Project-local copies (with --project <dir>):
  .opencode/commands/init-mobile-game.md
  .claude/commands/init-mobile-game.md
  .gemini/commands/init-mobile-game.toml
  .agents/skills/init-mobile-game/SKILL.md
`

function parseCliArgs(argv) {
  const options = {}
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--dry-run') options.dryRun = true
    else if (arg === '--help' || arg === '-h') options.help = true
    else if (arg === '--home' || arg === '--agents' || arg === '--project') {
      const value = argv[++i]
      if (!value) throw new Error(`${arg} requires a value`)
      options[arg.slice(2)] = value
    } else if (arg.startsWith('--home=')) options.home = arg.slice('--home='.length)
    else if (arg.startsWith('--agents=')) options.agents = arg.slice('--agents='.length)
    else if (arg.startsWith('--project=')) options.project = arg.slice('--project='.length)
    else throw new Error(`Unknown option: ${arg}`)
  }
  return options
}

function main() {
  try {
    const options = parseCliArgs(process.argv.slice(2))
    if (options.help) {
      process.stdout.write(HELP)
      return
    }
    const entries = installCommands(options)
    for (const entry of entries) {
      let line = `[${entry.status}] ${entry.path} (${entry.kind}; ${entry.agents.join(', ')})`
      if (entry.backup) line += ` — original saved to ${entry.backup}`
      if (entry.status === 'would-update') line += ' — existing file would be backed up before writing'
      console.log(line)
    }
    if (options.dryRun) console.log('Dry run: no files were written.')
  } catch (error) {
    console.error(`Error: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) main()
