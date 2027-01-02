#!/usr/bin/env node
/**
 * Explicit setup for tugcantopaloglu/godot-mcp v3.5.0.
 *
 *   node skills/mobile-godot/scripts/setup.mjs
 *   node skills/mobile-godot/scripts/setup.mjs --project <game-folder> --godot <Godot console exe>
 *   node skills/mobile-godot/scripts/setup.mjs --project <game-folder> --godot <exe> --agent auto|all|<list> --dry-run
 *   node skills/mobile-godot/scripts/setup.mjs --project <game-folder> --uninstall
 *
 * What it does:
 *   1. Reads the pinned record and agent metadata in registry/mcp-servers.json.
 *   2. Downloads the official GitHub release tarball, checks its size and SHA-256.
 *   3. Installs it as an isolated local npm dependency with --ignore-scripts
 *      (the shipped build/ is prebuilt; upstream's prepare script needs source files
 *      that are not in the release tarball). Nothing is installed globally.
 *   4. With --project: detects installed agents (or uses --agent), backs up each
 *      existing config file, then merges one project-level godot entry per agent:
 *        - OpenCode: opencode.json (read-only allow, every other tool ask)
 *        - Claude Code: .mcp.json + .claude/settings.json (read-only allow, others ask)
 *        - Codex: .codex/config.toml (default prompt, read-only approve)
 *        - Gemini CLI: .gemini/settings.json (read-only tool allowlist only)
 *        - Copilot CLI / VS Code Copilot: .mcp.json (read-only tool allowlist only)
 *        - Antigravity: .agents/mcp_config.json (read-only tool allowlist only)
 *        - Cursor: MCP skipped (no project-level ask/deny or tool filter documented)
 *      It also copies the mobile-godot skill into each agent's project skill folder
 *      (a copy rather than a symlink/junction because some agents do not follow them).
 *   5. With --uninstall: removes only what setup added, backing up changed files.
 *   6. With --dry-run: prints every planned change and writes nothing.
 *
 * It never edits global agent configs or persistent environment variables, and
 * never writes secrets or credentials.
 */

import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import {
  canonicalPath,
  configureProjectAgents,
  detectInstalledAgents,
  forbiddenAllowedDirReason,
  loadAgentRegistry,
  loadGodotMcpRecord,
  nodeVersionSatisfies,
  normalizeAgentSelection,
  npmCommand,
  packageVersionOf,
  sha256Buffer,
  sha256File,
  uninstallProjectAgents,
} from './lib.mjs';

const USAGE = `Usage:
  node skills/mobile-godot/scripts/setup.mjs [options]
  node skills/mobile-godot/scripts/setup.mjs --project <folder> --godot <exe> [--agent <list|auto|all>] [--dry-run]
  node skills/mobile-godot/scripts/setup.mjs --project <folder> --uninstall [--agent <list|auto|all>] [--dry-run]

Options:
  --project <folder>   Configure this Godot project for the selected agents (existing files are backed up first)
  --godot <exe>        Godot 4.8 executable for the MCP server (defaults to GODOT_PATH for this command only)
  --agent <list>       Comma-separated agent ids, "auto" (detect installed agents; default), or "all"
                       ids: opencode, claude-code, codex, gemini-cli, copilot-cli, vscode, antigravity, cursor
  --dry-run            Show every planned file, backup and skill-copy change; write nothing (no download)
  --uninstall          Remove only the godot MCP entries, permission rules and copied skill folders added by setup
                       (default agents for uninstall: all)
  --dir <folder>       Install into this folder (default: ~/.mobile-game-init/tools/godot-mcp/<version>)
  --force              Reinstall the server files even if the verified install already exists
  --mode <mode>        Only "full" is supported (per-tool permission rules need per-tool names)
  --help               Show this help

Agent enforcement:
  opencode, claude-code  full tool mode; read-only tools allow; game_eval and every other tool ask
  codex                  default approval prompt; read-only tools explicitly approve
  gemini-cli, copilot-cli, vscode, antigravity
                         only the 34 read-only tools are exposed; game_eval and all mutating tools are disabled
  cursor                 MCP skipped: Cursor docs have no project-level per-tool ask/deny or tool filter

Install only:  node skills/mobile-godot/scripts/setup.mjs --dir <isolated-folder>
With project:  node skills/mobile-godot/scripts/setup.mjs --project <fresh-folder> --godot <godot-exe>
Uninstall:     node skills/mobile-godot/scripts/setup.mjs --project <folder> --uninstall`;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') out.help = true;
    else if (arg === '--force') out.force = true;
    else if (arg === '--dry-run') out.dryRun = true;
    else if (arg === '--uninstall') out.uninstall = true;
    else if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      const name = eq >= 0 ? arg.slice(0, eq) : arg;
      if (!['--project', '--godot', '--dir', '--mode', '--agent'].includes(name)) {
        throw new Error(`unknown argument: ${arg}`);
      }
      let value = eq >= 0 ? arg.slice(eq + 1) : undefined;
      if (value === undefined) {
        value = argv[i + 1];
        if (!value || value.startsWith('--')) throw new Error(`${name} needs a value`);
        i += 1;
      }
      if (!value) throw new Error(`${name} needs a value`);
      out[name.slice(2)] = value;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return out;
}

