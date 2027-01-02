// Tests for the Godot MCP integration (no network, no Godot, no OpenCode needed):
//   - registry pins the official v3.5.0 tarball hash, licence, source and permission policy
//   - mobile-godot skill says command line = create/build/export/test/deploy, MCP = scenes/nodes/scripts/run/errors
//   - allowed-dir guard rejects home, Desktop, roots and ancestors
//   - full mode permissions: read-only allow; game_eval + every delete/overwrite ask; other mutations ask
//   - compact mode cannot express per-tool rules (so setup/doctor refuse it)
//   - project config: one godot entry, project-only allowed dir, merge preserves unrelated config,
//     existing opencode.json is backed up before being changed, repeated runs are idempotent
//   - setup and doctor CLI exit codes and messages for bad input
//
// Run: node tests/test-godot-mcp.mjs

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  REPO_ROOT,
  buildGodotPermissionRules,
  buildGodotServerEntry,
  canonicalPath,
  configureProject,
  effectivePermission,
  forbiddenAllowedDirReason,
  loadGodotMcpRecord,
  mergeOpenCodeConfig,
  samePath,
  splitAllowedDirs,
} from '../skills/mobile-godot/scripts/lib.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..')
const SETUP = join(ROOT, 'skills/mobile-godot/scripts/setup.mjs')
const DOCTOR = join(ROOT, 'skills/mobile-godot/scripts/doctor.mjs')
const SKILL = join(ROOT, 'skills/mobile-godot/SKILL.md')
const record = loadGodotMcpRecord()

// --- registry pins ---
assert.equal(record.id, 'godot-mcp')
assert.equal(record.name, 'tugcantopaloglu/godot-mcp')
assert.equal(record.version, '3.5.0')
assert.equal(record.licence, 'MIT')
assert.equal(record.source, 'https://github.com/tugcantopaloglu/godot-mcp/tree/v3.5.0')
assert.equal(record.sourceCommit, 'ec345ca0dfb19533776ffb91495c17bc89269c73')
assert.equal(record.download.url, 'https://github.com/tugcantopaloglu/godot-mcp/releases/download/v3.5.0/tugcantopaloglu-godot-mcp-3.5.0.tgz')
assert.equal(record.download.sha256, '7dff40355454b5358b71fac28b57b6c93317dd048e85a114f5a185858969dc0b')
assert.equal(record.download.size, 203594)
assert.equal(record.install.ignoreScripts, true)
assert.match(record.install.note, /prepare/)
assert.equal(record.selectedToolMode, 'full')
assert.equal(record.toolModes.full.tools, 170)
assert.equal(record.toolModes.compact.tools, 2)

// --- skill ---
const skillText = readFileSync(SKILL, 'utf8').replace(/\r\n/g, '\n')
const fm = skillText.match(/^---\n([\s\S]*?)\n---/)
assert.ok(fm, 'mobile-godot skill has frontmatter')
const nameLine = fm[1].split('\n').find((line) => line.startsWith('name:'))
assert.equal(nameLine.slice('name:'.length).trim(), 'mobile-godot')
const descLine = fm[1].split('\n').find((line) => line.startsWith('description:'))
assert.ok(descLine, 'mobile-godot skill has description')
const desc = JSON.parse(descLine.slice('description:'.length).trim())
assert.ok(desc.length > 0 && desc.length <= 1024)
for (const word of ['Godot', 'command line', 'scenes', 'nodes', 'scripts', 'errors']) {
  assert.match(desc, new RegExp(word, 'i'), `description names ${word}`)
}
for (const word of ['create', 'build', 'export', 'test', 'deploy']) {
  assert.match(skillText, new RegExp(word, 'i'), `skill covers ${word}`)
}
for (const phrase of ['setup.mjs', 'doctor.mjs', 'GODOT_MCP_ALLOWED_DIRS', 'game_eval', '--export-debug Android', 'adb']) {
  assert.ok(skillText.includes(phrase), `skill mentions ${phrase}`)
}
assert.match(skillText, /full tool mode|full mode/i)
assert.match(skillText, /without (it|the MCP)|without MCP/i)

