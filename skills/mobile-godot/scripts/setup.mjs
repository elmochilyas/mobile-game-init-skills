#!/usr/bin/env node
/**
 * Explicit setup for tugcantopaloglu/godot-mcp v3.5.0.
 *
 *   node skills/mobile-godot/scripts/setup.mjs
 *   node skills/mobile-godot/scripts/setup.mjs --project <game-folder> --godot <Godot console exe>
 *
 * What it does:
 *   1. Reads the pinned record in registry/mcp-servers.json.
 *   2. Downloads the official GitHub release tarball, checks its size and SHA-256.
 *   3. Installs it as an isolated local npm dependency with --ignore-scripts
 *      (the shipped build/ is prebuilt; upstream's prepare script needs source files
 *      that are not in the release tarball). Nothing is installed globally.
 *   4. With --project: backs up <project>/opencode.json (if it exists), then adds
 *      one mcp.servers.godot entry restricted to that project folder and explicit
 *      Godot permission rules (read-only allow; everything else ask, including
 *      game_eval and every delete/overwrite tool).
 *
 * It never edits global OpenCode config or persistent environment variables.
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
import { fileURLToPath } from 'node:url';
import {
  canonicalPath,
  configureProject,
  forbiddenAllowedDirReason,
  loadGodotMcpRecord,
  nodeVersionSatisfies,
  npmCommand,
  packageVersionOf,
  sha256Buffer,
  sha256File,
} from './lib.mjs';

const USAGE = `Usage:
  node skills/mobile-godot/scripts/setup.mjs [options]

Options:
  --project <folder>   Configure <folder>/opencode.json for this Godot project (existing file is backed up first)
  --godot <exe>        Godot 4.8 executable for the MCP server (defaults to GODOT_PATH for this command only)
  --dir <folder>       Install into this folder (default: ~/.mobile-game-init/tools/godot-mcp/<version>)
  --force              Reinstall the server files even if the verified install already exists
  --mode <mode>        Only "full" is supported (OpenCode permission rules need per-tool names)
  --help               Show this help

Install only:  node skills/mobile-godot/scripts/setup.mjs --dir <isolated-folder>
With project:  node skills/mobile-godot/scripts/setup.mjs --project <fresh-folder> --godot <godot-exe>`;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') out.help = true;
    else if (arg === '--force') out.force = true;
    else if (arg === '--project' || arg === '--godot' || arg === '--dir' || arg === '--mode') {
      const value = argv[i + 1];
      if (!value || value.startsWith('--')) throw new Error(`${arg} needs a value`);
      out[arg.slice(2)] = value;
      i += 1;
    } else {
      throw new Error(`unknown argument: ${arg}`);
    }
  }
  return out;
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
    console.log(`existing archive does not match the pinned size/SHA-256; downloading again`);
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
  const serverDir = path.join(installDir, 'server');
  const entrypoint = path.join(serverDir, 'node_modules', '@tugcantopaloglu', 'godot-mcp', 'build', 'index.js');
  const markerPath = path.join(installDir, 'install.json');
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
  if (!nodeVersionSatisfies(process.versions.node, record.engines.node)) {
    throw new Error(`Node ${record.engines.node} is required; current is ${process.versions.node}`);
  }
  const mode = args.mode || 'full';
  if (mode !== 'full') {
    throw new Error(
      `--mode ${mode} is not supported: OpenCode permission rules are per MCP tool, and compact mode only exposes godot_call, so rules like godot_game_eval cannot require confirmation. Use full mode.`
    );
  }
  // Validate project arguments before downloading anything.
  let projectAbs = null;
  let godotArg = args.godot || process.env.GODOT_PATH || null;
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

  const installDir = args.dir
    ? path.resolve(args.dir)
    : path.join(homedir(), '.mobile-game-init', 'tools', 'godot-mcp', record.version);
  const tarballPath = path.join(installDir, 'downloads', record.download.file);
  await downloadVerified(record, tarballPath);
  const install = installServer(record, installDir, tarballPath, Boolean(args.force));

  console.log('');
  console.log(`server: ${record.name}@${record.version} (${record.licence})`);
  console.log(`source: ${record.source}`);
  console.log(`archive SHA-256: ${record.download.sha256}`);
  console.log(`entrypoint: ${install.entrypoint}`);
  console.log(`node: ${process.execPath}`);

  if (args.project) {
    const configured = configureProject({
      projectDir: projectAbs,
      install: { nodePath: process.execPath, entrypoint: install.entrypoint },
      godotPath: godotArg,
      mode,
      record,
    });
    console.log('');
    console.log(`OpenCode config: ${configured.configPath}`);
    if (configured.changed && configured.backupPath) console.log(`backup of previous config: ${configured.backupPath}`);
    if (!configured.changed) console.log('OpenCode config already up to date (no backup needed)');
    console.log(`GODOT_PATH: ${configured.entry.environment.GODOT_PATH}`);
    console.log(`GODOT_MCP_ALLOWED_DIRS: ${configured.entry.environment.GODOT_MCP_ALLOWED_DIRS}`);
    console.log(`tool mode: ${configured.entry.environment.GODOT_MCP_TOOL_MODE}`);
    console.log('permissions: read-only tools allow; game_eval and every other mutating tool ask');
    console.log('');
    console.log(`next: node skills/mobile-godot/scripts/doctor.mjs --project "${projectAbs}"`);
  } else {
    console.log('');
    console.log('Server installed. Re-run with --project <folder> --godot <exe> to add a project opencode.json entry.');
  }
}

main().catch((error) => {
  console.error(`error: ${error.message}`);
  process.exit(1);
});
