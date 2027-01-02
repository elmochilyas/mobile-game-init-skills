#!/usr/bin/env node
/**
 * Godot MCP doctor.
 *
 *   node skills/mobile-godot/scripts/doctor.mjs --project <game-folder>
 *   node skills/mobile-godot/scripts/doctor.mjs --project <game-folder> --agent all
 *   node skills/mobile-godot/scripts/doctor.mjs --project <game-folder> --agent opencode,claude-code
 *
 * Reads the project configs written by setup.mjs and checks:
 *   1. The local godot MCP entry is well formed and pinned to the registry version.
 *   2. GODOT_PATH exists and GODOT_MCP_ALLOWED_DIRS is exactly this project folder
 *      (never the home folder or Desktop) with only the three non-secret env vars.
 *   3. Each agent's enforced policy:
 *        - OpenCode / Claude Code: read-only allow, every other tool ask.
 *        - Codex: default approval prompt, read-only approve.
 *        - Gemini CLI / Copilot CLI / VS Code / Antigravity: only read-only tools exposed.
 *        - Cursor: MCP skipped (must not be configured).
 *   4. The mobile-godot skill is available in each agent's project skill folder.
 *   5. The MCP server starts (once), completes an initialize handshake, lists its tools,
 *      answers get_godot_version from the real Godot binary, rejects a path outside
 *      the allowed project folder, and (when project.godot exists) reads project info.
 *
 * Exit code 0 only when every check passes.
 */

import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  McpStdioClient,
  SERVER_NAME,
  allGodotToolNames,
  canonicalPath,
  claudeToolPermission,
  detectInstalledAgents,
  effectivePermission,
  forbiddenAllowedDirReason,
  loadAgentRegistry,
  loadGodotMcpRecord,
  nonReadOnlyTools,
  normalizeAgentSelection,
  packageVersionOf,
  parseCodexGodotConfig,
  permissionActionName,
  resultText,
  samePath,
  splitAllowedDirs,
} from './lib.mjs';

const USAGE = `Usage:
  node skills/mobile-godot/scripts/doctor.mjs --project <game-folder> [--agent <list|auto|all>]

Options:
  --project <folder>   Project folder configured by setup.mjs
  --agent <list>       Comma-separated agent ids, "auto" (installed agents), or "all"
                       (default: opencode)
                       ids: opencode, claude-code, codex, gemini-cli, copilot-cli, vscode, antigravity, cursor

Checks each selected agent's config and permissions, then starts the Godot MCP server
once and verifies handshake, get_godot_version, outside-folder rejection and project info.`;

const EXPECTED_ENV_KEYS = ['GODOT_PATH', 'GODOT_MCP_ALLOWED_DIRS', 'GODOT_MCP_TOOL_MODE'];

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') out.help = true;
    else if (arg === '--project' || arg === '--agent') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) throw new Error(`${arg} needs a value`);
      out[arg.slice(2)] = value;
      i += 1;
    } else if (arg.startsWith('--project=') || arg.startsWith('--agent=')) {
      const [key, ...rest] = arg.slice(2).split('=');
      if (!rest.join('=')) throw new Error(`--${key} needs a value`);
      out[key] = rest.join('=');
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return out;
}

function sameSet(actual, expected) {
  if (!Array.isArray(actual) || !Array.isArray(expected)) return false;
  const a = new Set(actual);
  const b = new Set(expected);
  if (a.size !== b.size) return false;
  for (const value of a) if (!b.has(value)) return false;
  return true;
}

function readJsonFile(filePath, projectAbs) {
  if (!existsSync(filePath)) {
    throw new Error(`missing ${filePath}; run setup.mjs --project "${projectAbs}" --godot <exe>`);
  }
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new Error(`invalid JSON in ${filePath}: ${error.message}`);
  }
}

function localOkFrom({ exeOk, entrypointOk, godotOk, onlyProject, modeOk, extra = true }) {
  return Boolean(exeOk && entrypointOk && godotOk && onlyProject && modeOk && extra);
}