// --- allowed-dir guard ---
assert.match(String(forbiddenAllowedDirReason(homedir())), /home folder/)
assert.match(String(forbiddenAllowedDirReason(join(homedir(), 'Desktop'))), /Desktop/)
assert.ok(forbiddenAllowedDirReason(dirname(homedir())), 'parent of home is rejected')
assert.ok(forbiddenAllowedDirReason(resolve('/')), 'filesystem root is rejected')
const safeDir = mkdtempSync(join(tmpdir(), 'godot-mcp-safe-'))
try {
  assert.equal(forbiddenAllowedDirReason(safeDir), null, 'dedicated temp project folder is allowed')
} finally {
  rmSync(safeDir, { recursive: true, force: true })
}
assert.equal(splitAllowedDirs('C:\\a;D:\\b', 'win32').length, 2)
assert.equal(splitAllowedDirs('C:\\a,D:\\b', 'win32').length, 2)
assert.equal(splitAllowedDirs('/a:/b', 'linux').length, 2)
assert.equal(splitAllowedDirs('C:\\a;D:\\b', 'win32')[0], 'C:\\a')

// --- permissions: full mode ---
const rules = buildGodotPermissionRules(record, 'full')
assert.equal(rules.length, 1 + record.permissionPolicy.readOnly.length + record.permissionPolicy.requireConfirmation.length)
assert.equal(effectivePermission(rules, 'godot_game_eval'), 'ask', 'game_eval asks')
for (const tool of record.permissionPolicy.requireConfirmation) {
  assert.equal(effectivePermission(rules, `godot_${tool}`), 'ask', `${tool} asks`)
}
for (const tool of record.permissionPolicy.readOnly) {
  assert.equal(effectivePermission(rules, `godot_${tool}`), 'allow', `${tool} is read-only allow`)
}
for (const tool of ['run_project', 'stop_project', 'add_node', 'create_script', 'export_project', 'unclassified_future_tool']) {
  assert.equal(effectivePermission(rules, `godot_${tool}`), 'ask', `${tool} asks because it is not read-only`)
}
assert.equal(effectivePermission(rules, 'godot_*'), 'ask')
assert.equal(effectivePermission(rules, 'godot_game_eval', '*', 'win32'), 'ask', 'case-insensitive on Windows')
assert.equal(effectivePermission(rules, 'GODOT_GAME_EVAL', '*', 'win32'), 'ask')
for (const tool of ['game_eval', 'delete_file', 'write_file', 'save_scene', 'modify_scene_node', 'remove_scene_node', 'create_scene', 'batch_scene_operations', 'editor_edit']) {
  assert.ok(record.permissionPolicy.requireConfirmation.includes(tool), `${tool} is explicitly in requireConfirmation`)
}
const overlap = record.permissionPolicy.readOnly.filter((tool) => record.permissionPolicy.requireConfirmation.includes(tool))
assert.deepEqual(overlap, [], 'no tool is both read-only and confirmation-required')
assert.equal(effectivePermission([], 'godot_read_file'), 'ask', 'no matching rule defaults to ask')

// --- compact mode: per-tool rules cannot work ---
const compactRules = buildGodotPermissionRules(record, 'compact')
assert.equal(effectivePermission(compactRules, 'godot_godot_catalog'), 'allow')
assert.equal(effectivePermission(compactRules, 'godot_godot_call'), 'ask', 'every compact call would ask')
assert.ok(!compactRules.some((rule) => rule.action === 'godot_game_eval'), 'compact config has no per-operation game_eval rule')
// In compact mode the exposed tools are godot_catalog and godot_call, whose OpenCode actions are
// godot_godot_catalog and godot_godot_call. A rule for godot_game_eval matches neither.
assert.equal(effectivePermission([{ action: 'godot_game_eval', resource: '*', effect: 'deny' }], 'godot_godot_call'), 'ask', 'a godot_game_eval rule does not match the compact godot_call tool (falls back to default ask)')
assert.ok(!rules.some((rule) => rule.action === 'godot_godot_call'), 'full-mode rules do not name the compact routing tool')

