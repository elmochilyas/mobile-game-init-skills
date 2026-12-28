// Tests the explicit `/init-mobile-game` trigger:
//   - skill descriptions in mobile-game-init and mobile-game-router trigger for
//     any game idea (including 3D, online, browser/web) and describe unsupported
//     handling as advice-only
//   - install-commands.mjs renders each agent's command format, plans the right
//     targets, installs idempotently with backups, supports --dry-run / --agents
//     / --home / --project, and stays in sync with .opencode/commands
//
// Run: node tests/test-command-install.mjs

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  COMMAND_NAME,
  SUPPORTED_AGENTS,
  WRAPPER_AGENTS,
  installCommands,
  normalizeAgents,
  planCommandTargets,
  renderClaudeCommand,
  renderExplicitSkillWrapper,
  renderGeminiCommand,
  renderOpenCodeCommand,
} from '../skills/mobile-game-init/install-commands.mjs'

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const INSTALLER = join(REPO_ROOT, 'skills/mobile-game-init/install-commands.mjs')

function readDescription(relPath) {
  const raw = readFileSync(join(REPO_ROOT, relPath), 'utf8').replace(/\r\n/g, '\n')
  const fm = raw.match(/^---\n([\s\S]*?)\n---/)
  assert.ok(fm, `${relPath}: has frontmatter`)
  const line = fm[1].split('\n').find((l) => l.startsWith('description:'))
  assert.ok(line, `${relPath}: has description`)
  const value = line.slice('description:'.length).trim()
  assert.ok(value.startsWith('"') && value.endsWith('"'), `${relPath}: description is a double-quoted single line`)
  return JSON.parse(value)
}

// --- Skill descriptions trigger for ANY game idea ---
for (const rel of ['skills/mobile-game-init/SKILL.md', 'router/SKILL.md']) {
  const desc = readDescription(rel)
  assert.ok(desc.length > 0 && desc.length <= 1024, `${rel}: description length ${desc.length} within 1024`)
  assert.match(desc, /any game/i, `${rel}: says ANY game`)
  assert.match(desc, /3D/, `${rel}: names 3D`)
  assert.match(desc, /online/i, `${rel}: names online`)
  assert.match(desc, /(browser|web)/i, `${rel}: names browser/web`)
  assert.match(desc, /before (writing code|any code|scaffolding)/i, `${rel}: says before writing code/scaffolding`)
  assert.match(desc, /unsupported/i, `${rel}: says unsupported ideas are handled`)
  assert.match(desc, /(advice|exit code 2)/i, `${rel}: says unsupported ideas get advice`)
  console.log(`[PASS] ${rel} description triggers for any idea (${desc.length}/1024 chars)`)
}