function commonEntryChecks({ check, prefix = '', exe, entrypoint, env, projectAbs, record }) {
  const environment = env && typeof env === 'object' && !Array.isArray(env) ? env : {};
  const exeOk = typeof exe === 'string' && exe.length > 0 && existsSync(exe);
  check(`${prefix}node executable exists`, exeOk, typeof exe === 'string' ? exe : '(missing)');
  const entrypointOk = typeof entrypoint === 'string' && entrypoint.length > 0 && existsSync(entrypoint);
  check(`${prefix}server entrypoint exists`, entrypointOk, typeof entrypoint === 'string' ? entrypoint : '(missing)');
  if (entrypointOk) {
    let installedVersion = null;
    try {
      installedVersion = packageVersionOf(entrypoint);
    } catch (error) {
      installedVersion = `unreadable package.json: ${error.message}`;
    }
    check(`${prefix}installed server version matches registry`, installedVersion === record.version, `${installedVersion} (registry ${record.version})`);
  }
  const envKeys = Object.keys(environment);
  const onlyExpectedKeys = envKeys.length === EXPECTED_ENV_KEYS.length && EXPECTED_ENV_KEYS.every((key) => envKeys.includes(key));
  check(`${prefix}server env contains only the three non-secret GODOT_* variables`, onlyExpectedKeys, envKeys.join(', ') || '(missing)');
  const godotPath = environment.GODOT_PATH;
  const godotOk = Boolean(godotPath) && typeof godotPath === 'string' && existsSync(godotPath);
  check(`${prefix}GODOT_PATH is set and exists`, godotOk, godotPath || '(missing)');
  const allowed = splitAllowedDirs(environment.GODOT_MCP_ALLOWED_DIRS);
  const onlyProject = allowed.length === 1 && samePath(allowed[0], projectAbs) && !forbiddenAllowedDirReason(allowed[0]);
  check(`${prefix}GODOT_MCP_ALLOWED_DIRS is this project folder only`, onlyProject, environment.GODOT_MCP_ALLOWED_DIRS || '(missing)');
  const mode = environment.GODOT_MCP_TOOL_MODE || 'full';
  const modeOk = mode === 'full';
  check(`${prefix}tool mode is full (per-tool permissions enforceable)`, modeOk, mode);
  return {
    exeOk,
    entrypointOk,
    godotOk,
    onlyProject,
    modeOk,
    localOk: localOkFrom({ exeOk, entrypointOk, godotOk, onlyProject, modeOk }),
  };
}

function checkSkillAvailable({ check, projectAbs, agent, meta }) {
  const skillDir = Array.isArray(meta.skillDirs) && meta.skillDirs.length > 0 ? meta.skillDirs[0] : null;
  if (!skillDir) {
    check(`${agent}: project skill directory is declared`, false, 'no skillDirs in registry');
    return;
  }
  const skillFile = path.join(projectAbs, skillDir, 'mobile-godot', 'SKILL.md');
  let ok = existsSync(skillFile);
  let detail = skillFile;
  if (ok) {
    try {
      const text = readFileSync(skillFile, 'utf8');
      if (!/name:\s*mobile-godot/.test(text)) {
        ok = false;
        detail = `${skillFile} has no mobile-godot name`;
      }
    } catch (error) {
      ok = false;
      detail = `${skillFile} unreadable: ${error.message}`;
    }
  } else {
    detail = `(missing ${skillFile})`;
  }
  check(`${agent}: mobile-godot skill is available in ${skillDir}`, ok, detail);
}