// --- config entry and merge ---
const temp = mkdtempSync(join(tmpdir(), 'godot-mcp-test-'))
try {
  const fakePkg = join(temp, 'fake-server')
  const fakeEntry = join(fakePkg, 'build', 'index.js')
  const fakeGodot = join(temp, 'godot.exe')
  mkdirSync(join(fakePkg, 'build'), { recursive: true })
  writeFileSync(join(fakePkg, 'package.json'), JSON.stringify({ name: 'fake-godot-mcp', version: '3.5.0' }))
  writeFileSync(fakeEntry, '// fake\n')
  writeFileSync(fakeGodot, 'fake\n')
  const install = { nodePath: process.execPath, entrypoint: fakeEntry }

  const fresh = join(temp, 'fresh-game')
  mkdirSync(fresh)
  const entry = buildGodotServerEntry({
    nodePath: process.execPath,
    entrypoint: fakeEntry,
    godotPath: fakeGodot,
    allowedDir: fresh,
  })
  assert.equal(entry.type, 'local')
  assert.deepEqual(entry.command, [process.execPath, fakeEntry])
  assert.ok(samePath(entry.environment.GODOT_MCP_ALLOWED_DIRS, fresh))
  assert.equal(entry.environment.GODOT_PATH, fakeGodot)
  assert.equal(entry.environment.GODOT_MCP_TOOL_MODE, 'full')
  assert.equal(splitAllowedDirs(entry.environment.GODOT_MCP_ALLOWED_DIRS).length, 1, 'exactly one allowed dir')

  // Fresh project: creates opencode.json, no backup needed.
  const first = configureProject({ projectDir: fresh, install, godotPath: fakeGodot, record })
  assert.equal(first.changed, true)
  assert.equal(first.backupPath, null)
  const freshConfig = JSON.parse(readFileSync(first.configPath, 'utf8'))
  assert.deepEqual(Object.keys(freshConfig.mcp.servers), ['godot'])
  assert.equal(freshConfig.mcp.servers.godot.type, 'local')
  assert.equal(effectivePermission(freshConfig.permissions, 'godot_game_eval'), 'ask')
  assert.equal(effectivePermission(freshConfig.permissions, 'godot_delete_file'), 'ask')
  assert.equal(effectivePermission(freshConfig.permissions, 'godot_get_godot_version'), 'allow')
  assert.ok(!first.entry.environment.GODOT_MCP_ALLOWED_DIRS.toLowerCase().includes('desktop'))
  assert.deepEqual(readdirSync(fresh).filter((f) => f.startsWith('opencode.json.bak')), [])

  // Second run with unchanged config: no change, no backup.
  const second = configureProject({ projectDir: fresh, install, godotPath: fakeGodot, record })
  assert.equal(second.changed, false)
  assert.equal(second.backupPath, null)
  assert.deepEqual(readdirSync(fresh).filter((f) => f.startsWith('opencode.json.bak')), [])

  // Existing config with other servers/settings/rules and an unsafe old godot rule.
  const existingProject = join(temp, 'existing-game')
  mkdirSync(existingProject)
  const existingConfigPath = join(existingProject, 'opencode.json')
  const original = {
    $schema: 'https://opencode.ai/config.json',
    theme: 'keep-me',
    mcp: {
      servers: {
        other: { type: 'local', command: ['other-exe'] },
        godot: { type: 'local', command: ['old-node', 'old-entry.js'] },
      },
    },
    permissions: [
      { action: 'shell', resource: 'git status *', effect: 'allow' },
      { action: 'godot_delete_file', resource: '*', effect: 'allow' },
      { action: 'godot_custom_rule', resource: '*', effect: 'deny' },
    ],
  }
  const originalText = `${JSON.stringify(original, null, 4)}\n`
  writeFileSync(existingConfigPath, originalText)
  const fixedNow = new Date(2027, 0, 2, 3, 4, 5)
  const mergedResult = configureProject({ projectDir: existingProject, install, godotPath: fakeGodot, record, now: fixedNow })
  assert.equal(mergedResult.changed, true)
  assert.equal(mergedResult.backupPath, `${existingConfigPath}.bak-20270102-030405`)
  assert.equal(readFileSync(mergedResult.backupPath, 'utf8'), originalText, 'backup keeps the exact previous bytes')
  const merged = JSON.parse(readFileSync(existingConfigPath, 'utf8'))
  assert.equal(merged.theme, 'keep-me')
  assert.deepEqual(merged.mcp.servers.other, original.mcp.servers.other)
  assert.deepEqual(Object.keys(merged.mcp.servers).sort(), ['godot', 'other'])
  assert.equal(merged.mcp.servers.godot.environment.GODOT_MCP_TOOL_MODE, 'full')
  assert.ok(merged.permissions.some((rule) => rule.action === 'shell' && rule.effect === 'allow'), 'unrelated permission rule kept')
  assert.ok(!merged.permissions.some((rule) => rule.action === 'godot_custom_rule'), 'old godot rules replaced')
  assert.equal(effectivePermission(merged.permissions, 'godot_delete_file'), 'ask', 'old unsafe allow replaced with ask')
  assert.equal(effectivePermission(merged.permissions, 'godot_game_eval'), 'ask')

  // Running again changes nothing and adds no second backup.
  const afterMerge = configureProject({ projectDir: existingProject, install, godotPath: fakeGodot, record, now: fixedNow })
  assert.equal(afterMerge.changed, false)
  assert.equal(readdirSync(existingProject).filter((f) => f.startsWith('opencode.json.bak')).length, 1)

  // Invalid JSON existing config: throws before changing anything.
  const badProject = join(temp, 'bad-game')
  mkdirSync(badProject)
  const badPath = join(badProject, 'opencode.json')
  writeFileSync(badPath, '{ not json')
  assert.throws(() => configureProject({ projectDir: badProject, install, godotPath: fakeGodot, record }), /not valid JSON/)
  assert.equal(readFileSync(badPath, 'utf8'), '{ not json')
  assert.deepEqual(readdirSync(badProject), ['opencode.json'])

  // Compact mode is refused by configureProject.
  assert.throws(() => configureProject({ projectDir: fresh, install, godotPath: fakeGodot, record, mode: 'compact' }), /compact tool mode is not supported/)

  // mergeOpenCodeConfig rejects non-array permissions rather than corrupting config.
  assert.throws(() => mergeOpenCodeConfig({ permissions: { shell: 'allow' } }, entry, rules), /non-array "permissions"/)

  // --- CLI guards ---
  const compactCli = spawnSync(process.execPath, [SETUP, '--mode', 'compact'], { encoding: 'utf8' })
  assert.equal(compactCli.status, 1)
  assert.match(compactCli.stderr, /compact mode only exposes godot_call/i)

  const homeCli = spawnSync(process.execPath, [SETUP, '--project', homedir(), '--godot', fakeGodot], { encoding: 'utf8' })
  assert.equal(homeCli.status, 1)
  assert.match(homeCli.stderr, /refusing to allow project folder/i)
  assert.match(homeCli.stderr, /home folder/i)

  const desktop = join(homedir(), 'Desktop')
  const desktopCli = spawnSync(process.execPath, [SETUP, '--project', desktop, '--godot', fakeGodot], { encoding: 'utf8' })
  assert.equal(desktopCli.status, 1)
  assert.match(desktopCli.stderr, /Desktop/i)

  const emptyProject = join(temp, 'empty-game')
  mkdirSync(emptyProject)
  const noConfigDoctor = spawnSync(process.execPath, [DOCTOR, '--project', emptyProject], { encoding: 'utf8' })
  assert.equal(noConfigDoctor.status, 1)
  assert.match(noConfigDoctor.stdout, /missing .*opencode\.json/)

  // Doctor refuses a compact-mode config before starting any server.
  const compactProject = join(temp, 'compact-game')
  mkdirSync(compactProject)
  writeFileSync(join(compactProject, 'opencode.json'), JSON.stringify({
    mcp: { servers: { godot: {
      type: 'local',
      command: [process.execPath, fakeEntry],
      environment: { GODOT_PATH: fakeGodot, GODOT_MCP_ALLOWED_DIRS: compactProject, GODOT_MCP_TOOL_MODE: 'compact' },
    } } },
    permissions: compactRules,
  }, null, 2))
  const compactDoctor = spawnSync(process.execPath, [DOCTOR, '--project', compactProject], { encoding: 'utf8' })
  assert.equal(compactDoctor.status, 1)
  assert.match(compactDoctor.stdout, /FAIL tool mode is full/)
  assert.match(compactDoctor.stdout, /RESULT: FAIL/)
} finally {
  rmSync(temp, { recursive: true, force: true })
}

console.log('PASS godot MCP integration tests (registry, skill, permissions, config backup/merge, CLI guards)')
