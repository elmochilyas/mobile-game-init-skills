#!/usr/bin/env node
/**
 * Godot MCP doctor.
 *
 *   node skills/mobile-godot/scripts/doctor.mjs --project <game-folder>
 *
 * Reads <game-folder>/opencode.json (written by setup.mjs), then checks:
 *   1. The local godot MCP entry is well formed and pinned to the registry version.
 *   2. GODOT_PATH exists and GODOT_MCP_ALLOWED_DIRS is exactly this project folder
 *      (never the home folder or Desktop).
 *   3. OpenCode permission rules allow only read-only tools; game_eval and every
 *      other tool that can change files or game state resolve to "ask".
 *   4. The MCP server starts, completes an initialize handshake, lists its tools,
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
  canonicalPath,
  effectivePermission,
  forbiddenAllowedDirReason,
  loadGodotMcpRecord,
  packageVersionOf,
  permissionActionName,
  resultText,
  samePath,
  splitAllowedDirs,
} from './lib.mjs';

const USAGE = `Usage:
  node skills/mobile-godot/scripts/doctor.mjs --project <game-folder>

Checks the project's opencode.json godot MCP entry, permission rules, allowed folder,
server handshake, Godot reachability (get_godot_version) and outside-folder rejection.`;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') out.help = true;
    else if (arg === '--project') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) throw new Error('--project needs a value');
      out.project = value;
      i += 1;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return out;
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

    const configPath = path.join(projectAbs, 'opencode.json');
    if (!existsSync(configPath)) throw new Error(`missing ${configPath}; run setup.mjs --project "${projectAbs}" --godot <exe>`);
    let config;
    try {
      config = JSON.parse(readFileSync(configPath, 'utf8'));
    } catch (error) {
      throw new Error(`invalid JSON in ${configPath}: ${error.message}`);
    }
    const entry = config?.mcp?.servers?.[SERVER_NAME];
    check('opencode.json has mcp.servers.godot', Boolean(entry), configPath);
    if (!entry) throw new Error('no mcp.servers.godot entry');
    check('server type is local', entry.type === 'local', String(entry.type));
    check('command has executable and entrypoint', Array.isArray(entry.command) && entry.command.length >= 2 && typeof entry.command[0] === 'string' && typeof entry.command[1] === 'string');
    if (!Array.isArray(entry.command) || entry.command.length < 2) throw new Error('invalid command array');
    check('node executable exists', existsSync(entry.command[0]), entry.command[0]);
    check('server entrypoint exists', existsSync(entry.command[1]), entry.command[1]);
    let installedVersion = null;
    if (existsSync(entry.command[1])) {
      try {
        installedVersion = packageVersionOf(entry.command[1]);
      } catch (error) {
        installedVersion = `unreadable package.json: ${error.message}`;
      }
      check('installed server version matches registry', installedVersion === record.version, `${installedVersion} (registry ${record.version})`);
    }
    const environment = entry.environment && typeof entry.environment === 'object' ? entry.environment : {};
    const godotPath = environment.GODOT_PATH;
    check('GODOT_PATH is set and exists', Boolean(godotPath) && existsSync(godotPath), godotPath || '(missing)');
    const allowed = splitAllowedDirs(environment.GODOT_MCP_ALLOWED_DIRS);
    const onlyProject = allowed.length === 1 && samePath(allowed[0], projectAbs) && !forbiddenAllowedDirReason(allowed[0]);
    check('GODOT_MCP_ALLOWED_DIRS is this project folder only', onlyProject, environment.GODOT_MCP_ALLOWED_DIRS || '(missing)');
    const mode = environment.GODOT_MCP_TOOL_MODE || 'full';
    check('tool mode is full (per-tool permissions enforceable)', mode === 'full', mode);
    const permissions = Array.isArray(config.permissions) ? config.permissions : null;
    check('opencode.json has permissions rules', Boolean(permissions && permissions.length > 0), permissions ? `${permissions.length} rules` : 'missing');
    if (!permissions) throw new Error('missing permissions rules');
    const permissionProblems = [];
    for (const tool of record.permissionPolicy.readOnly) {
      if (effectivePermission(permissions, permissionActionName(tool)) !== 'allow') permissionProblems.push(`${tool} should be allow`);
    }
    for (const tool of record.permissionPolicy.requireConfirmation) {
      if (effectivePermission(permissions, permissionActionName(tool)) !== 'ask') permissionProblems.push(`${tool} should be ask`);
    }
    if (effectivePermission(permissions, permissionActionName('run_project')) !== 'ask') permissionProblems.push('run_project should be ask');
    check('permission rules require confirmation for game_eval and delete/overwrite tools', permissionProblems.length === 0, permissionProblems.join('; ') || `${record.permissionPolicy.readOnly.length} read-only allow, ${record.permissionPolicy.requireConfirmation.length} explicit ask`);

    if (!existsSync(entry.command[0]) || !existsSync(entry.command[1]) || !godotPath || !existsSync(godotPath) || !onlyProject || mode !== 'full') {
      throw new Error('local configuration checks failed; not starting the server');
    }

    client = new McpStdioClient({
      command: entry.command,
      env: { ...process.env, ...environment },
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
    const readOnly = new Set(record.permissionPolicy.readOnly);
    const liveProblems = [];
    for (const tool of tools) {
      const expected = readOnly.has(tool.name) ? 'allow' : 'ask';
      const actual = effectivePermission(permissions, permissionActionName(tool.name));
      if (actual !== expected) liveProblems.push(`${tool.name}: expected ${expected}, got ${actual}`);
    }
    check('every live MCP tool resolves to allow (read-only) or ask (everything else)', liveProblems.length === 0, liveProblems.slice(0, 6).join('; '));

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