function validateOpenCode({ projectAbs, record, check }) {
  const configPath = path.join(projectAbs, 'opencode.json');
  const config = readJsonFile(configPath, projectAbs);
  const entry = config?.mcp?.servers?.[SERVER_NAME];
  check('opencode.json has mcp.servers.godot', Boolean(entry), configPath);
  if (!entry) throw new Error('no mcp.servers.godot entry');
  check('server type is local', entry.type === 'local', String(entry.type));
  const commandOk = Array.isArray(entry.command) && entry.command.length >= 2 && typeof entry.command[0] === 'string' && typeof entry.command[1] === 'string';
  check('command has executable and entrypoint', commandOk);
  if (!commandOk) throw new Error('invalid command array');
  const environment = entry.environment && typeof entry.environment === 'object' ? entry.environment : {};
  const common = commonEntryChecks({
    check,
    prefix: '',
    exe: entry.command[0],
    entrypoint: entry.command[1],
    env: environment,
    projectAbs,
    record,
  });
  const permissions = Array.isArray(config.permissions) ? config.permissions : null;
  check('opencode.json has permissions rules', Boolean(permissions && permissions.length > 0), permissions ? `${permissions.length} rules` : 'missing');
  if (!permissions) throw new Error('missing permissions rules');
  const permissionProblems = [];
  for (const tool of record.permissionPolicy.readOnly) {
    if (effectivePermission(permissions, permissionActionName(tool)) !== 'allow') permissionProblems.push(`${tool} should be allow`);
  }
  for (const tool of nonReadOnlyTools(record)) {
    if (effectivePermission(permissions, permissionActionName(tool)) !== 'ask') permissionProblems.push(`${tool} should be ask`);
  }
  check(
    'permission rules require confirmation for game_eval and delete/overwrite tools',
    permissionProblems.length === 0,
    permissionProblems.join('; ') || `${record.permissionPolicy.readOnly.length} read-only allow, ${nonReadOnlyTools(record).length} ask`
  );
  return {
    agent: 'opencode',
    normalized: { exe: entry.command[0], entrypoint: entry.command[1], env: environment },
    localOk: common.localOk,
    liveCheck(tools, checkLive) {
      const readOnly = new Set(record.permissionPolicy.readOnly);
      const liveProblems = [];
      for (const tool of tools) {
        const expected = readOnly.has(tool.name) ? 'allow' : 'ask';
        const actual = effectivePermission(permissions, permissionActionName(tool.name));
        if (actual !== expected) liveProblems.push(`${tool.name}: expected ${expected}, got ${actual}`);
      }
      checkLive(
        'every live MCP tool resolves to allow (read-only) or ask (everything else)',
        liveProblems.length === 0,
        liveProblems.slice(0, 6).join('; ')
      );
    },
  };
}

function validateClaude({ projectAbs, record, check }) {
  const mcpPath = path.join(projectAbs, '.mcp.json');
  const config = readJsonFile(mcpPath, projectAbs);
  const entry = config?.mcpServers?.[SERVER_NAME];
  check('claude-code: .mcp.json has mcpServers.godot', Boolean(entry), mcpPath);
  if (!entry) throw new Error('no mcpServers.godot entry in .mcp.json');
  const typeOk = entry.type === 'stdio';
  check('claude-code: server type is stdio', typeOk, String(entry.type));
  const commandOk = typeof entry.command === 'string' && Array.isArray(entry.args) && entry.args.length >= 1 && typeof entry.args[0] === 'string';
  check('claude-code: command and args are valid', commandOk);
  if (!commandOk) throw new Error('invalid .mcp.json command/args for claude-code');
  const environment = entry.env && typeof entry.env === 'object' ? entry.env : {};
  const common = commonEntryChecks({
    check,
    prefix: 'claude-code ',
    exe: entry.command,
    entrypoint: entry.args[0],
    env: environment,
    projectAbs,
    record,
  });
  const settingsPath = path.join(projectAbs, '.claude', 'settings.json');
  const settings = readJsonFile(settingsPath, projectAbs);
  check('claude-code: .claude/settings.json has permissions rules', Boolean(settings && settings.permissions && typeof settings.permissions === 'object'), settingsPath);
  const enabledOk = Array.isArray(settings.enabledMcpjsonServers) && settings.enabledMcpjsonServers.includes(SERVER_NAME);
  const disabledOk = !Array.isArray(settings.disabledMcpjsonServers) || !settings.disabledMcpjsonServers.includes(SERVER_NAME);
  check(
    'claude-code: project godot server is approved in .claude/settings.json (enabledMcpjsonServers, not disabled)',
    enabledOk && disabledOk,
    `enabled=${Array.isArray(settings.enabledMcpjsonServers) ? settings.enabledMcpjsonServers.join(', ') : 'missing'}; disabled=${Array.isArray(settings.disabledMcpjsonServers) ? settings.disabledMcpjsonServers.join(', ') : 'none'}`
  );
  const problems = [];
  for (const tool of record.permissionPolicy.readOnly) {
    if (claudeToolPermission(settings, tool) !== 'allow') problems.push(`${tool} should be allow`);
  }
  for (const tool of nonReadOnlyTools(record)) {
    if (claudeToolPermission(settings, tool) !== 'ask') problems.push(`${tool} should be ask`);
  }
  check(
    'claude-code: permission rules allow read-only tools and ask for game_eval and every other non-read-only tool',
    problems.length === 0,
    problems.slice(0, 6).join('; ') || `${record.permissionPolicy.readOnly.length} allow, ${nonReadOnlyTools(record).length} ask`
  );
  return {
    agent: 'claude-code',
    normalized: { exe: entry.command, entrypoint: entry.args[0], env: environment },
    localOk: common.localOk && typeOk && enabledOk && disabledOk,
    liveCheck(tools, checkLive) {
      const readOnly = new Set(record.permissionPolicy.readOnly);
      const liveProblems = [];
      for (const tool of tools) {
        const expected = readOnly.has(tool.name) ? 'allow' : 'ask';
        const actual = claudeToolPermission(settings, tool.name);
        if (actual !== expected) liveProblems.push(`${tool.name}: expected ${expected}, got ${actual}`);
      }
      checkLive(
        'claude-code: every live MCP tool resolves to allow (read-only) or ask (everything else)',
        liveProblems.length === 0,
        liveProblems.slice(0, 6).join('; ')
      );
    },
  };
}