function expectedInstallPaths(installDir) {
  const serverDir = path.join(installDir, 'server');
  const entrypoint = path.join(serverDir, 'node_modules', '@tugcantopaloglu', 'godot-mcp', 'build', 'index.js');
  const markerPath = path.join(installDir, 'install.json');
  return { serverDir, entrypoint, markerPath };
}

function installedServerInfo(installDir, record) {
  const { serverDir, entrypoint, markerPath } = expectedInstallPaths(installDir);
  if (!existsSync(entrypoint) || !existsSync(markerPath)) return null;
  try {
    const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
    if (marker.version === record.version && marker.sha256 === record.download.sha256) {
      return { ...marker, installDir, serverDir, entrypoint, marker };
    }
  } catch {
    // treat as not installed; dry-run only previews the expected path
  }
  return null;
}

async function downloadVerified(record, tarballPath) {
  const { url, size, sha256, file } = record.download;
  if (existsSync(tarballPath)) {
    const existingSize = statSync(tarballPath).size;
    const existingHash = sha256File(tarballPath);
    if (existingSize === size && existingHash === sha256) {
      console.log(`reuse verified archive: ${tarballPath}`);
      return;
    }
    console.log('existing archive does not match the pinned size/SHA-256; downloading again');
  }
  console.log(`download: ${url}`);
  const response = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'mobile-game-init-skills-setup' } });
  if (!response.ok) throw new Error(`download failed: HTTP ${response.status} ${response.statusText}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length !== size) {
    throw new Error(`size mismatch for ${file}: expected ${size} bytes, got ${buffer.length}`);
  }
  const actualHash = sha256Buffer(buffer);
  if (actualHash !== sha256) {
    throw new Error(`SHA-256 mismatch for ${file}: expected ${sha256}, got ${actualHash}`);
  }
  mkdirSync(path.dirname(tarballPath), { recursive: true });
  const partPath = `${tarballPath}.part`;
  writeFileSync(partPath, buffer);
  if (existsSync(tarballPath)) rmSync(tarballPath, { force: true });
  renameSync(partPath, tarballPath);
  console.log(`verified SHA-256: ${actualHash} (${buffer.length} bytes)`);
}

function installServer(record, installDir, tarballPath, force) {
  const { serverDir, entrypoint, markerPath } = expectedInstallPaths(installDir);
  if (force) {
    rmSync(serverDir, { recursive: true, force: true });
    rmSync(markerPath, { force: true });
  }
  if (existsSync(entrypoint) && existsSync(markerPath)) {
    try {
      const marker = JSON.parse(readFileSync(markerPath, 'utf8'));
      if (marker.version === record.version && marker.sha256 === record.download.sha256) {
        console.log(`reuse installed server: ${entrypoint}`);
        return { installDir, serverDir, entrypoint, reused: true, marker };
      }
    } catch {
      // rewrite below
    }
  }
  mkdirSync(serverDir, { recursive: true });
  const relativeTarball = path.relative(serverDir, tarballPath).split(path.sep).join('/');
  const packageJson = {
    name: 'mobile-game-init-godot-mcp-install',
    private: true,
    description: `Isolated install of ${record.name}@${record.version}`,
    dependencies: { '@tugcantopaloglu/godot-mcp': `file:${relativeTarball}` },
  };
  writeFileSync(path.join(serverDir, 'package.json'), `${JSON.stringify(packageJson, null, 2)}\n`, 'utf8');
  console.log(`install: npm install --ignore-scripts --no-audit --no-fund (in ${serverDir})`);
  const npmArgs = ['install', '--ignore-scripts', '--no-audit', '--no-fund'];
  const bundledNpmCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  const result = existsSync(bundledNpmCli)
    ? spawnSync(process.execPath, [bundledNpmCli, ...npmArgs], { cwd: serverDir, stdio: 'inherit' })
    : spawnSync(npmCommand(), npmArgs, { cwd: serverDir, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`npm install failed with exit code ${result.status}`);
  if (!existsSync(entrypoint)) throw new Error(`installed entrypoint missing: ${entrypoint}`);
  const installedVersion = packageVersionOf(entrypoint);
  if (installedVersion !== record.version) {
    throw new Error(`installed version mismatch: expected ${record.version}, got ${installedVersion}`);
  }
  for (const required of ['build/scripts/mcp_interaction_server.gd', 'LICENSE', 'package.json']) {
    const file = path.join(serverDir, 'node_modules', '@tugcantopaloglu', 'godot-mcp', required);
    if (!existsSync(file)) throw new Error(`installed package is missing ${required}`);
  }
  const lockPath = path.join(serverDir, 'package-lock.json');
  const marker = {
    id: record.id,
    name: record.name,
    version: record.version,
    licence: record.licence,
    source: record.source,
    sourceCommit: record.sourceCommit,
    downloadUrl: record.download.url,
    sha256: record.download.sha256,
    size: record.download.size,
    installedAt: new Date().toISOString(),
    nodePath: process.execPath,
    nodeVersion: process.versions.node,
    entrypoint,
    toolMode: record.selectedToolMode,
    ignoreScripts: true,
    packageLockSha256: existsSync(lockPath) ? sha256File(lockPath) : null,
  };
  writeFileSync(markerPath, `${JSON.stringify(marker, null, 2)}\n`, 'utf8');
  console.log(`installed ${record.name}@${record.version}: ${entrypoint}`);
  return { installDir, serverDir, entrypoint, reused: false, marker };
}

function resolveConfigureAgents(agentArg, agentsMeta) {
  const normalized = normalizeAgentSelection(agentArg, agentsMeta);
  if (normalized.mode === 'explicit') return { agents: normalized.agents, source: 'selected' };
  const detected = detectInstalledAgents(agentsMeta);
  if (detected.length > 0) return { agents: detected, source: 'detected' };
  return { agents: ['opencode'], source: 'fallback' };
}

function resolveUninstallAgents(agentArg, agentsMeta) {
  if (agentArg === undefined) return { agents: Object.keys(agentsMeta), source: 'all' };
  return resolveConfigureAgents(agentArg, agentsMeta);
}

function statusVerb(status, dryRun, kind) {
  if (kind === 'skill') {
    const map = {
      install: dryRun ? 'would-install' : 'installed',
      update: dryRun ? 'would-update' : 'updated',
      replace: dryRun ? 'would-replace' : 'replaced',
      unchanged: 'unchanged',
      remove: dryRun ? 'would-remove' : 'removed',
      absent: 'absent',
      foreign: 'left-untouched',
    };
    return map[status] || status;
  }
  const map = {
    create: dryRun ? 'would-create' : 'created',
    update: dryRun ? 'would-update' : 'updated',
    delete: dryRun ? 'would-delete' : 'deleted',
    unchanged: 'unchanged',
  };
  return map[status] || status;
}

function printPlan(plan, { dryRun }) {
  for (const entry of plan.entries) {
    const verb = statusVerb(entry.status, dryRun, entry.kind);
    let line = `[${verb}] ${entry.kind}: ${entry.path} (${entry.agents.join(', ')})`;
    if (entry.kind === 'skill' && ['install', 'update', 'replace', 'unchanged'].includes(entry.status)) {
      line += ` <- copied from ${entry.source}`;
    }
    if (['update', 'delete', 'replace'].includes(entry.status)) {
      const backup = entry.backupPath || entry.plannedBackupPath;
      if (backup) line += dryRun ? ` — would back up to ${backup}` : ` — backup: ${backup}`;
    }
    if (entry.status === 'foreign') line += ' — existing non-setup item left in place';
    console.log(line);
  }
  for (const skipped of plan.skipped) {
    console.log(`[skipped] ${skipped.agent}: ${skipped.reason}`);
  }
}

function enforcementSummary(agent, meta, record) {
  if (meta.enforcement === 'skipped') return `MCP skipped — ${meta.skipReason}`;
  if (meta.enforcement === 'per-tool-ask') {
    if (agent === 'opencode') {
      return 'read-only allow; game_eval, run_project and every other non-read-only tool ask (opencode.json, full mode)';
    }
    if (agent === 'claude-code') {
      return 'read-only allow; game_eval, run_project and every other non-read-only tool ask (.claude/settings.json)';
    }
    if (agent === 'codex') {
      return 'read-only tools approve; default approval prompt for game_eval, run_project and every other tool (.codex/config.toml)';
    }
  }
  if (meta.enforcement === 'read-only-tools-only') {
    return `only the ${record.permissionPolicy.readOnly.length} read-only tools are exposed; game_eval and every mutating tool are disabled (${meta.mcpConfig})`;
  }
  return meta.enforcement || 'unknown';
}

function printSummary(plan, record, agentsMeta, { dryRun }) {
  if (plan.params) {
    console.log('');
    console.log(`node: ${plan.params.nodePath}`);
    console.log(`entrypoint: ${plan.params.entrypoint}`);
    console.log(`GODOT_PATH: ${path.resolve(plan.params.godotPath)}`);
    console.log(`GODOT_MCP_ALLOWED_DIRS: ${plan.params.allowedDir}`);
    console.log(`tool mode: ${plan.params.mode}`);
    console.log('');
    console.log('permissions by agent:');
    for (const agent of plan.agents) {
      console.log(`  ${agent}: ${enforcementSummary(agent, agentsMeta[agent], record)}`);
    }
    if (plan.agents.includes('claude-code')) {
      console.log('note: Claude Code honors enabledMcpjsonServers from .claude/settings.json only in a trusted folder (untrusted folders keep the server at Pending approval); claude -p loads project servers without asking, while ask rules still apply.');
    }
    if (plan.agents.includes('codex')) {
      console.log('note: Codex loads project .codex/config.toml only in trusted projects.');
    }
    if (plan.agents.includes('antigravity')) {
      console.log('note: Antigravity blocks workspace MCP config until the workspace is trusted.');
    }
    console.log('');
    const agentList = plan.agents.join(',');
    console.log(`${dryRun ? 'planned' : 'configured'} agents: ${agentList}`);
    console.log(`next: node skills/mobile-godot/scripts/doctor.mjs --project "${plan.projectDir}" --agent ${agentList}`);
  } else {
    console.log('');
    console.log(`${dryRun ? 'would uninstall' : 'uninstalled'} godot MCP configuration from ${plan.projectDir}`);
    console.log(`agents processed: ${plan.agents.join(', ')}`);
    console.log('other settings, servers, skills and permission rules were kept; backups are listed above.');
  }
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
  const record = loadGodotMcpRecord();
  const agentsMeta = loadAgentRegistry();
  if (!nodeVersionSatisfies(process.versions.node, record.engines.node)) {
    throw new Error(`Node ${record.engines.node} is required; current is ${process.versions.node}`);
  }
  const mode = args.mode || 'full';
  if (mode !== 'full') {
    throw new Error(
      `--mode ${mode} is not supported: OpenCode permission rules are per MCP tool, and compact mode only exposes godot_call, so rules like godot_game_eval cannot require confirmation. Use full mode.`
    );
  }
  const dryRun = Boolean(args.dryRun);

  if (args.uninstall) {
    if (!args.project) throw new Error('--project <folder> is required with --uninstall');
    if (!existsSync(args.project) || !statSync(args.project).isDirectory()) {
      throw new Error(`project folder does not exist: ${args.project}`);
    }
    const projectAbs = canonicalPath(args.project);
    const forbidden = forbiddenAllowedDirReason(projectAbs);
    if (forbidden) {
      throw new Error(`refusing to use project folder ${projectAbs}: it is ${forbidden}. Use a dedicated project folder only.`);
    }
    let selection;
    try {
      selection = resolveUninstallAgents(args.agent, agentsMeta);
    } catch (error) {
      throw new Error(`${error.message}`);
    }
    console.log(`uninstall: ${projectAbs}`);
    console.log(`agents: ${selection.agents.join(', ')} (${selection.source})${dryRun ? ' [dry run]' : ''}`);
    const plan = uninstallProjectAgents({
      projectDir: projectAbs,
      record,
      agentsMeta,
      agents: selection.agents,
      dryRun,
    });
    console.log('');
    printPlan(plan, { dryRun });
    printSummary(plan, record, agentsMeta, { dryRun });
    if (dryRun) console.log('Dry run: no files were changed.');
    return;
  }

  // Validate project arguments before downloading anything.
  let projectAbs = null;
  const godotArg = args.godot || process.env.GODOT_PATH || null;
  if (args.project) {
    if (!existsSync(args.project) || !statSync(args.project).isDirectory()) {
      throw new Error(`project folder does not exist: ${args.project}`);
    }
    projectAbs = canonicalPath(args.project);
    const forbidden = forbiddenAllowedDirReason(projectAbs);
    if (forbidden) {
      throw new Error(`refusing to allow project folder ${projectAbs}: it is ${forbidden}. Create a dedicated project folder and use that folder only.`);
    }
    if (!godotArg) throw new Error('--godot <path to Godot 4.8 executable> is required with --project (or set GODOT_PATH for this command only)');
    if (!existsSync(godotArg) || !statSync(godotArg).isFile()) throw new Error(`Godot executable not found: ${godotArg}`);
  }

  let selection = null;
  if (args.project) {
    try {
      selection = resolveConfigureAgents(args.agent, agentsMeta);
    } catch (error) {
      throw new Error(`${error.message}`);
    }
  }

  const installDir = args.dir
    ? path.resolve(args.dir)
    : path.join(homedir(), '.mobile-game-init', 'tools', 'godot-mcp', record.version);
  const tarballPath = path.join(installDir, 'downloads', record.download.file);
  const expected = expectedInstallPaths(installDir);

  if (dryRun) {
    console.log(`dry run: ${projectAbs ? `configure ${projectAbs}` : 'install only'} — no downloads, no files written`);
    if (args.project) {
      console.log(`agents: ${selection.agents.join(', ')} (${selection.source})`);
      const installed = installedServerInfo(installDir, record);
      if (installed) {
        console.log(`server: already installed at ${installed.entrypoint}`);
      } else {
        console.log(`server: would download and verify ${record.download.url}`);
        console.log(`would install into ${path.join(installDir, 'server')} (expected entrypoint ${expected.entrypoint})`);
      }
      const plan = configureProjectAgents({
        projectDir: projectAbs,
        install: { nodePath: process.execPath, entrypoint: installed ? installed.entrypoint : expected.entrypoint },
        godotPath: godotArg,
        mode,
        record,
        agentsMeta,
        agents: selection.agents,
        dryRun: true,
        allowMissingEntrypoint: true,
      });
      console.log('');
      printPlan(plan, { dryRun: true });
      printSummary(plan, record, agentsMeta, { dryRun: true });
      console.log('Dry run: no files were changed.');
    } else {
      console.log(`server: would download and verify ${record.download.url}`);
      console.log(`server: SHA-256 ${record.download.sha256} (${record.download.size} bytes)`);
      console.log(`would install into ${path.join(installDir, 'server')} (expected entrypoint ${expected.entrypoint})`);
      console.log('Dry run: nothing was downloaded or written.');
    }
    return;
  }

  await downloadVerified(record, tarballPath);
  const install = installServer(record, installDir, tarballPath, Boolean(args.force));

  console.log('');
  console.log(`server: ${record.name}@${record.version} (${record.licence})`);
  console.log(`source: ${record.source}`);
  console.log(`archive SHA-256: ${record.download.sha256}`);
  console.log(`entrypoint: ${install.entrypoint}`);
  console.log(`node: ${process.execPath}`);

  if (args.project) {
    console.log(`agents: ${selection.agents.join(', ')} (${selection.source})`);
    const plan = configureProjectAgents({
      projectDir: projectAbs,
      install: { nodePath: process.execPath, entrypoint: install.entrypoint },
      godotPath: godotArg,
      mode,
      record,
      agentsMeta,
      agents: selection.agents,
      dryRun: false,
    });
    console.log('');
    printPlan(plan, { dryRun: false });
    printSummary(plan, record, agentsMeta, { dryRun: false });
  } else {
    console.log('');
    console.log('Server installed. Re-run with --project <folder> --godot <exe> to configure project agent configs.');
  }
}

main().catch((error) => {
  console.error(`error: ${error.message}`);
  process.exit(1);
});
