// Shared helpers for the Godot MCP setup and doctor commands.
// Node 20+ built-ins only: no global installs, no changes to environment variables.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '..', '..', '..');
export const SKILL_DIR = path.resolve(HERE, '..');
export const REGISTRY_PATH = path.join(REPO_ROOT, 'registry', 'mcp-servers.json');
export const SERVER_NAME = 'godot';
export const TOOL_PREFIX = 'godot_';
export const PORTABLE_MCP_CONFIG_AGENTS = ['claude-code', 'copilot-cli', 'vscode'];
export const SKILL_MARKER_FILE = '.mobile-game-init-skill.json';

export function loadRegistry(registryPath = REGISTRY_PATH) {
  if (!existsSync(registryPath)) {
    throw new Error(`registry/mcp-servers.json not found at ${registryPath}; run this command from a mobile-game-init-skills checkout`);
  }
  return JSON.parse(readFileSync(registryPath, 'utf8'));
}

export function loadGodotMcpRecord(registryPath = REGISTRY_PATH) {
  const registry = loadRegistry(registryPath);
  const record = (registry.servers || []).find((server) => server.id === 'godot-mcp');
  if (!record) throw new Error('registry/mcp-servers.json has no godot-mcp record');
  for (const key of ['version', 'licence', 'source', 'sourceCommit', 'releaseUrl', 'download', 'permissionPolicy']) {
    if (!record[key]) throw new Error(`registry godot-mcp record is missing ${key}`);
  }
  if (!record.download.url || !record.download.sha256 || !record.download.size) {
    throw new Error('registry godot-mcp download record needs url, sha256 and size');
  }
  if (record.selectedToolMode !== 'full') {
    throw new Error('registry godot-mcp must select full tool mode so per-tool permissions can be enforced');
  }
  const tools = allGodotToolNames(record);
  if (tools.length !== record.toolModes.full.tools) {
    throw new Error(`registry godot-mcp permission policy lists ${tools.length} tools but full tool mode expects ${record.toolModes.full.tools}`);
  }
  if (!registry.agents || typeof registry.agents !== 'object' || Object.keys(registry.agents).length === 0) {
    throw new Error('registry/mcp-servers.json has no agents metadata');
  }
  return record;
}

export function loadAgentRegistry(registryPath = REGISTRY_PATH) {
  const registry = loadRegistry(registryPath);
  if (!registry.agents || typeof registry.agents !== 'object' || Object.keys(registry.agents).length === 0) {
    throw new Error('registry/mcp-servers.json has no agents metadata');
  }
  return registry.agents;
}