function codexApprovalMode(parsed, toolName) {
  const explicit = parsed.tools[toolName] && parsed.tools[toolName].approval_mode;
  if (explicit !== undefined) return explicit;
  return parsed.main && parsed.main.default_tools_approval_mode !== undefined
    ? parsed.main.default_tools_approval_mode
    : 'prompt';
}

function validateCodex({ projectAbs, record, check }) {
  const configPath = path.join(projectAbs, '.codex', 'config.toml');
  if (!existsSync(configPath)) {
    throw new Error(`missing ${configPath}; run setup.mjs --project "${projectAbs}" --godot <exe>`);
  }
  const parsed = parseCodexGodotConfig(readFileSync(configPath, 'utf8'));
  check('codex: .codex/config.toml has [mcp_servers.godot]', Boolean(parsed.main), configPath);
  if (!parsed.main) throw new Error('no [mcp_servers.godot] section in .codex/config.toml');
  const commandOk = typeof parsed.main.command === 'string';
  check('codex: command is a string', commandOk);
  const argsOk = Array.isArray(parsed.main.args) && parsed.main.args.length >= 1 && typeof parsed.main.args[0] === 'string';
  check('codex: args contains the server entrypoint', argsOk);
  if (!commandOk || !argsOk) throw new Error('invalid [mcp_servers.godot] command/args');
  const cwdOk = typeof parsed.main.cwd === 'string' && samePath(parsed.main.cwd, projectAbs);
  check('codex: cwd is this project folder', cwdOk, typeof parsed.main.cwd === 'string' ? parsed.main.cwd : '(missing)');
  const environment = parsed.env && typeof parsed.env === 'object' ? parsed.env : {};
  const common = commonEntryChecks({
    check,
    prefix: 'codex ',
    exe: parsed.main.command,
    entrypoint: parsed.main.args[0],
    env: environment,
    projectAbs,
    record,
  });
  const defaultModeOk = parsed.main.default_tools_approval_mode === 'prompt';
  check('codex: default_tools_approval_mode is prompt', defaultModeOk, String(parsed.main.default_tools_approval_mode));
  const problems = [];
  for (const tool of record.permissionPolicy.readOnly) {
    if (codexApprovalMode(parsed, tool) !== 'approve') problems.push(`${tool} should be approve`);
  }
  for (const tool of nonReadOnlyTools(record)) {
    const explicit = parsed.tools[tool] && parsed.tools[tool].approval_mode;
    if (explicit !== undefined && explicit !== 'prompt') problems.push(`${tool} should inherit prompt, got ${explicit}`);
    if (codexApprovalMode(parsed, tool) !== 'prompt') problems.push(`${tool} should require prompt`);
  }
  for (const [tool, section] of Object.entries(parsed.tools)) {
    if (!allGodotToolNames(record).includes(tool) && section && section.approval_mode === 'approve') {
      problems.push(`unknown tool ${tool} is approved`);
    }
  }
  check(
    'codex: read-only tools approve and every other tool requires approval prompt',
    problems.length === 0,
    problems.slice(0, 6).join('; ') || `${record.permissionPolicy.readOnly.length} approve, default prompt`
  );
  return {
    agent: 'codex',
    normalized: { exe: parsed.main.command, entrypoint: parsed.main.args[0], env: environment },
    localOk: common.localOk && cwdOk,
    liveCheck(tools, checkLive) {
      const readOnly = new Set(record.permissionPolicy.readOnly);
      const liveProblems = [];
      for (const tool of tools) {
        const expected = readOnly.has(tool.name) ? 'approve' : 'prompt';
        const actual = codexApprovalMode(parsed, tool.name);
        if (actual !== expected) liveProblems.push(`${tool.name}: expected ${expected}, got ${actual}`);
      }
      checkLive(
        'codex: every live MCP tool resolves to approve (read-only) or prompt (everything else)',
        liveProblems.length === 0,
        liveProblems.slice(0, 6).join('; ')
      );
    },
  };
}

