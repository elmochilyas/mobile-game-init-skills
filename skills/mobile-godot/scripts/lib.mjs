// Shared helpers for the Godot MCP setup and doctor commands.
// Node 20+ built-ins only: no global installs, no changes to environment variables.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, '..', '..', '..');
export const REGISTRY_PATH = path.join(REPO_ROOT, 'registry', 'mcp-servers.json');
export const SERVER_NAME = 'godot';
export const TOOL_PREFIX = 'godot_';

export function loadGodotMcpRecord(registryPath = REGISTRY_PATH) {
  if (!existsSync(registryPath)) {
    throw new Error(`registry/mcp-servers.json not found at ${registryPath}; run this command from a mobile-game-init-skills checkout`);
  }
  const registry = JSON.parse(readFileSync(registryPath, 'utf8'));
  const record = (registry.servers || []).find((server) => server.id === 'godot-mcp');
  if (!record) throw new Error('registry/mcp-servers.json has no godot-mcp record');
  for (const key of ['version', 'licence', 'source', 'sourceCommit', 'releaseUrl', 'download', 'permissionPolicy']) {
    if (!record[key]) throw new Error(`registry godot-mcp record is missing ${key}`);
  }
  if (!record.download.url || !record.download.sha256 || !record.download.size) {
    throw new Error('registry godot-mcp download record needs url, sha256 and size');
  }
  if (record.selectedToolMode !== 'full') {
    throw new Error('registry godot-mcp must select full tool mode so OpenCode can enforce per-tool permissions');
  }
  return record;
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
