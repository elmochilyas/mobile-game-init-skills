// Tests for per-agent Godot MCP setup (no network, no Godot, no agents installed needed):
//
//   - Every selected agent gets its own project-level config written by setup.mjs
//   - Merge preserves unrelated servers/settings/rules
//   - Backups are exact bytes, one per change; repeated runs are idempotent
//   - Invalid JSON/TOML throws before writing anything
//   - CLI guards: unknown --agent, --uninstall needs --project, dry-run writes nothing
//   - Skill copies go into each agent's project skill folder (not symlinks)
//   - Cursor MCP is skipped (no config written)
//   - Uninstall restores backups and removes only setup-added files/skills
//
// Run: node tests/test-godot-mcp-agents.mjs

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  configureProjectAgents,
  loadAgentRegistry,
  loadGodotMcpRecord,
  planProjectChanges,
  uninstallProjectAgents,
} from '../skills/mobile-godot/scripts/lib.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..')
const SETUP = join(ROOT, 'skills/mobile-godot/scripts/setup.mjs')
const record = loadGodotMcpRecord()
const agentsMeta = loadAgentRegistry()
const readOnly = record.permissionPolicy.readOnly
const nonReadOnly = record.permissionPolicy.requireConfirmation.concat(record.permissionPolicy.unclassified || [])

// All 170 tools are readOnly + requireConfirmation + unclassified
assert.equal(readOnly.length + nonReadOnly.length, record.toolModes.full.tools)

function fakeInstall() {
  const temp = mkdtempSync(join(tmpdir(), 'godot-mcp-agent-install-'))
  const pkg = join(temp, 'fake-server')
  const entry = join(pkg, 'build', 'index.js')
  mkdirSync(join(pkg, 'build'), { recursive: true })
  writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name: 'fake-godot-mcp', version: record.version }))
  writeFileSync(entry, '// fake server entrypoint\n')
  const godot = join(temp, 'godot.exe')
  writeFileSync(godot, 'fake\n')
  return { install: { nodePath: process.execPath, entrypoint: entry }, godotPath: godot, temp }
}

function freshProject(temp) {
  const project = join(temp, 'fresh-game')
  mkdirSync(project)
  writeFileSync(join(project, 'project.godot'), 'config_version=5\n\n[application]\n\nconfig/name="agent test"\n')
  return project
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}

function perms(config) {
  return Array.isArray(config.permissions) ? config.permissions : []
}

// OpenCode permission rules use last-match-wins order.
function configEffect(permissions, action) {
  let effect = 'ask'
  for (const rule of permissions) {
    if (rule && typeof rule.action === 'string' && (rule.action === action || rule.action === 'godot_*')) effect = rule.effect
  }
  return effect
}

function claudeEffect(permissions, action) {
  for (const effect of ['deny', 'ask', 'allow']) {
    const rules = Array.isArray(permissions[effect]) ? permissions[effect] : []
    for (const rule of rules) {
      if (typeof rule !== 'string') continue
      if (rule === action) return effect
      const escaped = String(rule).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')
      if (new RegExp(`^${escaped}$`).test(action)) return effect
    }
  }
  return 'default'
}

function entryStatuses(plan) {
  return plan.entries.map((e) => e.status)
}

function findEntry(plan, pathEndsWith) {
  const suffix = pathEndsWith.split('/').join(sep)
  return plan.entries.find((e) => e.path.endsWith(suffix))
}