function readOnlyFilterExposed(entry, key, record, extraDenyKey) {
  const readOnly = new Set(record.permissionPolicy.readOnly);
  const listed = Array.isArray(entry[key]) ? entry[key] : [];
  const allowedSet = new Set(listed);
  return (toolName) => {
    if (!allowedSet.has(toolName)) return false;
    if (extraDenyKey && Array.isArray(entry[extraDenyKey]) && entry[extraDenyKey].includes(toolName)) return false;
    return true;
  };
}

function validateGemini({ projectAbs, record, check }) {
  const configPath = path.join(projectAbs, '.gemini', 'settings.json');
  const config = readJsonFile(configPath, projectAbs);
  const entry = config?.mcpServers?.[SERVER_NAME];
  check('gemini-cli: .gemini/settings.json has mcpServers.godot', Boolean(entry), configPath);
  if (!entry) throw new Error('no mcpServers.godot entry in .gemini/settings.json');
  const commandOk = typeof entry.command === 'string' && Array.isArray(entry.args) && entry.args.length >= 1 && typeof entry.args[0] === 'string';
  check('gemini-cli: command and args are valid', commandOk);
  if (!commandOk) throw new Error('invalid mcpServers.godot command/args');
  const cwdOk = typeof entry.cwd === 'string' && samePath(entry.cwd, projectAbs);
  check('gemini-cli: cwd is this project folder', cwdOk, typeof entry.cwd === 'string' ? entry.cwd : '(missing)');
  const environment = entry.env && typeof entry.env === 'object' ? entry.env : {};
  const common = commonEntryChecks({
    check,
    prefix: 'gemini-cli ',
    exe: entry.command,
    entrypoint: entry.args[0],
    env: environment,
    projectAbs,
    record,
  });
  const trustOk = entry.trust !== true;
  check('gemini-cli: trust is false (no bypass of tool confirmations)', trustOk, String(entry.trust));
  const includeOk = sameSet(entry.includeTools, record.permissionPolicy.readOnly);
  const excludeOk = !Array.isArray(entry.excludeTools) || !entry.excludeTools.some((tool) => record.permissionPolicy.readOnly.includes(tool));
  const unknownInclude = Array.isArray(entry.includeTools)
    ? entry.includeTools.filter((tool) => !record.permissionPolicy.readOnly.includes(tool))
    : [];
  const filterOk = includeOk && excludeOk && unknownInclude.length === 0;
  check(
    'gemini-cli: only read-only tools are exposed (game_eval and mutating tools disabled)',
    filterOk,
    filterOk
      ? `${entry.includeTools.length} read-only tools`
      : `includeTools=${Array.isArray(entry.includeTools) ? entry.includeTools.length : 'missing'}${unknownInclude.length ? `, unexpected: ${unknownInclude.slice(0, 4).join(', ')}` : ''}${excludeOk ? '' : ', excludeTools hides a read-only tool'}`
  );
  const isExposed = readOnlyFilterExposed(entry, 'includeTools', record, 'excludeTools');
  return {
    agent: 'gemini-cli',
    normalized: { exe: entry.command, entrypoint: entry.args[0], env: environment },
    localOk: common.localOk && cwdOk,
    liveCheck(tools, checkLive) {
      const readOnly = new Set(record.permissionPolicy.readOnly);
      const liveProblems = [];
      for (const tool of tools) {
        const expected = readOnly.has(tool.name);
        if (isExposed(tool.name) !== expected) liveProblems.push(`${tool.name}: expected ${expected ? 'exposed' : 'hidden'}`);
      }
      checkLive(
        'gemini-cli: every live mutating tool is hidden and every read-only tool is exposed',
        liveProblems.length === 0,
        liveProblems.slice(0, 6).join('; ') || `${readOnly.size} read-only exposed, ${tools.length - readOnly.size} hidden`
      );
    },
  };
}