export function sha256Buffer(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

export function sha256File(file) {
  return sha256Buffer(readFileSync(file));
}

export function canonicalPath(target) {
  const resolved = path.resolve(target);
  if (existsSync(resolved)) return realpathSync(resolved);
  return resolved;
}

function normalizedForCompare(value) {
  // Windows paths are case-insensitive and realpathSync may change case or use \\?\ prefixes.
  let out = value;
  if (process.platform === 'win32' && out.startsWith('\\\\?\\')) out = out.slice(4);
  return process.platform === 'win32' ? out.toLowerCase() : out;
}

export function samePath(a, b) {
  return normalizedForCompare(canonicalPath(a)) === normalizedForCompare(canonicalPath(b));
}

/**
 * Returns a reason string when `dir` must not be used as GODOT_MCP_ALLOWED_DIRS.
 * Allowed roots must be a specific project folder: never the home folder, Desktop,
 * a drive/filesystem root, or an ancestor of the home folder.
 */
export function forbiddenAllowedDirReason(dir, home = homedir()) {
  const canonicalDir = canonicalPath(dir);
  const canonicalHome = canonicalPath(home);
  const desktop = path.join(canonicalHome, 'Desktop');
  const cmpDir = normalizedForCompare(canonicalDir);
  if (cmpDir === normalizedForCompare(canonicalHome)) return 'the home folder';
  if (cmpDir === normalizedForCompare(path.dirname(canonicalHome))) return 'the folder above the home folder';
  if (cmpDir === normalizedForCompare(desktop)) return 'the Desktop folder';
  if (path.dirname(canonicalDir) === canonicalDir) return 'a filesystem root';
  const relHome = path.relative(canonicalDir, canonicalHome);
  if (relHome === '' || (!relHome.startsWith('..') && !path.isAbsolute(relHome))) {
    return 'an ancestor of the home folder';
  }
  const relDesktop = path.relative(canonicalDir, desktop);
  if (relDesktop === '' || (!relDesktop.startsWith('..') && !path.isAbsolute(relDesktop))) {
    return 'the Desktop folder or an ancestor of it';
  }
  return null;
}

export function splitAllowedDirs(value, platform = process.platform) {
  if (!value || typeof value !== 'string') return [];
  // README: ';' or ',' on Windows; ':' or ',' elsewhere. Do not split Windows drive colons.
  const pattern = platform === 'win32' ? /[;,]/ : /[:,]/;
  return value.split(pattern).map((part) => part.trim()).filter(Boolean);
}

function wildcardToRegExp(pattern, platform) {
  const escaped = String(pattern)
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`, platform === 'win32' ? 'i' : '');
}

/** Last matching rule wins; no match means ask (OpenCode's documented default). */
export function effectivePermission(permissions, action, resource = '*', platform = process.platform) {
  let effect = 'ask';
  for (const rule of permissions || []) {
    if (!rule || typeof rule.action !== 'string' || typeof rule.effect !== 'string') continue;
    if (!wildcardToRegExp(rule.action, platform).test(action)) continue;
    if (rule.resource !== undefined && rule.resource !== '*' && !wildcardToRegExp(rule.resource, platform).test(resource)) continue;
    effect = rule.effect;
  }
  return effect;
}

/** OpenCode permission actions are <server>_<tool>. Full mode exposes each operation as a tool. */
export function permissionActionName(toolName, serverName = SERVER_NAME) {
  return `${serverName}_${toolName}`;
}

export function buildGodotPermissionRules(record, mode = 'full') {
  if (mode === 'compact') {
    // Only two MCP tools exist in compact mode: godot_catalog and godot_call.
    // Per-operation rules such as godot_game_eval cannot match them; every godot_call
    // would need a blanket ask, including read-only operations.
    return [
      { action: 'godot_*', resource: '*', effect: 'ask' },
      { action: 'godot_godot_catalog', resource: '*', effect: 'allow' },
    ];
  }
  if (mode !== 'full') throw new Error(`unknown tool mode: ${mode}`);
  const policy = record.permissionPolicy;
  const readOnly = Array.isArray(policy.readOnly) ? policy.readOnly : [];
  const requireConfirmation = Array.isArray(policy.requireConfirmation) ? policy.requireConfirmation : [];
  const rules = [{ action: 'godot_*', resource: '*', effect: 'ask' }];
  for (const tool of readOnly) rules.push({ action: `godot_${tool}`, resource: '*', effect: 'allow' });
  for (const tool of requireConfirmation) rules.push({ action: `godot_${tool}`, resource: '*', effect: 'ask' });
  return rules;
}

export function buildGodotServerEntry({ nodePath, entrypoint, godotPath, allowedDir, mode = 'full' }) {
  return {
    type: 'local',
    command: [path.resolve(nodePath), path.resolve(entrypoint)],
    environment: {
      GODOT_PATH: path.resolve(godotPath),
      GODOT_MCP_ALLOWED_DIRS: canonicalPath(allowedDir),
      GODOT_MCP_TOOL_MODE: mode,
    },
  };
}

export function mergeOpenCodeConfig(existing, entry, permissionRules) {
  if (existing !== undefined && (existing === null || typeof existing !== 'object' || Array.isArray(existing))) {
    throw new Error('existing OpenCode config must be a JSON object');
  }
  const next = existing === undefined ? { $schema: 'https://opencode.ai/config.json' } : JSON.parse(JSON.stringify(existing));
  if (!next.mcp || typeof next.mcp !== 'object' || Array.isArray(next.mcp)) next.mcp = {};
  if (!next.mcp.servers || typeof next.mcp.servers !== 'object' || Array.isArray(next.mcp.servers)) next.mcp.servers = {};
  next.mcp.servers[SERVER_NAME] = entry;
  if (next.permissions === undefined) {
    next.permissions = [];
  } else if (!Array.isArray(next.permissions)) {
    throw new Error('existing OpenCode config has a non-array "permissions" field; fix it before running setup');
  }
  // Replace only the Godot rules; keep every unrelated server and permission rule.
  const kept = next.permissions.filter((rule) => !(rule && typeof rule.action === 'string' && rule.action.startsWith('godot_')));
  next.permissions = [...kept, ...permissionRules];
  return next;
}

function timestamp(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function nextBackupPath(configPath, stamp) {
  let candidate = `${configPath}.bak-${stamp}`;
  let n = 2;
  while (existsSync(candidate)) {
    candidate = `${configPath}.bak-${stamp}-${n}`;
    n += 1;
  }
  return candidate;
}

export function configureProject({ projectDir, install, godotPath, mode = 'full', record = loadGodotMcpRecord(), now = new Date() }) {
  if (mode !== 'full') {
    throw new Error(
      'compact tool mode is not supported for project setup: OpenCode permission rules are per MCP tool, and compact mode only exposes godot_call, so rules like godot_game_eval cannot require confirmation. Use full mode.'
    );
  }
  if (!existsSync(projectDir) || !statSync(projectDir).isDirectory()) {
    throw new Error(`project folder does not exist: ${projectDir}`);
  }
  const projectAbs = canonicalPath(projectDir);
  const forbidden = forbiddenAllowedDirReason(projectAbs);
  if (forbidden) {
    throw new Error(`refusing to allow project folder ${projectAbs}: it is ${forbidden}. Create a dedicated project folder and use that folder only.`);
  }
  if (!godotPath) throw new Error('a Godot executable path is required (--godot <path> or GODOT_PATH for this command)');
  const godotAbs = canonicalPath(godotPath);
  if (!existsSync(godotAbs) || !statSync(godotAbs).isFile()) {
    throw new Error(`Godot executable not found: ${godotAbs}`);
  }
  if (!install || !install.entrypoint || !existsSync(install.entrypoint)) {
    throw new Error('the Godot MCP server is not installed; run setup without --project first or let this command install it');
  }
  const nodePath = install.nodePath || process.execPath;
  const entry = buildGodotServerEntry({ nodePath, entrypoint: install.entrypoint, godotPath: godotAbs, allowedDir: projectAbs, mode });
  const rules = buildGodotPermissionRules(record, mode);
  const configPath = path.join(projectAbs, 'opencode.json');

  let existingRaw = null;
  let existing;
  if (existsSync(configPath)) {
    existingRaw = readFileSync(configPath, 'utf8');
    try {
      existing = JSON.parse(existingRaw);
    } catch (error) {
      throw new Error(`existing ${configPath} is not valid JSON (${error.message}); nothing was changed`);
    }
  }
  const merged = mergeOpenCodeConfig(existing, entry, rules);
  const serialized = `${JSON.stringify(merged, null, 2)}\n`;
  if (existingRaw !== null && existingRaw === serialized) {
    return { changed: false, configPath, backupPath: null, entry, permissions: rules, merged };
  }
  let backupPath = null;
  if (existingRaw !== null) {
    backupPath = nextBackupPath(configPath, timestamp(now));
    copyFileSync(configPath, backupPath);
  }
  writeFileSync(configPath, serialized, 'utf8');
  return { changed: true, configPath, backupPath, entry, permissions: rules, merged };
}

/** Minimal stdio MCP client: initialize, list tools, call tools. */
export class McpStdioClient {
  constructor({ command, env, cwd, timeoutMs = 30000 }) {
    if (!Array.isArray(command) || command.length === 0) throw new Error('command must be a non-empty array');
    this.command = command;
    this.env = env;
    this.cwd = cwd;
    this.timeoutMs = timeoutMs;
    this.nextId = 1;
    this.pending = new Map();
    this.stderr = '';
    this.child = null;
    this.rl = null;
  }

  start() {
    const [exe, ...args] = this.command;
    this.child = spawn(exe, args, {
      cwd: this.cwd,
      env: this.env,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
    });
    this.child.stderr.on('data', (chunk) => {
      this.stderr += chunk.toString();
      if (this.stderr.length > 20000) this.stderr = this.stderr.slice(-20000);
    });
    this.rl = createInterface({ input: this.child.stdout });
    this.rl.on('line', (line) => {
      let message;
      try {
        message = JSON.parse(line);
      } catch {
        return;
      }
      if (message.id !== undefined && this.pending.has(message.id)) {
        const { resolve, reject, timer } = this.pending.get(message.id);
        clearTimeout(timer);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(`MCP error ${message.error.code}: ${message.error.message}`));
        else resolve(message.result);
      }
    });
    this.child.on('exit', (code, signal) => {
      for (const { reject, timer } of this.pending.values()) {
        clearTimeout(timer);
        reject(new Error(`MCP server exited (code ${code}, signal ${signal}): ${this.stderr.trim().slice(-500)}`));
      }
      this.pending.clear();
    });
    this.child.on('error', (error) => {
      for (const { reject, timer } of this.pending.values()) {
        clearTimeout(timer);
        reject(error);
      }
      this.pending.clear();
    });
  }

  request(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`timed out after ${this.timeoutMs} ms waiting for ${method}; stderr: ${this.stderr.trim().slice(-500)}`));
      }, this.timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }

  notify(method, params = {}) {
    this.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  }

  async initialize(clientInfo = { name: 'mobile-game-init-godot-doctor', version: '1.0.0' }) {
    const result = await this.request('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo,
    });
    this.notify('notifications/initialized', {});
    return result;
  }

  async listTools() {
    const result = await this.request('tools/list', {});
    return result.tools || [];
  }

  async callTool(name, args = {}) {
    return this.request('tools/call', { name, arguments: args });
  }

  close() {
    try {
      if (this.child) this.child.kill();
    } catch {
      // already gone
    }
    try {
      if (this.rl) this.rl.close();
    } catch {
      // already closed
    }
  }
}

export function resultText(result) {
  if (!result || !Array.isArray(result.content)) return '';
  return result.content.filter((part) => part && part.type === 'text').map((part) => part.text).join('\n');
}

export function packageVersionOf(entrypoint) {
  const pkgPath = path.join(path.dirname(entrypoint), '..', 'package.json');
  return JSON.parse(readFileSync(pkgPath, 'utf8')).version;
}

export function nodeVersionSatisfies(versionText, range) {
  const match = String(range).match(/^>=\s*(\d+)/);
  if (!match) return true;
  return Number(String(versionText).replace(/^v/, '').split('.')[0]) >= Number(match[1]);
}

export function npmCommand(platform = process.platform) {
  return platform === 'win32' ? 'npm.cmd' : 'npm';
}

// Re-exported so tests can check Node resolution without extra imports.
export const requireFromHere = createRequire(import.meta.url);

// ---------------------------------------------------------------------------
// Multi-agent registry, config builders and project planning
// ---------------------------------------------------------------------------

export function allGodotToolNames(record) {
  const policy = record.permissionPolicy || {};
  const readOnly = Array.isArray(policy.readOnly) ? policy.readOnly : [];
  const requireConfirmation = Array.isArray(policy.requireConfirmation) ? policy.requireConfirmation : [];
  const unclassified = Array.isArray(policy.unclassified) ? policy.unclassified : [];
  const seen = new Set();
  const all = [];
  for (const [listName, list] of [['readOnly', readOnly], ['requireConfirmation', requireConfirmation], ['unclassified', unclassified]]) {
    for (const tool of list) {
      if (typeof tool !== 'string' || !tool) throw new Error(`registry permissionPolicy.${listName} contains an invalid tool name`);
      if (seen.has(tool)) throw new Error(`registry permissionPolicy lists tool "${tool}" more than once`);
      seen.add(tool);
      all.push(tool);
    }
  }
  return all;
}

export function isReadOnlyTool(record, toolName) {
  return record.permissionPolicy.readOnly.includes(toolName);
}

export function nonReadOnlyTools(record) {
  const readOnly = new Set(record.permissionPolicy.readOnly);
  return allGodotToolNames(record).filter((tool) => !readOnly.has(tool));
}

export function findExecutableOnPath(names, { env = process.env, platform = process.platform } = {}) {
  if (!Array.isArray(names) || names.length === 0) return null;
  const pathValue = env.PATH ?? env.Path ?? env.path ?? '';
  if (!pathValue) return null;
  const dirs = String(pathValue).split(path.delimiter).map((dir) => dir.trim().replace(/^"|"$/g, '')).filter(Boolean);
  const pathext = platform === 'win32'
    ? String(env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').map((ext) => ext.trim()).filter(Boolean)
    : [''];
  const candidatesFor = (name) => {
    if (platform !== 'win32') return [name];
    const lower = name.toLowerCase();
    if (pathext.some((ext) => lower.endsWith(ext.toLowerCase()))) return [name];
    return [name, ...pathext.map((ext) => name + ext)];
  };
  for (const dir of dirs) {
    for (const name of names) {
      for (const candidate of candidatesFor(name)) {
        const full = path.join(dir, candidate);
        try {
          if (existsSync(full) && statSync(full).isFile()) return full;
        } catch {
          // ignore unreadable PATH entries
        }
      }
    }
  }
  return null;
}

export function detectInstalledAgents(agentsMeta, options = {}) {
  if (!agentsMeta || typeof agentsMeta !== 'object') throw new Error('agents metadata is required');
  const found = [];
  for (const [id, meta] of Object.entries(agentsMeta)) {
    const executable = findExecutableOnPath(Array.isArray(meta.detect) ? meta.detect : [], options);
    if (executable) found.push(id);
  }
  return found;
}

export function normalizeAgentSelection(input, agentsMeta) {
  const ids = Object.keys(agentsMeta || {});
  if (!agentsMeta || ids.length === 0) throw new Error('agents metadata is required');
  if (input === undefined || input === null || input === '' || String(input).trim().toLowerCase() === 'auto') {
    return { mode: 'auto', agents: [] };
  }
  const raw = Array.isArray(input) ? input.join(',') : String(input);
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'all') return { mode: 'explicit', agents: [...ids] };
  const names = trimmed.split(/[,\s]+/).map((name) => name.trim()).filter(Boolean);
  if (names.length === 0) throw new Error(`No agents selected. Use "auto", "all", or a comma-separated list of: ${ids.join(', ')}`);
  const selected = new Set();
  for (const name of names) {
    if (!ids.includes(name)) {
      throw new Error(`Unknown agent "${name}". Supported agents: ${ids.join(', ')} (or "auto", "all")`);
    }
    selected.add(name);
  }
  return { mode: 'explicit', agents: ids.filter((id) => selected.has(id)) };
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function buildChildEnv({ godotPath, allowedDir, mode = 'full' }) {
  return {
    GODOT_PATH: path.resolve(godotPath),
    GODOT_MCP_ALLOWED_DIRS: canonicalPath(allowedDir),
    GODOT_MCP_TOOL_MODE: mode,
  };
}

export function buildPortableMcpServerEntry({ nodePath, entrypoint, godotPath, allowedDir, mode = 'full', tools }) {
  const entry = {
    type: 'stdio',
    command: path.resolve(nodePath),
    args: [path.resolve(entrypoint)],
    env: buildChildEnv({ godotPath, allowedDir, mode }),
  };
  if (Array.isArray(tools)) entry.tools = [...tools];
  return entry;
}

export function buildClaudePermissions(record) {
  return {
    allow: record.permissionPolicy.readOnly.map((tool) => `mcp__${SERVER_NAME}__${tool}`),
    ask: nonReadOnlyTools(record).map((tool) => `mcp__${SERVER_NAME}__${tool}`),
  };
}

export function mergeClaudeSettings(existing, record) {
  if (existing !== undefined && !isPlainObject(existing)) {
    throw new Error('existing Claude settings must be a JSON object');
  }
  const next = existing === undefined ? {} : JSON.parse(JSON.stringify(existing));
  if (next.permissions === undefined) next.permissions = {};
  else if (!isPlainObject(next.permissions)) {
    throw new Error('existing Claude settings has a non-object "permissions" field; fix it before running setup');
  }
  const permissions = next.permissions;
  for (const key of ['allow', 'ask', 'deny']) {
    if (permissions[key] !== undefined && !Array.isArray(permissions[key])) {
      throw new Error(`existing Claude settings permissions.${key} must be an array; fix it before running setup`);
    }
  }
  const want = buildClaudePermissions(record);
  const kept = (key) => (permissions[key] || []).filter((rule) => !(typeof rule === 'string' && rule.startsWith(`mcp__${SERVER_NAME}__`)));
  permissions.allow = [...kept('allow'), ...want.allow];
  permissions.ask = [...kept('ask'), ...want.ask];
  if (permissions.deny !== undefined) {
    const deny = kept('deny');
    if (deny.length > 0) permissions.deny = deny;
    else delete permissions.deny;
  }
  // Approve the project-scoped godot server in trusted workspaces. Claude Code still
  // ignores this in an untrusted folder and still applies the per-tool ask rules above.
  for (const key of ['enabledMcpjsonServers', 'disabledMcpjsonServers']) {
    if (next[key] !== undefined && !Array.isArray(next[key])) {
      throw new Error(`existing Claude settings "${key}" must be an array; fix it before running setup`);
    }
  }
  const enabled = Array.isArray(next.enabledMcpjsonServers) ? next.enabledMcpjsonServers : [];
  next.enabledMcpjsonServers = [...enabled.filter((name) => name !== SERVER_NAME), SERVER_NAME];
  if (Array.isArray(next.disabledMcpjsonServers)) {
    const disabled = next.disabledMcpjsonServers.filter((name) => name !== SERVER_NAME);
    if (disabled.length > 0) next.disabledMcpjsonServers = disabled;
    else delete next.disabledMcpjsonServers;
  }
  return next;
}

export function removeClaudeGodotSettings(existing) {
  if (!isPlainObject(existing)) throw new Error('existing Claude settings must be a JSON object');
  const next = JSON.parse(JSON.stringify(existing));
  let removed = false;
  if (next.permissions !== undefined) {
    if (!isPlainObject(next.permissions)) {
      throw new Error('existing Claude settings has a non-object "permissions" field; fix it before running setup');
    }
    const permissions = next.permissions;
    for (const key of ['allow', 'ask', 'deny']) {
      if (permissions[key] === undefined) continue;
      if (!Array.isArray(permissions[key])) throw new Error(`existing Claude settings permissions.${key} must be an array; fix it before running setup`);
      const kept = permissions[key].filter((rule) => !(typeof rule === 'string' && rule.startsWith(`mcp__${SERVER_NAME}__`)));
      if (kept.length !== permissions[key].length) removed = true;
      if (kept.length > 0) permissions[key] = kept;
      else delete permissions[key];
    }
    if (Object.keys(permissions).length === 0) delete next.permissions;
  }
  for (const key of ['enabledMcpjsonServers', 'disabledMcpjsonServers']) {
    if (next[key] === undefined) continue;
    if (!Array.isArray(next[key])) throw new Error(`existing Claude settings "${key}" must be an array; fix it before running setup`);
    const kept = next[key].filter((name) => name !== SERVER_NAME);
    if (kept.length !== next[key].length) removed = true;
    if (kept.length > 0) next[key] = kept;
    else delete next[key];
  }
  if (!removed) return undefined;
  if (Object.keys(next).length === 0) return DELETE_FILE;
  return next;
}

function globToolMatches(pattern, value) {
  const escaped = String(pattern)
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*')
    .replace(/\?/g, '.');
  return new RegExp(`^${escaped}$`).test(value);
}

function claudeRuleMatches(rule, toolAction) {
  if (typeof rule !== 'string') return false;
  // Parameter rules such as mcp__godot__game_eval(code:*) do not grant or deny every call
  // to the tool; ignore them when evaluating the generic tool permission.
  if (rule.includes('(')) return false;
  if (rule === toolAction) return true;
  return globToolMatches(rule, toolAction);
}

export function claudeToolPermission(settings, toolName, serverName = SERVER_NAME) {
  const permissions = settings && isPlainObject(settings.permissions) ? settings.permissions : {};
  const action = `mcp__${serverName}__${toolName}`;
  for (const effect of ['deny', 'ask', 'allow']) {
    const rules = Array.isArray(permissions[effect]) ? permissions[effect] : [];
    if (rules.some((rule) => claudeRuleMatches(rule, action))) return effect;
  }
  return 'default';
}

const CODEX_BLOCK_START = '# >>> mobile-game-init-skills godot-mcp >>>';
const CODEX_BLOCK_END = '# <<< mobile-game-init-skills godot-mcp <<<';

function tomlString(value) {
  return JSON.stringify(String(value));
}

function tomlStringArray(values) {
  return `[${values.map(tomlString).join(', ')}]`;
}

function codexBlockLines({ nodePath, entrypoint, godotPath, allowedDir, mode = 'full', record }) {
  const env = buildChildEnv({ godotPath, allowedDir, mode });
  const lines = [
    CODEX_BLOCK_START,
    '[mcp_servers.godot]',
    `command = ${tomlString(path.resolve(nodePath))}`,
    `args = ${tomlStringArray([path.resolve(entrypoint)])}`,
    `cwd = ${tomlString(canonicalPath(allowedDir))}`,
    'enabled = true',
    'startup_timeout_sec = 30',
    'tool_timeout_sec = 60',
    'default_tools_approval_mode = "prompt"',
    '',
    '[mcp_servers.godot.env]',
    `GODOT_PATH = ${tomlString(env.GODOT_PATH)}`,
    `GODOT_MCP_ALLOWED_DIRS = ${tomlString(env.GODOT_MCP_ALLOWED_DIRS)}`,
    `GODOT_MCP_TOOL_MODE = ${tomlString(env.GODOT_MCP_TOOL_MODE)}`,
  ];
  for (const tool of record.permissionPolicy.readOnly) {
    lines.push('', `[mcp_servers.godot.tools.${tool}]`, 'approval_mode = "approve"');
  }
  lines.push(CODEX_BLOCK_END);
  return lines;
}

export function buildCodexGodotBlock(params) {
  const newline = params.newline || '\n';
  return codexBlockLines(params).join(newline);
}

function isTomlTableHeader(line) {
  return /^\s*\[/.test(line);
}

function isGodotTomlHeader(line) {
  const match = line.match(/^\s*\[\s*([^\]]+?)\s*\]\s*(?:#.*)?$/);
  if (!match) return false;
  const parts = match[1].split('.').map((segment) => segment.trim().replace(/^["']|["']$/g, ''));
  return parts[0] === 'mcp_servers' && parts[1] === SERVER_NAME;
}

function stripGodotToml(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let found = false;
  let inMarker = false;
  let skipSection = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === CODEX_BLOCK_START) { inMarker = true; found = true; continue; }
    if (trimmed === CODEX_BLOCK_END) { inMarker = false; continue; }
    if (inMarker) continue;
    if (isGodotTomlHeader(line)) { skipSection = true; found = true; continue; }
    if (skipSection && isTomlTableHeader(line)) skipSection = false;
    if (skipSection) continue;
    out.push(line);
  }
  while (out.length > 0 && out[out.length - 1].trim() === '') out.pop();
  return { base: out.join('\n'), found };
}

export function mergeCodexConfig(existingRaw, params, record) {
  const existing = existingRaw == null ? '' : String(existingRaw);
  const newline = existing.includes('\r\n') ? '\r\n' : '\n';
  const { base } = stripGodotToml(existing);
  const block = codexBlockLines({ ...params, record }).join('\n');
  const combined = base ? `${base}\n\n${block}\n` : `${block}\n`;
  return newline === '\n' ? combined : combined.replace(/\n/g, '\r\n');
}

export function uninstallCodexConfig(existingRaw) {
  if (existingRaw == null) return undefined;
  const existing = String(existingRaw);
  const { base, found } = stripGodotToml(existing);
  if (!found) return undefined;
  if (!base) return DELETE_FILE;
  const newline = existing.includes('\r\n') ? '\r\n' : '\n';
  const result = `${base}\n`;
  return newline === '\n' ? result : result.replace(/\n/g, '\r\n');
}

function parseTomlValue(raw) {
  const value = String(raw).trim();
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (/^-?\d+$/.test(value)) return Number(value);
  if (value.startsWith('"') || value.startsWith('[')) {
    try { return JSON.parse(value); } catch { return value; }
  }
  return value;
}

export function parseCodexGodotConfig(text) {
  const sections = {};
  let current = null;
  for (const rawLine of String(text).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const header = line.match(/^\[([^\]]+)\]\s*(?:#.*)?$/);
    if (header) {
      const parts = header[1].split('.').map((segment) => segment.trim().replace(/^["']|["']$/g, ''));
      current = parts.join('.');
      if (!sections[current]) sections[current] = {};
      continue;
    }
    if (!current) continue;
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*=\s*(.+?)\s*$/);
    if (!kv) continue;
    sections[current][kv[1]] = parseTomlValue(kv[2]);
  }
  const main = sections['mcp_servers.godot'] || null;
  const env = sections['mcp_servers.godot.env'] || {};
  const tools = {};
  const prefix = 'mcp_servers.godot.tools.';
  for (const [key, value] of Object.entries(sections)) {
    if (key.startsWith(prefix)) tools[key.slice(prefix.length)] = value;
  }
  return { main, env, tools, sections };
}

export function buildGeminiGodotEntry({ nodePath, entrypoint, godotPath, allowedDir, mode = 'full', record }) {
  return {
    command: path.resolve(nodePath),
    args: [path.resolve(entrypoint)],
    env: buildChildEnv({ godotPath, allowedDir, mode }),
    cwd: canonicalPath(allowedDir),
    timeout: 60000,
    trust: false,
    includeTools: [...record.permissionPolicy.readOnly],
  };
}

export function buildAntigravityGodotEntry({ nodePath, entrypoint, godotPath, allowedDir, mode = 'full', record }) {
  return {
    command: path.resolve(nodePath),
    args: [path.resolve(entrypoint)],
    env: buildChildEnv({ godotPath, allowedDir, mode }),
    cwd: canonicalPath(allowedDir),
    timeoutSeconds: 60,
    disabled: false,
    enabledTools: [...record.permissionPolicy.readOnly],
  };
}

export function mergeServerConfigObject(existing, entry, { container = 'mcpServers', serverName = SERVER_NAME, label = 'MCP config' } = {}) {
  if (existing !== undefined && !isPlainObject(existing)) {
    throw new Error(`existing ${label} must be a JSON object`);
  }
  const next = existing === undefined ? {} : JSON.parse(JSON.stringify(existing));
  if (next[container] === undefined) next[container] = {};
  else if (!isPlainObject(next[container])) {
    throw new Error(`existing ${label} has a non-object "${container}" field; fix it before running setup`);
  }
  next[container][serverName] = entry;
  return next;
}

export function removeServerFromConfig(existing, { container = 'mcpServers', serverName = SERVER_NAME, label = 'MCP config' } = {}) {
  if (!isPlainObject(existing)) throw new Error(`existing ${label} must be a JSON object`);
  const next = JSON.parse(JSON.stringify(existing));
  if (!isPlainObject(next[container]) || !Object.prototype.hasOwnProperty.call(next[container], serverName)) return undefined;
  delete next[container][serverName];
  if (Object.keys(next[container]).length === 0) delete next[container];
  if (Object.keys(next).length === 0) return DELETE_FILE;
  return next;
}

function removeOpenCodeGodotConfig(existing, configPath) {
  if (!isPlainObject(existing)) throw new Error(`existing ${configPath} must be a JSON object`);
  const next = JSON.parse(JSON.stringify(existing));
  let removed = false;
  if (isPlainObject(next.mcp) && isPlainObject(next.mcp.servers) && Object.prototype.hasOwnProperty.call(next.mcp.servers, SERVER_NAME)) {
    delete next.mcp.servers[SERVER_NAME];
    removed = true;
    if (Object.keys(next.mcp.servers).length === 0) delete next.mcp.servers;
    if (Object.keys(next.mcp).length === 0) delete next.mcp;
  }
  if (Array.isArray(next.permissions)) {
    const kept = next.permissions.filter((rule) => !(rule && typeof rule.action === 'string' && rule.action.startsWith(`${SERVER_NAME}_`)));
    if (kept.length !== next.permissions.length) {
      removed = true;
      if (kept.length > 0) next.permissions = kept;
      else delete next.permissions;
    }
  }
  if (!removed) return undefined;
  const keys = Object.keys(next);
  if (keys.length === 0 || (keys.length === 1 && keys[0] === '$schema')) return DELETE_FILE;
  return next;
}

function serializeJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function parseJsonForConfig(filePath, raw) {
  try {
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(`existing ${filePath} is not valid JSON (${error.message}); nothing was changed`);
  }
}

export const DELETE_FILE = Symbol('delete-file');

function planFileEntry({ kind, filePath, agents, existingRaw, nextRaw, now }) {
  let status = 'unchanged';
  if (nextRaw === undefined) status = 'unchanged';
  else if (nextRaw === DELETE_FILE) status = existingRaw === null ? 'unchanged' : 'delete';
  else if (existingRaw === null) status = 'create';
  else if (existingRaw !== nextRaw) status = 'update';
  const plannedBackupPath = (status === 'update' || status === 'delete')
    ? nextBackupPath(filePath, timestamp(now))
    : null;
  return {
    kind,
    path: filePath,
    agents: [...agents],
    status,
    existingRaw,
    nextRaw,
    plannedBackupPath,
    backupPath: null,
  };
}

function listSkillFiles(dir, base = dir, out = []) {
  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).split(path.sep).join('/');
    if (entry.isDirectory()) listSkillFiles(full, base, out);
    else if (entry.isFile()) out.push({ rel, full });
  }
  return out;
}

export function skillContentHash(dir) {
  const hash = createHash('sha256');
  for (const { rel, full } of listSkillFiles(dir)) {
    if (rel === SKILL_MARKER_FILE) continue;
    hash.update(rel);
    hash.update('\0');
    hash.update(readFileSync(full));
    hash.update('\0');
  }
  return hash.digest('hex');
}

function readSkillMarker(dir) {
  const markerPath = path.join(dir, SKILL_MARKER_FILE);
  if (!existsSync(markerPath)) return null;
  try {
    const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
    if (marker && marker.managedBy === 'mobile-game-init-skills' && marker.skill === 'mobile-godot') return marker;
  } catch {
    // A corrupt marker is treated as foreign so user files are never deleted.
  }
  return null;
}

function inspectSkillTarget(target, source, sourceHash) {
  let info;
  try {
    info = lstatSync(target);
  } catch (error) {
    if (error && error.code === 'ENOENT') return { exists: false, isLink: false, managed: false };
    throw error;
  }
  if (info.isSymbolicLink()) {
    let link = readlinkSync(target);
    if (!path.isAbsolute(link)) link = path.resolve(path.dirname(target), link);
    return { exists: true, isLink: true, pointsToUs: samePath(link, source), managed: false };
  }
  if (info.isDirectory()) {
    const marker = readSkillMarker(target);
    if (marker) {
      return {
        exists: true,
        isLink: false,
        managed: true,
        marker,
        sourceHash,
        actualHash: skillContentHash(target),
      };
    }
  }
  return { exists: true, isLink: false, managed: false };
}

function planSkillEntry({ target, agents, source, sourceHash, operation, now }) {
  const info = inspectSkillTarget(target, source, sourceHash);
  let status;
  let plannedBackupPath = null;
  if (operation === 'uninstall') {
    if (!info.exists) status = 'absent';
    else if (info.isLink && info.pointsToUs) status = 'remove';
    else if (info.managed) status = 'remove';
    else status = 'foreign';
  } else if (!info.exists) {
    status = 'install';
  } else if (info.isLink && info.pointsToUs) {
    // Older setup versions linked to the skill-pack source. A real copy is used
    // now because Antigravity, for example, does not follow junctions for skills.
    status = 'install';
  } else if (info.managed && info.marker.contentHash === sourceHash && info.actualHash === sourceHash) {
    status = 'unchanged';
  } else {
    status = info.managed ? 'update' : 'replace';
    plannedBackupPath = nextBackupPath(target, timestamp(now));
  }
  return {
    kind: 'skill',
    path: target,
    source,
    sourceHash,
    agents: [...agents],
    status,
    plannedBackupPath,
    backupPath: null,
  };
}

function copySkillDirectory(entry, plan) {
  const temp = `${entry.path}.tmp-${plan.stamp}-${process.pid}`;
  rmSync(temp, { recursive: true, force: true });
  mkdirSync(path.dirname(entry.path), { recursive: true });
  cpSync(entry.source, temp, { recursive: true });
  const marker = {
    managedBy: 'mobile-game-init-skills',
    skill: 'mobile-godot',
    source: entry.source,
    contentHash: entry.sourceHash,
    installedAt: plan.now.toISOString(),
  };
  writeFileSync(path.join(temp, SKILL_MARKER_FILE), `${JSON.stringify(marker, null, 2)}\n`, 'utf8');
  renameSync(temp, entry.path);
}

export function inspectSkillInstall(target) {
  const info = inspectSkillTarget(target, SKILL_DIR, null);
  return info;
}

export function planProjectChanges({
  operation = 'configure',
  projectDir,
  install,
  godotPath,
  mode = 'full',
  record = loadGodotMcpRecord(),
  agentsMeta = loadAgentRegistry(),
  agents,
  allowMissingEntrypoint = false,
  now = new Date(),
}) {
  if (operation !== 'configure' && operation !== 'uninstall') throw new Error(`unknown operation: ${operation}`);
  if (operation === 'configure' && mode !== 'full') {
    throw new Error(
      'compact tool mode is not supported for project setup: permission rules are per MCP tool, and compact mode only exposes godot_call, so rules like game_eval cannot require confirmation. Use full mode.'
    );
  }
  if (!Array.isArray(agents) || agents.length === 0) throw new Error('no agents selected');
  for (const id of agents) {
    if (!agentsMeta[id]) throw new Error(`unknown agent: ${id}`);
  }
  const selectedAgents = Object.keys(agentsMeta).filter((id) => agents.includes(id));
  if (!existsSync(projectDir) || !statSync(projectDir).isDirectory()) {
    throw new Error(`project folder does not exist: ${projectDir}`);
  }
  const projectAbs = canonicalPath(projectDir);
  const forbidden = forbiddenAllowedDirReason(projectAbs);
  if (forbidden) {
    throw new Error(`refusing to allow project folder ${projectAbs}: it is ${forbidden}. Create a dedicated project folder and use that folder only.`);
  }
  const selected = new Set(selectedAgents);
  const entries = [];
  const skipped = [];
  const addFile = (kind, filePath, opAgents, existingRaw, nextRaw) => {
    entries.push(planFileEntry({ kind, filePath, agents: opAgents, existingRaw, nextRaw, now }));
  };
  const readExisting = (filePath) => (existsSync(filePath) ? readFileSync(filePath, 'utf8') : null);
  const resultToNext = (result) => (result === undefined ? undefined : result === DELETE_FILE ? DELETE_FILE : serializeJson(result));

  let params = null;
  if (operation === 'configure') {
    if (!godotPath) throw new Error('a Godot executable path is required (--godot <path> or GODOT_PATH for this command)');
    const godotAbs = canonicalPath(godotPath);
    if (!existsSync(godotAbs) || !statSync(godotAbs).isFile()) {
      throw new Error(`Godot executable not found: ${godotAbs}`);
    }
    if (!install || !install.entrypoint) {
      throw new Error('the Godot MCP server is not installed; run setup without --project first or let this command install it');
    }
    if (!allowMissingEntrypoint && !existsSync(install.entrypoint)) {
      throw new Error('the Godot MCP server is not installed; run setup without --project first or let this command install it');
    }
    params = {
      nodePath: install.nodePath || process.execPath,
      entrypoint: path.resolve(install.entrypoint),
      godotPath: godotAbs,
      allowedDir: projectAbs,
      mode,
    };
  }

  // OpenCode
  if (selected.has('opencode')) {
    const filePath = path.join(projectAbs, 'opencode.json');
    const existingRaw = readExisting(filePath);
    let nextRaw;
    if (operation === 'configure') {
      const existing = existingRaw === null ? undefined : parseJsonForConfig(filePath, existingRaw);
      const entry = buildGodotServerEntry(params);
      const rules = buildGodotPermissionRules(record, mode);
      nextRaw = serializeJson(mergeOpenCodeConfig(existing, entry, rules));
    } else if (existingRaw !== null) {
      const existing = parseJsonForConfig(filePath, existingRaw);
      nextRaw = resultToNext(removeOpenCodeGodotConfig(existing, filePath));
    }
    addFile('opencode-config', filePath, ['opencode'], existingRaw, nextRaw);
  }

  // Shared portable .mcp.json: Claude Code, GitHub Copilot CLI, VS Code Copilot
  const portableAgents = PORTABLE_MCP_CONFIG_AGENTS.filter((id) => selected.has(id));
  if (portableAgents.length > 0) {
    const filePath = path.join(projectAbs, '.mcp.json');
    const existingRaw = readExisting(filePath);
    let nextRaw;
    if (operation === 'configure') {
      const existing = existingRaw === null ? undefined : parseJsonForConfig(filePath, existingRaw);
      const restrictTools = selected.has('copilot-cli') || selected.has('vscode');
      const entry = buildPortableMcpServerEntry({
        ...params,
        tools: restrictTools ? record.permissionPolicy.readOnly : undefined,
      });
      nextRaw = serializeJson(mergeServerConfigObject(existing, entry, { label: '.mcp.json' }));
    } else if (existingRaw !== null) {
      const existing = parseJsonForConfig(filePath, existingRaw);
      nextRaw = resultToNext(removeServerFromConfig(existing, { label: '.mcp.json' }));
    }
    addFile('portable-mcp-config', filePath, portableAgents, existingRaw, nextRaw);
  }

  // Claude Code project settings (per-tool allow/ask)
  if (selected.has('claude-code')) {
    const filePath = path.join(projectAbs, '.claude', 'settings.json');
    const existingRaw = readExisting(filePath);
    let nextRaw;
    if (operation === 'configure') {
      const existing = existingRaw === null ? undefined : parseJsonForConfig(filePath, existingRaw);
      nextRaw = serializeJson(mergeClaudeSettings(existing, record));
    } else if (existingRaw !== null) {
      const existing = parseJsonForConfig(filePath, existingRaw);
      nextRaw = resultToNext(removeClaudeGodotSettings(existing));
    }
    addFile('claude-settings', filePath, ['claude-code'], existingRaw, nextRaw);
  }

  // Codex config.toml
  if (selected.has('codex')) {
    const filePath = path.join(projectAbs, '.codex', 'config.toml');
    const existingRaw = readExisting(filePath);
    let nextRaw;
    if (operation === 'configure') {
      nextRaw = mergeCodexConfig(existingRaw === null ? '' : existingRaw, params, record);
    } else if (existingRaw !== null) {
      const result = uninstallCodexConfig(existingRaw);
      nextRaw = result === undefined ? undefined : result === DELETE_FILE ? DELETE_FILE : result;
    }
    addFile('codex-config', filePath, ['codex'], existingRaw, nextRaw);
  }

  // Gemini CLI settings
  if (selected.has('gemini-cli')) {
    const filePath = path.join(projectAbs, '.gemini', 'settings.json');
    const existingRaw = readExisting(filePath);
    let nextRaw;
    if (operation === 'configure') {
      const existing = existingRaw === null ? undefined : parseJsonForConfig(filePath, existingRaw);
      const entry = buildGeminiGodotEntry({ ...params, record });
      nextRaw = serializeJson(mergeServerConfigObject(existing, entry, { label: '.gemini/settings.json' }));
    } else if (existingRaw !== null) {
      const existing = parseJsonForConfig(filePath, existingRaw);
      nextRaw = resultToNext(removeServerFromConfig(existing, { label: '.gemini/settings.json' }));
    }
    addFile('gemini-settings', filePath, ['gemini-cli'], existingRaw, nextRaw);
  }

  // Antigravity workspace MCP config
  if (selected.has('antigravity')) {
    const filePath = path.join(projectAbs, '.agents', 'mcp_config.json');
    const existingRaw = readExisting(filePath);
    let nextRaw;
    if (operation === 'configure') {
      const existing = existingRaw === null ? undefined : parseJsonForConfig(filePath, existingRaw);
      const entry = buildAntigravityGodotEntry({ ...params, record });
      nextRaw = serializeJson(mergeServerConfigObject(existing, entry, { label: '.agents/mcp_config.json' }));
    } else if (existingRaw !== null) {
      const existing = parseJsonForConfig(filePath, existingRaw);
      nextRaw = resultToNext(removeServerFromConfig(existing, { label: '.agents/mcp_config.json' }));
    }
    addFile('antigravity-config', filePath, ['antigravity'], existingRaw, nextRaw);
  }

  for (const id of selectedAgents) {
    const meta = agentsMeta[id];
    if (meta.enforcement === 'skipped' || !meta.mcpConfig) {
      skipped.push({ agent: id, reason: meta.skipReason || 'MCP configuration is not supported for this agent' });
    }
  }

  // Project-level skill copies, deduplicated across agents that share a skill directory.
  // Real directories are copied instead of junctions/symlinks because at least Antigravity
  // does not follow Windows junctions when discovering skills.
  const skillSourceHash = skillContentHash(SKILL_DIR);
  const skillTargets = new Map();
  for (const id of selectedAgents) {
    const meta = agentsMeta[id];
    for (const dir of Array.isArray(meta.skillDirs) ? meta.skillDirs : []) {
      const target = path.resolve(projectAbs, dir, 'mobile-godot');
      if (!skillTargets.has(target)) skillTargets.set(target, []);
      skillTargets.get(target).push(id);
    }
  }
  for (const [target, skillAgents] of skillTargets.entries()) {
    entries.push(planSkillEntry({ target, agents: skillAgents, source: SKILL_DIR, sourceHash: skillSourceHash, operation, now }));
  }

  return {
    operation,
    projectDir: projectAbs,
    agents: selectedAgents,
    entries,
    skipped,
    now,
    stamp: timestamp(now),
    mode,
    params,
  };
}

export function applyProjectPlan(plan) {
  for (const entry of plan.entries) {
    if (entry.kind === 'skill') {
      if (entry.status === 'update' || entry.status === 'replace') {
        const backup = entry.plannedBackupPath && !existsSync(entry.plannedBackupPath)
          ? entry.plannedBackupPath
          : nextBackupPath(entry.path, plan.stamp);
        renameSync(entry.path, backup);
        entry.backupPath = backup;
      }
      if (entry.status === 'install') {
        // Replace a legacy junction/symlink to our own skill folder without keeping it.
        const info = inspectSkillTarget(entry.path, entry.source, entry.sourceHash);
        if (info.exists && info.isLink && info.pointsToUs) unlinkSync(entry.path);
        copySkillDirectory(entry, plan);
      } else if (entry.status === 'update' || entry.status === 'replace') {
        copySkillDirectory(entry, plan);
      } else if (entry.status === 'remove') {
        const info = inspectSkillTarget(entry.path, entry.source, entry.sourceHash);
        if (info.exists && info.isLink && info.pointsToUs) unlinkSync(entry.path);
        else if (info.exists && info.managed) rmSync(entry.path, { recursive: true, force: true });
      }
      continue;
    }
    if (entry.status === 'update' || entry.status === 'delete') {
      const backup = entry.plannedBackupPath && !existsSync(entry.plannedBackupPath)
        ? entry.plannedBackupPath
        : nextBackupPath(entry.path, plan.stamp);
      copyFileSync(entry.path, backup);
      entry.backupPath = backup;
    }
    if (entry.status === 'delete') {
      rmSync(entry.path, { force: true });
    } else if (entry.status === 'create' || entry.status === 'update') {
      mkdirSync(path.dirname(entry.path), { recursive: true });
      writeFileSync(entry.path, entry.nextRaw, 'utf8');
    }
  }
  return plan;
}

export function configureProjectAgents(options) {
  const plan = planProjectChanges({ ...options, operation: 'configure' });
  return options.dryRun ? plan : applyProjectPlan(plan);
}

export function uninstallProjectAgents(options) {
  const plan = planProjectChanges({ ...options, operation: 'uninstall' });
  return options.dryRun ? plan : applyProjectPlan(plan);
}