// ---------------------------------------------------------------------------
// 1. OpenCode: opencode.json
// ---------------------------------------------------------------------------
{
  const { install, godotPath, temp } = fakeInstall()
  const project = freshProject(temp)
  const result = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['opencode'] })
  assert.equal(findEntry(result, 'opencode.json').status, 'create', 'first OpenCode run creates opencode.json')
  const config = readJson(join(project, 'opencode.json'))
  assert.equal(config.mcp.servers.godot.type, 'local')
  assert.equal(config.mcp.servers.godot.command[0], process.execPath)
  assert.equal(config.mcp.servers.godot.command[1], install.entrypoint)
  assert.equal(config.mcp.servers.godot.environment.GODOT_PATH, godotPath)
  assert.equal(config.mcp.servers.godot.environment.GODOT_MCP_TOOL_MODE, 'full')
  assert.equal(config.mcp.servers.godot.environment.GODOT_MCP_ALLOWED_DIRS, project)

  const p = perms(config)
  for (const tool of readOnly) {
    assert.equal(configEffect(p, `godot_${tool}`), 'allow', `opencode: ${tool} allowed`)
  }
  for (const tool of nonReadOnly) {
    assert.equal(configEffect(p, `godot_${tool}`), 'ask', `opencode: ${tool} asks`)
  }
  assert.equal(configEffect(p, 'godot_*'), 'ask')
  assert.equal(configEffect(p, 'godot_game_eval'), 'ask')
  assert.equal(findEntry(result, 'opencode.json').backupPath, null, 'fresh project: no backup')

  // Idempotent second run: no change, no second backup
  const second = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['opencode'] })
  assert.equal(findEntry(second, 'opencode.json').status, 'unchanged', 'second OpenCode run is a no-op')
  assert.equal(readdirSync(project).filter((f) => f.startsWith('opencode.json.bak')).length, 0)

  // Existing unrelated config + unsafe old godot rule: merge preserves, replaces godot rules, backs up exact bytes
  const existingPath = join(project, 'opencode.json')
  const original = {
    $schema: 'https://opencode.ai/config.json',
    theme: 'keep-me',
    mcp: { servers: { other: { type: 'local', command: ['other-exe'] }, godot: { type: 'local', command: ['old', 'old.js'] } } },
    permissions: [
      { action: 'shell', resource: 'git status *', effect: 'allow' },
      { action: 'godot_delete_file', resource: '*', effect: 'allow' },
      { action: 'godot_custom_rule', resource: '*', effect: 'deny' },
    ],
  }
  const originalText = `${JSON.stringify(original, null, 4)}\n`
  writeFileSync(existingPath, originalText)
  const fixed = new Date(2027, 0, 2, 3, 4, 5)
  const mergedResult = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['opencode'], now: fixed })
  assert.equal(findEntry(mergedResult, 'opencode.json').status, 'update')
  assert.equal(findEntry(mergedResult, 'opencode.json').backupPath, `${existingPath}.bak-20270102-030405`, 'backup path deterministic')
  assert.equal(readFileSync(findEntry(mergedResult, 'opencode.json').backupPath, 'utf8'), originalText, 'backup keeps exact previous bytes')
  const merged = readJson(existingPath)
  assert.equal(merged.theme, 'keep-me')
  assert.deepEqual(merged.mcp.servers.other, original.mcp.servers.other, 'unrelated server kept')
  assert.equal(merged.mcp.servers.godot.command[0], process.execPath, 'godot server replaced')
  assert.ok(merged.permissions.some((r) => r.action === 'shell' && r.effect === 'allow'), 'unrelated permission kept')
  assert.ok(!merged.permissions.some((r) => r.action === 'godot_custom_rule'), 'old godot rule replaced')
  assert.equal(configEffect(merged.permissions, 'godot_delete_file'), 'ask', 'old allow replaced with ask')
  assert.equal(configEffect(merged.permissions, 'godot_game_eval'), 'ask')

  // Running again changes nothing and adds no second backup
  const afterMerge = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['opencode'], now: fixed })
  assert.equal(findEntry(afterMerge, 'opencode.json').status, 'unchanged')
  assert.equal(readdirSync(project).filter((f) => f.startsWith('opencode.json.bak')).length, 1)

  // Invalid JSON throws before writing
  const bad = join(temp, 'bad-game')
  mkdirSync(bad)
  writeFileSync(join(bad, 'opencode.json'), '{ not json')
  assert.throws(() => configureProjectAgents({ projectDir: bad, install, godotPath, record, agents: ['opencode'] }), /not valid JSON/)
  assert.equal(readFileSync(join(bad, 'opencode.json'), 'utf8'), '{ not json')

  rmSync(temp, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// 2. Claude Code: .mcp.json + .claude/settings.json
// ---------------------------------------------------------------------------
{
  const { install, godotPath, temp } = fakeInstall()
  const project = freshProject(temp)
  const result = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['claude-code'] })
  assert.equal(findEntry(result, '.mcp.json').status, 'create')
  assert.equal(findEntry(result, '.claude/settings.json').status, 'create')

  const mcp = readJson(join(project, '.mcp.json'))
  const entry = mcp.mcpServers.godot
  assert.equal(entry.type, 'stdio')
  assert.equal(typeof entry.command, 'string')
  assert.equal(entry.args[0], install.entrypoint)
  assert.equal(entry.env.GODOT_PATH, godotPath)
  assert.equal(entry.env.GODOT_MCP_TOOL_MODE, 'full')
  assert.equal(entry.env.GODOT_MCP_ALLOWED_DIRS, project)
  assert.equal(Array.isArray(entry.tools), false, 'claude-only: no tools allowlist in shared .mcp.json')

  const settings = readJson(join(project, '.claude', 'settings.json'))
  const perms = settings.permissions
  assert.ok(perms, 'claude settings has permissions')
  for (const tool of readOnly) {
    assert.equal(claudeEffect(perms, `mcp__godot__${tool}`), 'allow', `claude: ${tool} allow`)
  }
  for (const tool of nonReadOnly) {
    assert.equal(claudeEffect(perms, `mcp__godot__${tool}`), 'ask', `claude: ${tool} ask`)
  }
  assert.ok(Array.isArray(settings.enabledMcpjsonServers) && settings.enabledMcpjsonServers.includes('godot'), 'godot approved in enabledMcpjsonServers')
  assert.ok(!Array.isArray(settings.disabledMcpjsonServers) || !settings.disabledMcpjsonServers.includes('godot'), 'godot not disabled')

  // Idempotent
  const second = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['claude-code'] })
  assert.equal(findEntry(second, '.claude/settings.json').status, 'unchanged')
  assert.equal(readdirSync(join(project, '.claude')).filter((f) => f.startsWith('settings.json.bak')).length, 0)

  rmSync(temp, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// 3. Codex: .codex/config.toml
// ---------------------------------------------------------------------------
{
  const { install, godotPath, temp } = fakeInstall()
  const project = freshProject(temp)
  const result = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['codex'] })
  assert.equal(findEntry(result, '.codex/config.toml').status, 'create')
  const toml = readFileSync(join(project, '.codex', 'config.toml'), 'utf8')
  assert.ok(toml.includes('[mcp_servers.godot]'), 'codex: has [mcp_servers.godot]')
  assert.ok(toml.includes(`command = ${JSON.stringify(process.execPath)}`), 'codex: command is the node executable')
  assert.ok(toml.includes(`args = ${JSON.stringify([install.entrypoint])}`), 'codex: args is the entrypoint')
  assert.ok(toml.includes('default_tools_approval_mode = "prompt"'))
  assert.ok(toml.includes(`cwd = ${JSON.stringify(project)}`))
  for (const tool of readOnly) {
    assert.ok(toml.includes(`[mcp_servers.godot.tools.${tool}]`) && toml.includes('approval_mode = "approve"'), `codex: ${tool} approved`)
  }
  assert.ok(!toml.includes('[mcp_servers.godot.tools.game_eval]'), 'codex: game_eval not explicitly approved')

  rmSync(temp, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// 4. Gemini CLI: .gemini/settings.json
// ---------------------------------------------------------------------------
{
  const { install, godotPath, temp } = fakeInstall()
  const project = freshProject(temp)
  const result = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['gemini-cli'] })
  assert.equal(findEntry(result, '.gemini/settings.json').status, 'create')
  const settings = readJson(join(project, '.gemini', 'settings.json'))
  const entry = settings.mcpServers.godot
  assert.equal(entry.command, process.execPath)
  assert.equal(entry.args[0], install.entrypoint)
  assert.equal(entry.cwd, project)
  assert.equal(entry.trust, false)
  assert.deepEqual(entry.includeTools, readOnly)
  assert.ok(!entry.excludeTools || !entry.excludeTools.some((t) => readOnly.includes(t)))
  assert.ok(!entry.includeTools.some((t) => !readOnly.includes(t)), 'gemini: only read-only tools included')

  rmSync(temp, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// 5. Copilot CLI / VS Code: shared .mcp.json with tools allowlist
// ---------------------------------------------------------------------------
{
  const { install, godotPath, temp } = fakeInstall()
  const project = freshProject(temp)
  const result = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['copilot-cli', 'vscode'] })
  assert.equal(findEntry(result, '.mcp.json').status, 'create')
  const mcp = readJson(join(project, '.mcp.json'))
  const entry = mcp.mcpServers.godot
  assert.equal(entry.type, 'stdio')
  assert.deepEqual(entry.tools, readOnly, 'copilot/vscode: tools allowlist is exactly the read-only tools')
  assert.ok(!entry.tools.some((t) => !readOnly.includes(t)))
  assert.ok(!entry.tools.includes('game_eval'))
  assert.ok(!entry.tools.includes('run_project'))
  assert.equal(entry.env.GODOT_PATH, godotPath)
  assert.equal(entry.env.GODOT_MCP_ALLOWED_DIRS, project)

  rmSync(temp, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// 6. Antigravity: .agents/mcp_config.json
// ---------------------------------------------------------------------------
{
  const { install, godotPath, temp } = fakeInstall()
  const project = freshProject(temp)
  const result = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['antigravity'] })
  assert.equal(findEntry(result, '.agents/mcp_config.json').status, 'create')
  const config = readJson(join(project, '.agents', 'mcp_config.json'))
  const entry = config.mcpServers.godot
  assert.equal(entry.command, process.execPath)
  assert.equal(entry.args[0], install.entrypoint)
  assert.equal(entry.cwd, project)
  assert.equal(entry.disabled, false)
  assert.deepEqual(entry.enabledTools, readOnly, 'antigravity: enabledTools is exactly read-only')
  assert.ok(!entry.enabledTools.includes('game_eval'))

  rmSync(temp, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// 7. Cursor: MCP skipped, no config written
// ---------------------------------------------------------------------------
{
  const { install, godotPath, temp } = fakeInstall()
  const project = freshProject(temp)
  const result = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['cursor'] })
  assert.equal(result.skipped.length, 1)
  assert.equal(result.skipped[0].agent, 'cursor')
  assert.equal(existsSync(join(project, '.cursor')), false, 'cursor: no .cursor folder created')
  assert.equal(existsSync(join(project, '.mcp.json')), false, 'cursor: no .mcp.json')

  rmSync(temp, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// 8. Skill copies into each agent's project skill folder (not symlinks)
// ---------------------------------------------------------------------------
{
  const { install, godotPath, temp } = fakeInstall()
  const project = freshProject(temp)
  const result = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['opencode', 'claude-code', 'antigravity'] })
  for (const [dir, agent] of [['.opencode/skills', 'opencode'], ['.claude/skills', 'claude-code'], ['.agents/skills', 'antigravity']]) {
    const skill = join(project, dir, 'mobile-godot')
    const entry = findEntry(result, join(dir, 'mobile-godot'))
    assert.ok(existsSync(skill), `${agent}: skill folder copied`)
    assert.ok(existsSync(join(skill, '.mobile-game-init-skill.json')), `${agent}: marker file present`)
    const marker = readJson(join(skill, '.mobile-game-init-skill.json'))
    assert.equal(marker.managedBy, 'mobile-game-init-skills')
    assert.equal(marker.skill, 'mobile-godot')
    assert.ok(existsSync(join(skill, 'SKILL.md')), `${agent}: SKILL.md present`)
  }

  // Idempotent: unchanged skill, no rewrite
  const second = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['opencode', 'claude-code', 'antigravity'] })
  for (const dir of ['.opencode/skills/mobile-godot', '.claude/skills/mobile-godot', '.agents/skills/mobile-godot']) {
    assert.equal(findEntry(second, join(dir)).status, 'unchanged', `skill ${dir} unchanged on second run`)
  }

  rmSync(temp, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// 9. --all selects every agent including cursor (skipped)
// ---------------------------------------------------------------------------
{
  const { install, godotPath, temp } = fakeInstall()
  const project = freshProject(temp)
  const result = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: Object.keys(agentsMeta) })
  const configured = result.entries.filter((e) => e.kind !== 'skill').map((e) => e.path)
  const endsWith = (p, suffix) => p.endsWith(suffix.split('/').join(sep))
  assert.ok(!configured.some((p) => p.includes('.cursor')), 'cursor: no config even under --all')
  assert.ok(configured.some((p) => endsWith(p, 'opencode.json')))
  assert.ok(configured.some((p) => endsWith(p, '.mcp.json')))
  assert.ok(configured.some((p) => endsWith(p, '.codex/config.toml')))
  assert.ok(configured.some((p) => endsWith(p, '.gemini/settings.json')))
  assert.ok(configured.some((p) => endsWith(p, '.agents/mcp_config.json')))
  assert.ok(configured.some((p) => endsWith(p, '.claude/settings.json')))

  rmSync(temp, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// 10. Uninstall restores backups and removes only setup-added files/skills
// ---------------------------------------------------------------------------
{
  const { install, godotPath, temp } = fakeInstall()
  const project = freshProject(temp)
  const originalText = '{ "theme": "keep-me", "mcp": { "servers": {} }, "permissions": [] }\n'
  writeFileSync(join(project, 'opencode.json'), originalText)
  const configured = configureProjectAgents({ projectDir: project, install, godotPath, record, agents: ['opencode', 'claude-code'] })
  const backupEntry = findEntry(configured, 'opencode.json')
  assert.ok(backupEntry.backupPath && existsSync(backupEntry.backupPath), 'backup exists before uninstall')

  const uninstalled = uninstallProjectAgents({ projectDir: project, record, agents: Object.keys(agentsMeta) })
  const after = readJson(join(project, 'opencode.json'))
  assert.equal(after.theme, 'keep-me', 'uninstall keeps unrelated theme')
  assert.equal(Object.keys(after.mcp || {}).length, 0, 'uninstall removes godot server from mcp.servers (container pruned when empty)')
  assert.equal(Object.keys(after.permissions || {}).length, 0, 'uninstall removes godot permission rules (container pruned when empty)')
  assert.ok(existsSync(findEntry(configured, 'opencode.json').backupPath), 'uninstall keeps the pre-uninstall backup as a safety copy')
  assert.equal(existsSync(join(project, '.claude', 'settings.json')), false, 'uninstall removes claude settings (only godot was there)')
  assert.equal(existsSync(join(project, '.mcp.json')), false, 'uninstall removes shared .mcp.json (only godot was there)')
  assert.equal(existsSync(join(project, '.opencode', 'skills', 'mobile-godot')), false, 'uninstall removes opencode skill copy')
  assert.equal(existsSync(join(project, '.claude', 'skills', 'mobile-godot')), false, 'uninstall removes claude skill copy')

  rmSync(temp, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// 11. Dry-run writes nothing
// ---------------------------------------------------------------------------
{
  const { install, godotPath, temp } = fakeInstall()
  const project = freshProject(temp)
  const plan = planProjectChanges({ projectDir: project, install, godotPath, record, agents: ['opencode', 'claude-code'], dryRun: true })
  assert.equal(existsSync(join(project, 'opencode.json')), false, 'dry-run: no opencode.json')
  assert.equal(existsSync(join(project, '.claude')), false, 'dry-run: no .claude')
  assert.ok(plan.entries.some((e) => e.status === 'create'), 'dry-run plans creates')

  rmSync(temp, { recursive: true, force: true })
}

// ---------------------------------------------------------------------------
// 12. CLI guards (spawn setup.mjs)
// ---------------------------------------------------------------------------
{
  // --agent is validated only when --project is given (setup validates project first).
  const guardProject = mkdtempSync(join(tmpdir(), 'godot-mcp-guard-'))
  const fakeGodot = join(guardProject, 'godot.exe')
  writeFileSync(fakeGodot, 'fake\n')

  const unknown = spawnSync(process.execPath, [SETUP, '--project', guardProject, '--godot', fakeGodot, '--agent', 'nope'], { encoding: 'utf8' })
  assert.equal(unknown.status, 1)
  assert.match(unknown.stderr, /Unknown agent/)

  const noProj = spawnSync(process.execPath, [SETUP, '--uninstall'], { encoding: 'utf8' })
  assert.equal(noProj.status, 1)
  assert.match(noProj.stderr, /--project <folder> is required with --uninstall/)

  const compact = spawnSync(process.execPath, [SETUP, '--mode', 'compact'], { encoding: 'utf8' })
  assert.equal(compact.status, 1)
  assert.match(compact.stderr, /compact mode only exposes godot_call/i)

  rmSync(guardProject, { recursive: true, force: true })
}

console.log('PASS godot MCP multi-agent tests (config per agent, merge, backup, idempotency, skill copy, cursor skip, uninstall, CLI guards)')