function validatePortableAgent({ projectAbs, record, check, agentId, label, allowedToolsFromOwner }) {
  const configPath = path.join(projectAbs, '.mcp.json');
  const config = readJsonFile(configPath, projectAbs);
  const entry = config?.mcpServers?.[SERVER_NAME];
  check(`${label}: .mcp.json has mcpServers.godot`, Boolean(entry), configPath);
  if (!entry) throw new Error('no mcpServers.godot entry in .mcp.json');
  const typeOk = entry.type === 'stdio';
  check(`${label}: server type is stdio`, typeOk, String(entry.type));
  const commandOk = typeof entry.command === 'string' && Array.isArray(entry.args) && entry.args.length >= 1 && typeof entry.args[0] === 'string';
  check(`${label}: command and args are valid`, commandOk);
  if (!commandOk) throw new Error(`invalid .mcp.json command/args for ${label}`);
  const environment = entry.env && typeof entry.env === 'object' ? entry.env : {};
  const common = commonEntryChecks({
    check,
    prefix: `${label} `,
    exe: entry.command,
    entrypoint: entry.args[0],
    env: environment,
    projectAbs,
    record,
  });
  const toolsOk = sameSet(entry.tools, record.permissionPolicy.readOnly);
  const unexpected = Array.isArray(entry.tools)
    ? entry.tools.filter((tool) => !record.permissionPolicy.readOnly.includes(tool))
    : [];
  check(
    `${label}: tools allowlist exposes only the read-only tools (game_eval and mutating tools disabled)`,
    toolsOk && unexpected.length === 0,
    toolsOk
      ? `${entry.tools.length} read-only tools`
      : `tools=${Array.isArray(entry.tools) ? entry.tools.length : 'missing'}${unexpected.length ? `, unexpected: ${unexpected.slice(0, 4).join(', ')}` : ''}`
  );
  const allowed = new Set(Array.isArray(entry.tools) ? entry.tools : []);
  return {
    agent: agentId,
    normalized: { exe: entry.command, entrypoint: entry.args[0], env: environment },
    localOk: common.localOk && typeOk,
    liveCheck(tools, checkLive) {
      const readOnly = new Set(record.permissionPolicy.readOnly);
      const liveProblems = [];
      for (const tool of tools) {
        const expected = readOnly.has(tool.name);
        if (allowed.has(tool.name) !== expected) liveProblems.push(`${tool.name}: expected ${expected ? 'exposed' : 'hidden'}`);
      }
      checkLive(
        `${label}: every live mutating tool is hidden and every read-only tool is exposed`,
        liveProblems.length === 0,
        liveProblems.slice(0, 6).join('; ') || `${readOnly.size} read-only exposed, ${tools.length - readOnly.size} hidden`
      );
    },
  };
}

function validateAntigravity({ projectAbs, record, check }) {
  const configPath = path.join(projectAbs, '.agents', 'mcp_config.json');
  const config = readJsonFile(configPath, projectAbs);
  const entry = config?.mcpServers?.[SERVER_NAME];
  check('antigravity: .agents/mcp_config.json has mcpServers.godot', Boolean(entry), configPath);
  if (!entry) throw new Error('no mcpServers.godot entry in .agents/mcp_config.json');
  const commandOk = typeof entry.command === 'string' && Array.isArray(entry.args) && entry.args.length >= 1 && typeof entry.args[0] === 'string';
  check('antigravity: command and args are valid', commandOk);
  if (!commandOk) throw new Error('invalid mcpServers.godot command/args');
  const cwdOk = typeof entry.cwd === 'string' && samePath(entry.cwd, projectAbs);
  check('antigravity: cwd is this project folder', cwdOk, typeof entry.cwd === 'string' ? entry.cwd : '(missing)');
  const enabledOk = entry.disabled !== true;
  check('antigravity: server is not disabled', enabledOk, entry.disabled === true ? 'disabled' : 'enabled');
  const environment = entry.env && typeof entry.env === 'object' ? entry.env : {};
  const common = commonEntryChecks({
    check,
    prefix: 'antigravity ',
    exe: entry.command,
    entrypoint: entry.args[0],
    env: environment,
    projectAbs,
    record,
  });
  const enabledToolsOk = sameSet(entry.enabledTools, record.permissionPolicy.readOnly);
  const unexpected = Array.isArray(entry.enabledTools)
    ? entry.enabledTools.filter((tool) => !record.permissionPolicy.readOnly.includes(tool))
    : [];
  const disabledToolsOk = !Array.isArray(entry.disabledTools)
    || !entry.disabledTools.some((tool) => record.permissionPolicy.readOnly.includes(tool));
  const filterOk = enabledToolsOk && unexpected.length === 0 && disabledToolsOk;
  check(
    'antigravity: enabledTools contains only read-only tools (game_eval and mutating tools hidden)',
    filterOk,
    filterOk
      ? `${entry.enabledTools.length} read-only tools`
      : `enabledTools=${Array.isArray(entry.enabledTools) ? entry.enabledTools.length : 'missing'}${unexpected.length ? `, unexpected: ${unexpected.slice(0, 4).join(', ')}` : ''}${disabledToolsOk ? '' : ', disabledTools hides a read-only tool'}`
  );
  const isExposed = readOnlyFilterExposed(entry, 'enabledTools', record, 'disabledTools');
  return {
    agent: 'antigravity',
    normalized: { exe: entry.command, entrypoint: entry.args[0], env: environment },
    localOk: common.localOk && cwdOk && enabledOk,
    liveCheck(tools, checkLive) {
      const readOnly = new Set(record.permissionPolicy.readOnly);
      const liveProblems = [];
      for (const tool of tools) {
        const expected = readOnly.has(tool.name);
        if (isExposed(tool.name) !== expected) liveProblems.push(`${tool.name}: expected ${expected ? 'exposed' : 'hidden'}`);
      }
      checkLive(
        'antigravity: every live mutating tool is hidden and every read-only tool is enabled',
        liveProblems.length === 0,
        liveProblems.slice(0, 6).join('; ') || `${readOnly.size} read-only enabled, ${tools.length - readOnly.size} hidden`
      );
    },
  };
}