// --- Rendered command formats ---
{
  const opencode = renderOpenCodeCommand()
  assert.match(opencode, /^---\ndescription: ".+"\n---\n/, 'OpenCode command has description frontmatter')
  assert.ok(opencode.includes('$ARGUMENTS'), 'OpenCode command forwards $ARGUMENTS')
  assert.ok(opencode.includes('Load the `mobile-game-init` skill'), 'OpenCode command loads mobile-game-init')
  assert.ok(opencode.includes('do not write code, scaffold a project, or install anything yet'), 'OpenCode command is question-first')
  assert.ok(opencode.includes('never build a web substitute'), 'OpenCode command forbids substitute projects')

  const claude = renderClaudeCommand()
  assert.match(claude, /^---\ndescription: ".+"\nargument-hint: ".+"\n---\n/, 'Claude command has description + argument-hint')
  assert.ok(claude.includes('$ARGUMENTS'), 'Claude command forwards $ARGUMENTS')

  const gemini = renderGeminiCommand()
  assert.match(gemini, /^description = ".+"\nprompt = """\n/, 'Gemini command is TOML with description and prompt')
  assert.ok(gemini.includes('{{args}}'), 'Gemini command forwards {{args}}')
  assert.ok(gemini.trimEnd().endsWith('"""'), 'Gemini prompt triple-quote closes')

  const wrapper = renderExplicitSkillWrapper()
  const fm = wrapper.match(/^---\n([\s\S]*?)\n---\n/)
  assert.ok(fm, 'wrapper skill has frontmatter')
  assert.ok(fm[1].includes(`name: ${COMMAND_NAME}`), 'wrapper skill is named init-mobile-game')
  assert.ok(fm[1].includes('disable-model-invocation: true'), 'wrapper skill is explicit-invocation only')
  assert.ok(fm[1].includes('user-invocable: true'), 'wrapper skill is user-invocable')
  assert.ok(wrapper.includes('Load the `mobile-game-init` skill'), 'wrapper skill loads mobile-game-init')
  console.log('[PASS] rendered commands for OpenCode / Claude / Gemini / wrapper skill')
}

// --- Agent list normalization ---
{
  assert.deepEqual(normalizeAgents(undefined), SUPPORTED_AGENTS)
  assert.deepEqual(normalizeAgents('all'), SUPPORTED_AGENTS)
  assert.deepEqual(normalizeAgents('OpenCode, opencode ,claude-code'), ['opencode', 'claude-code'])
  assert.deepEqual(normalizeAgents(['gemini-cli', 'opencode']), ['gemini-cli', 'opencode'])
  assert.throws(() => normalizeAgents('windsurf'), /Unknown agent "windsurf"/)
  assert.throws(() => normalizeAgents(''), /No agents selected/)
  console.log('[PASS] normalizeAgents (all, dedupe, invalid rejected)')
}

// --- Plan targets for a fake home ---
const tmpRoot = mkdtempSync(join(tmpdir(), 'mgi-commands-'))
const home = join(tmpRoot, 'home')
mkdirSync(home, { recursive: true })
{
  const targets = planCommandTargets({ home, env: {} })
  const byKind = (kind) => targets.filter((t) => t.kind === kind)
  assert.equal(targets.length, 4, 'all agents -> 4 target files (wrapper shared by 3 agents)')
  assert.equal(byKind('opencode-command')[0].path, join(home, '.config', 'opencode', 'commands', 'init-mobile-game.md'))
  assert.equal(byKind('claude-command')[0].path, join(home, '.claude', 'commands', 'init-mobile-game.md'))
  assert.equal(byKind('gemini-command')[0].path, join(home, '.gemini', 'commands', 'init-mobile-game.toml'))
  const wrapper = byKind('explicit-skill-wrapper')[0]
  assert.equal(wrapper.path, join(home, '.agents', 'skills', 'init-mobile-game', 'SKILL.md'))
  assert.deepEqual(wrapper.agents, WRAPPER_AGENTS)

  const xdg = join(tmpRoot, 'xdg')
  const claudeDir = join(tmpRoot, 'claude-cfg')
  const overridden = planCommandTargets({ home, env: { XDG_CONFIG_HOME: xdg, CLAUDE_CONFIG_DIR: claudeDir }, agents: 'opencode,claude-code' })
  assert.equal(overridden.find((t) => t.kind === 'opencode-command').path, join(xdg, 'opencode', 'commands', 'init-mobile-game.md'))
  assert.equal(overridden.find((t) => t.kind === 'claude-command').path, join(claudeDir, 'commands', 'init-mobile-game.md'))

  const project = join(tmpRoot, 'proj')
  const withProject = planCommandTargets({ home, env: {}, project })
  assert.equal(withProject.length, 8, 'project-local adds 4 files')
  assert.ok(withProject.some((t) => t.path === join(project, '.opencode', 'commands', 'init-mobile-game.md')))
  assert.ok(withProject.some((t) => t.path === join(project, '.claude', 'commands', 'init-mobile-game.md')))
  assert.ok(withProject.some((t) => t.path === join(project, '.gemini', 'commands', 'init-mobile-game.toml')))
  assert.ok(withProject.some((t) => t.path === join(project, '.agents', 'skills', 'init-mobile-game', 'SKILL.md')))

  const filtered = planCommandTargets({ home, env: {}, agents: 'opencode' })
  assert.equal(filtered.length, 1)
  console.log('[PASS] planCommandTargets paths, env overrides, project-local copies, filtering')
}

// --- Install idempotency, backups, dry run ---
{
  const first = installCommands({ home, env: {} })
  assert.equal(first.length, 4)
  assert.deepEqual(first.map((e) => e.status), ['written', 'written', 'written', 'written'])
  for (const e of first) assert.ok(existsSync(e.path), `${e.path} created`)

  const second = installCommands({ home, env: {} })
  assert.deepEqual(second.map((e) => e.status), ['unchanged', 'unchanged', 'unchanged', 'unchanged'], 'second run changes nothing')
  console.log('[PASS] install is idempotent (second run leaves all files unchanged)')

  const opencodePath = join(home, '.config', 'opencode', 'commands', 'init-mobile-game.md')
  writeFileSync(opencodePath, 'user custom command\n', 'utf8')
  const third = installCommands({ home, env: {}, agents: 'opencode' })
  assert.equal(third[0].status, 'updated')
  assert.equal(third[0].backup, `${opencodePath}.bak`)
  assert.equal(readFileSync(`${opencodePath}.bak`, 'utf8'), 'user custom command\n', 'backup preserves old content')
  assert.equal(readFileSync(opencodePath, 'utf8'), renderOpenCodeCommand(), 'file replaced with rendered command')

  writeFileSync(opencodePath, 'second custom command\n', 'utf8')
  const fourth = installCommands({ home, env: {}, agents: 'opencode' })
  assert.equal(fourth[0].backup, `${opencodePath}.bak.1`, 'second backup gets unique suffix')
  assert.equal(readFileSync(`${opencodePath}.bak.1`, 'utf8'), 'second custom command\n')
  console.log('[PASS] conflicting files are backed up (.bak, .bak.1) before updating')
}

{
  const dryHome = join(tmpRoot, 'dry-home')
  const entries = installCommands({ home: dryHome, env: {}, dryRun: true })
  assert.deepEqual(entries.map((e) => e.status), ['would-write', 'would-write', 'would-write', 'would-write'])
  for (const e of entries) assert.ok(!existsSync(e.path), `dry run must not create ${e.path}`)
  assert.ok(!existsSync(dryHome), 'dry run must not create the home directory')

  const realHome = join(tmpRoot, 'dry-existing')
  installCommands({ home: realHome, env: {}, agents: 'opencode' })
  const opencodePath = join(realHome, '.config', 'opencode', 'commands', 'init-mobile-game.md')
  writeFileSync(opencodePath, 'existing custom\n', 'utf8')
  const preview = installCommands({ home: realHome, env: {}, agents: 'opencode', dryRun: true })
  assert.equal(preview[0].status, 'would-update')
  assert.equal(readFileSync(opencodePath, 'utf8'), 'existing custom\n', 'dry run leaves existing file untouched')
  assert.deepEqual(readdirSync(dirname(opencodePath)).filter((f) => f.includes('.bak')), [], 'dry run creates no backup')
  console.log('[PASS] dry run writes nothing, creates no backups, reports would-write/would-update')
}

// --- CLI behavior ---
{
  const cliHome = join(tmpRoot, 'cli-home')
  const help = spawnSync(process.execPath, [INSTALLER, '--help'], { encoding: 'utf8' })
  assert.equal(help.status, 0)
  assert.ok(help.stdout.includes('Usage: node install-commands.mjs'))
  assert.ok(help.stdout.includes('--dry-run') && help.stdout.includes('--project'))

  const dry = spawnSync(process.execPath, [INSTALLER, '--home', cliHome, '--agents', 'opencode,gemini-cli', '--dry-run'], { encoding: 'utf8' })
  assert.equal(dry.status, 0, dry.stderr)
  assert.ok(dry.stdout.includes('[would-write]'))
  assert.ok(dry.stdout.includes('Dry run: no files were written.'))
  assert.ok(!existsSync(cliHome), 'CLI dry run creates nothing')

  const install = spawnSync(process.execPath, [INSTALLER, '--home', cliHome, '--agents', 'opencode,gemini-cli'], { encoding: 'utf8' })
  assert.equal(install.status, 0, install.stderr)
  assert.ok(existsSync(join(cliHome, '.config', 'opencode', 'commands', 'init-mobile-game.md')))
  assert.ok(existsSync(join(cliHome, '.gemini', 'commands', 'init-mobile-game.toml')))
  assert.ok(!existsSync(join(cliHome, '.claude')), 'unselected agent is not installed')

  const again = spawnSync(process.execPath, [INSTALLER, '--home', cliHome, '--agents', 'opencode'], { encoding: 'utf8' })
  assert.equal(again.status, 0)
  assert.ok(again.stdout.includes('[unchanged]'))

  const bad = spawnSync(process.execPath, [INSTALLER, '--home', cliHome, '--agents', 'windsurf'], { encoding: 'utf8' })
  assert.equal(bad.status, 1, 'unknown agent exits non-zero')
  assert.ok(bad.stderr.includes('Unknown agent "windsurf"'))

  const missingValue = spawnSync(process.execPath, [INSTALLER, '--home'], { encoding: 'utf8' })
  assert.equal(missingValue.status, 1)
  assert.ok(missingValue.stderr.includes('--home requires a value'))
  console.log('[PASS] CLI help, dry-run, filtered install, unchanged, invalid arguments')
}

// --- Repo's project-local OpenCode command stays in sync with the installer ---
{
  const onDisk = readFileSync(join(REPO_ROOT, '.opencode/commands/init-mobile-game.md'), 'utf8').replace(/\r\n/g, '\n')
  assert.equal(onDisk, renderOpenCodeCommand(), '.opencode/commands/init-mobile-game.md must match install-commands.mjs output')
  console.log('[PASS] .opencode/commands/init-mobile-game.md matches installer template (no drift)')
}

rmSync(tmpRoot, { recursive: true, force: true })
console.log('\nALL TESTS PASSED')