function validateCursor({ projectAbs, check }) {
  const cursorConfigPath = path.join(projectAbs, '.cursor', 'mcp.json');
  let configured = false;
  if (existsSync(cursorConfigPath)) {
    const raw = readFileSync(cursorConfigPath, 'utf8');
    try {
      const parsed = JSON.parse(raw);
      configured = Boolean(parsed && parsed.mcpServers && typeof parsed.mcpServers === 'object' && parsed.mcpServers[SERVER_NAME]);
    } catch {
      configured = /"mcpServers"[\s\S]*?"godot"\s*:/.test(raw);
    }
  }
  check(
    'cursor: MCP is skipped and no godot server is configured',
    !configured,
    configured ? `${cursorConfigPath} contains a godot server; remove it (cursor cannot enforce project-level per-tool confirmation)` : '(not configured)'
  );
  return { agent: 'cursor', normalized: null, localOk: true, skipped: true };
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`error: ${error.message}\n\n${USAGE}`);
    process.exit(1);
  }
  if (args.help) {
    console.log(USAGE);
    return;
  }
  if (!args.project) {
    console.error(`--project is required\n\n${USAGE}`);
    process.exit(1);
  }
  const record = loadGodotMcpRecord();
  const agentsMeta = loadAgentRegistry();
  let agents;
  if (args.agent === undefined) {
    agents = ['opencode'];
  } else {
    const normalized = normalizeAgentSelection(args.agent, agentsMeta);
    if (normalized.mode === 'explicit') {
      agents = normalized.agents;
    } else {
      const detected = detectInstalledAgents(agentsMeta);
      agents = detected.length > 0 ? detected : ['opencode'];
    }
  }
  if (agents.length > 1 || agents[0] !== 'opencode') {
    console.log(`agents: ${agents.join(', ')}`);
  }
  const projectAbs = canonicalPath(args.project);
  const checks = [];
  const check = (name, ok, detail = '') => {
    checks.push({ name, ok: Boolean(ok), detail });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`);
  };
  let client = null;

  try {
    check('project folder exists', existsSync(projectAbs) && statSync(projectAbs).isDirectory(), projectAbs);
    const forbidden = forbiddenAllowedDirReason(projectAbs);
    check('project folder is not home/Desktop/root', !forbidden, forbidden || projectAbs);

    for (const agent of agents) {
      checkSkillAvailable({ check, projectAbs, agent, meta: agentsMeta[agent] });
    }

    const results = [];
    for (const agent of agents) {
      const meta = agentsMeta[agent];
      if (meta.enforcement === 'skipped' || !meta.mcpConfig) {
        results.push(validateCursor({ projectAbs, check }));
      } else if (agent === 'opencode') {
        results.push(validateOpenCode({ projectAbs, record, check }));
      } else if (agent === 'claude-code') {
        results.push(validateClaude({ projectAbs, record, check }));
      } else if (agent === 'codex') {
        results.push(validateCodex({ projectAbs, record, check }));
      } else if (agent === 'gemini-cli') {
        results.push(validateGemini({ projectAbs, record, check }));
      } else if (agent === 'copilot-cli') {
        results.push(validatePortableAgent({ projectAbs, record, check, agentId: 'copilot-cli', label: 'copilot-cli' }));
      } else if (agent === 'vscode') {
        results.push(validatePortableAgent({ projectAbs, record, check, agentId: 'vscode', label: 'vscode' }));
      } else if (agent === 'antigravity') {
        results.push(validateAntigravity({ projectAbs, record, check }));
      } else {
        throw new Error(`doctor has no validator for agent "${agent}"`);
      }
    }

    const withMCP = results.filter((result) => result.normalized);
    const localProblems = results.filter((result) => !result.skipped && (!result.normalized || !result.localOk));
    if (localProblems.length > 0) {
      throw new Error('local configuration checks failed; not starting the server');
    }
    if (withMCP.length === 0) {
      console.log('SKIP MCP server checks: no selected agent uses the MCP');
    } else {
      const server = withMCP[0].normalized;
      client = new McpStdioClient({
        command: [server.exe, server.entrypoint],
        env: { ...process.env, ...server.env },
        cwd: projectAbs,
        timeoutMs: 45000,
      });
      client.start();
      const init = await client.initialize();
      const serverInfo = init?.serverInfo || {};
      check('MCP server starts and answers initialize', serverInfo.name === 'godot-mcp', `${serverInfo.name || '?'} ${serverInfo.version || '?'} (protocol ${init?.protocolVersion || '?'})`);
      check('MCP server version matches registry', serverInfo.version === record.version, `${serverInfo.version || '?'} (registry ${record.version})`);

      const tools = await client.listTools();
      const expectedCount = record.toolModes.full.tools;
      check('MCP tools/list returns full tool set', tools.length === expectedCount, `${tools.length} tools (expected ${expectedCount})`);
      check('game_eval is exposed as its own tool', tools.some((tool) => tool.name === 'game_eval'));

      for (const result of results) {
        if (result.liveCheck) result.liveCheck(tools, check);
      }

      const godotPath = server.env.GODOT_PATH;
      const versionResult = await client.callTool('get_godot_version', {});
      const versionText = resultText(versionResult).trim();
      const versionOk = !versionResult?.isError && /^\d+\.\d+/.test(versionText);
      check('MCP server reaches Godot (get_godot_version)', versionOk, versionText || JSON.stringify(versionResult));
      check('Godot reports tested 4.8 line', versionOk && versionText.startsWith('4.8'), versionText);
      check('Godot executable exists', existsSync(godotPath), godotPath);

      const parent = path.dirname(projectAbs);
      const outside = await client.callTool('list_projects', { directory: parent });
      const outsideText = resultText(outside).trim();
      check('MCP server rejects a folder outside GODOT_MCP_ALLOWED_DIRS', Boolean(outside?.isError) && /outside the allowed roots/i.test(outsideText), outsideText.slice(0, 160));

      const projectFile = path.join(projectAbs, 'project.godot');
      if (existsSync(projectFile)) {
        const info = await client.callTool('get_project_info', { projectPath: projectAbs });
        const infoText = resultText(info).trim();
        check('MCP server reads this Godot project (get_project_info)', !info?.isError && infoText.length > 0, infoText.replace(/\s+/g, ' ').slice(0, 160));
      } else {
        console.log('SKIP get_project_info: no project.godot yet in this folder');
      }
    }
  } catch (error) {
    checks.push({ name: 'doctor', ok: false, detail: error.message });
    console.log(`FAIL doctor: ${error.message}`);
    if (client && client.stderr.trim()) console.log(`server stderr: ${client.stderr.trim().slice(-800)}`);
    process.exitCode = 1;
  } finally {
    if (client) client.close();
  }

  const failed = checks.filter((item) => !item.ok);
  console.log('');
  if (failed.length > 0) {
    console.log(`RESULT: FAIL (${failed.length} of ${checks.length} checks failed)`);
    process.exitCode = 1;
  } else {
    console.log(`RESULT: PASS (${checks.length} checks passed)`);
  }
}

main().catch((error) => {
  console.error(`doctor error: ${error.message}`);
  process.exit(1);
});
