#!/usr/bin/env node
/** Lean Node.js bootstrap launcher & v2 C11 tool igniter for LiteScript. */

import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { availableParallelism, constants as osConstants, tmpdir, totalmem } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

/* Aligned from legacy /tmp/lite-heavy-build.lock to /tmp/coord-heavy-build.lock (PA-CSH-3-9). */
const HEAVY_BUILD_LOCK_DIR =
  (process.env['COORD_ENV_HEAVY_BUILD_LOCK_PATH'] ?? '').trim() || '/tmp/coord-heavy-build.lock';
const HEAVY_BUILD_LOCK_PID_FILE = join(HEAVY_BUILD_LOCK_DIR, 'pid');
let heavyLockDepth = 0;
let heavyLockHooksInstalled = false;
const sleepBuf = new Int32Array(new SharedArrayBuffer(4));

function childEnvWithHeavyLock(): NodeJS.ProcessEnv {
  if (heavyLockDepth > 0 || process.env['LITE_HEAVY_LOCK_HELD'] === '1') {
    return { ...process.env, LITE_HEAVY_LOCK_HELD: '1' };
  }
  return process.env;
}

function sleepSyncMs(ms: number): void {
  Atomics.wait(sleepBuf, 0, 0, ms);
}

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | undefined)?.code;
    return code === 'EPERM';
  }
}

function releaseHeavyBuildLockForce(): void {
  if (heavyLockDepth <= 0) return;
  heavyLockDepth = 0;
  try {
    let ownerPid = 0;
    if (existsSync(HEAVY_BUILD_LOCK_PID_FILE)) {
      const raw = readFileSync(HEAVY_BUILD_LOCK_PID_FILE, 'utf8').replace(/\D+/g, '');
      ownerPid = raw ? Number.parseInt(raw, 10) : 0;
    }
    if (!ownerPid || ownerPid === process.pid) {
      rmSync(HEAVY_BUILD_LOCK_DIR, { recursive: true, force: true });
    }
  } catch {
    // Best-effort cleanup on exit/signal.
  }
}

function installHeavyLockHooks(): void {
  if (heavyLockHooksInstalled) return;
  heavyLockHooksInstalled = true;
  process.on('exit', () => {
    releaseHeavyBuildLockForce();
  });
  process.on('SIGINT', () => {
    releaseHeavyBuildLockForce();
    process.exit(130);
  });
  process.on('SIGTERM', () => {
    releaseHeavyBuildLockForce();
    process.exit(143);
  });
}

function tryAcquireHeavyLockOnce(): boolean {
  try {
    mkdirSync(HEAVY_BUILD_LOCK_DIR);
    writeFileSync(HEAVY_BUILD_LOCK_PID_FILE, `${process.pid}\n`, 'utf8');
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | undefined)?.code;
    if (code !== 'EEXIST') throw err;
    try {
      if (existsSync(HEAVY_BUILD_LOCK_PID_FILE)) {
        const raw = readFileSync(HEAVY_BUILD_LOCK_PID_FILE, 'utf8').replace(/\D+/g, '');
        const ownerPid = raw ? Number.parseInt(raw, 10) : 0;
        if (ownerPid > 0 && !isPidAlive(ownerPid)) {
          process.stderr.write(`[heavy-lock] breaking stale lock held by dead pid ${ownerPid}\n`);
          const stalePath = `${HEAVY_BUILD_LOCK_DIR}.stale.${process.pid}.${Date.now()}`;
          try {
            renameSync(HEAVY_BUILD_LOCK_DIR, stalePath);
          } catch (renameErr) {
            if ((renameErr as NodeJS.ErrnoException | undefined)?.code !== 'ENOENT') throw renameErr;
          }
          rmSync(stalePath, { recursive: true, force: true });
        }
      } else if (existsSync(HEAVY_BUILD_LOCK_DIR)) {
        const st = statSync(HEAVY_BUILD_LOCK_DIR);
        if (Date.now() - st.mtimeMs > 2000) {
          process.stderr.write('[heavy-lock] breaking stale lock without pid file\n');
          const stalePath = `${HEAVY_BUILD_LOCK_DIR}.stale.${process.pid}.${Date.now()}`;
          try {
            renameSync(HEAVY_BUILD_LOCK_DIR, stalePath);
          } catch (renameErr) {
            if ((renameErr as NodeJS.ErrnoException | undefined)?.code !== 'ENOENT') throw renameErr;
          }
          rmSync(stalePath, { recursive: true, force: true });
        }
      }
    } catch {
      // Lock raced with another waiter or owner; retry.
    }
    return false;
  }
}

function readHeavyLockOwner(): string {
  try {
    if (existsSync(HEAVY_BUILD_LOCK_PID_FILE)) {
      const raw = readFileSync(HEAVY_BUILD_LOCK_PID_FILE, 'utf8').replace(/\D+/g, '');
      return raw || 'unknown';
    }
  } catch {
    // Ignore transient read error.
  }
  return 'unknown';
}

function acquireHeavyBuildLockSync(label: string): () => void {
  if (process.platform === 'win32' || process.env['LITE_HEAVY_LOCK_HELD'] === '1') {
    return () => {};
  }
  installHeavyLockHooks();
  if (heavyLockDepth > 0) {
    heavyLockDepth += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      heavyLockDepth -= 1;
    };
  }
  let waitedS = 0;
  while (!tryAcquireHeavyLockOnce()) {
    sleepSyncMs(1000);
    waitedS += 1;
    if (waitedS % 10 === 0) {
      process.stderr.write(
        `[heavy-lock] ${waitedS}s waiting for ${HEAVY_BUILD_LOCK_DIR} (owner pid=${readHeavyLockOwner()}, caller=${label})...\n`,
      );
    }
  }
  heavyLockDepth = 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    heavyLockDepth -= 1;
    if (heavyLockDepth <= 0) {
      heavyLockDepth = 0;
      try {
        const ownerRaw = existsSync(HEAVY_BUILD_LOCK_PID_FILE)
          ? readFileSync(HEAVY_BUILD_LOCK_PID_FILE, 'utf8').replace(/\D+/g, '')
          : '';
        if (!ownerRaw || Number.parseInt(ownerRaw, 10) === process.pid) {
          rmSync(HEAVY_BUILD_LOCK_DIR, { recursive: true, force: true });
        }
      } catch {
        // Ignore cleanup failure.
      }
    }
  };
}

let heavyLockAsyncQueue: Promise<void> = Promise.resolve();

function releaseHeavyLockDirIfOwned(): void {
  try {
    const ownerRaw = existsSync(HEAVY_BUILD_LOCK_PID_FILE)
      ? readFileSync(HEAVY_BUILD_LOCK_PID_FILE, 'utf8').replace(/\D+/g, '')
      : '';
    if (!ownerRaw || Number.parseInt(ownerRaw, 10) === process.pid) {
      rmSync(HEAVY_BUILD_LOCK_DIR, { recursive: true, force: true });
    }
  } catch {
    // Ignore cleanup failure.
  }
}

async function acquireHeavyBuildLockAsync(label: string): Promise<() => void> {
  if (process.platform === 'win32' || process.env['LITE_HEAVY_LOCK_HELD'] === '1') {
    return () => {};
  }
  installHeavyLockHooks();
  const prev = heavyLockAsyncQueue;
  let releaseQueue!: () => void;
  heavyLockAsyncQueue = new Promise<void>((resolve) => {
    releaseQueue = resolve;
  });
  await prev;

  try {
    if (heavyLockDepth === 0) {
      let waitedS = 0;
      while (!tryAcquireHeavyLockOnce()) {
        await new Promise<void>((r) => setTimeout(r, 1000));
        waitedS += 1;
        if (waitedS % 10 === 0) {
          process.stderr.write(
            `[heavy-lock] ${waitedS}s waiting for ${HEAVY_BUILD_LOCK_DIR} (owner pid=${readHeavyLockOwner()}, caller=${label})...\n`,
          );
        }
      }
    }
    heavyLockDepth += 1;
  } catch (err) {
    releaseQueue();
    throw err;
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    heavyLockDepth -= 1;
    if (heavyLockDepth <= 0) {
      heavyLockDepth = 0;
      releaseHeavyLockDirIfOwned();
    }
    releaseQueue();
  };
}

type SeedShardEntry = Readonly<{
  path: string;
  sha256: string;
}>;

type SeedInfo = Readonly<{
  compilerVersion: string;
  cArtifactSha256: string;
  cBundleSha256: string;
  cShards: readonly SeedShardEntry[];
  wasmArtifactSha256: string;
  sourceSha256: string;
}>;

type ToolResult = Readonly<{
  name: string;
  target: 'c' | 'skipped';
  path: string;
  sha256: string;
  rebuilt: boolean;
}>;

const EXTERNAL_ONLY_TOOLS = new Set([
  'challenge-fetch-euler',
  'challenge-fetch-leetcode',
  'challenge-fetch-sources',
  'challenge-fetch-tests',
  'compiler-worker',
  'site-serve',
  'vscode-build',
]);

function sha256Bytes(bytes: Buffer | string): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function sha256File(filePath: string): string | null {
  try {
    if (!statSync(filePath).isFile()) return null;
    return sha256Bytes(readFileSync(filePath));
  } catch {
    return null;
  }
}

type StatHashEntry = { mtimeNs?: string | number; mtimeMs?: number; size: number; ino?: number; sha256: string };
let statHashIndexLoadedRoot = '';
let statHashIndexDirty = false;
let statHashIndexEntries: Record<string, StatHashEntry> = {};

function forceFullHash(): boolean {
  const v = (process.env['LITE_VERIFY_FULL_HASH'] ?? '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function statHashIndexPath(rootDir: string): string {
  return join(rootDir, 'dist/.stat-hash-index.json');
}

function loadStatHashIndex(rootDir: string): void {
  if (statHashIndexLoadedRoot === rootDir) return;
  statHashIndexLoadedRoot = rootDir;
  statHashIndexDirty = false;
  statHashIndexEntries = {};
  const idxPath = statHashIndexPath(rootDir);
  if (!isFile(idxPath)) return;
  try {
    const parsed = JSON.parse(readFileSync(idxPath, 'utf8')) as { entries?: Record<string, StatHashEntry> };
    if (parsed && typeof parsed.entries === 'object' && parsed.entries !== null) {
      statHashIndexEntries = parsed.entries;
    }
  } catch {
    statHashIndexEntries = {};
  }
}

function flushStatHashIndex(rootDir: string): void {
  if (!statHashIndexDirty || statHashIndexLoadedRoot !== rootDir) return;
  const idxPath = statHashIndexPath(rootDir);
  const tmpPath = `${idxPath}.tmp.${process.pid}`;
  try {
    mkdirSync(dirname(idxPath), { recursive: true });
    writeFileSync(tmpPath, JSON.stringify({ version: 1, entries: statHashIndexEntries }, null, 2) + '\n', 'utf8');
    renameSync(tmpPath, idxPath);
    statHashIndexDirty = false;
  } catch {
    rmSync(tmpPath, { force: true });
  }
}

function sha256FileIndexed(rootDir: string, filePath: string): string | null {
  try {
    const st = statSync(filePath, { bigint: true });
    if (!st.isFile()) return null;
    const stSize = Number(st.size);
    const stIno = Number(st.ino);
    const stMtimeNs = st.mtimeNs.toString();
    const stMtimeMs = Number(st.mtimeNs / 1000000n);
    loadStatHashIndex(rootDir);
    const key = resolve(filePath);
    if (!forceFullHash()) {
      const cached = statHashIndexEntries[key];
      if (cached && cached.size === stSize && /^[0-9a-f]{64}$/.test(cached.sha256)) {
        const inoOk = cached.ino === undefined || cached.ino === stIno;
        const mtimeOk =
          cached.mtimeNs !== undefined
            ? String(cached.mtimeNs) === stMtimeNs
            : cached.mtimeMs !== undefined && Math.trunc(cached.mtimeMs) === stMtimeMs;
        if (inoOk && mtimeOk) {
          return cached.sha256;
        }
      }
    }
    const digest = sha256Bytes(readFileSync(filePath));
    statHashIndexEntries[key] = {
      mtimeNs: stMtimeNs,
      mtimeMs: stMtimeMs,
      size: stSize,
      ino: stIno,
      sha256: digest,
    };
    statHashIndexDirty = true;
    return digest;
  } catch {
    return null;
  }
}

/** Pure-FS shared cache dir: `LITE_CACHE_DIR` or `<git-common-dir>/.lite-cache` (inspects ONLY `rootDir/.git`). */
function resolveSharedCacheDir(rootDir: string): string {
  const envCache = (process.env['LITE_CACHE_DIR'] ?? '').trim();
  if (envCache) return resolve(rootDir, envCache);
  const dotGit = join(rootDir, '.git');
  try {
    const st = statSync(dotGit);
    if (st.isDirectory()) {
      return join(dotGit, '.lite-cache');
    }
    if (st.isFile()) {
      const raw = readFileSync(dotGit, 'utf8');
      let gitDirRaw = '';
      for (const line of raw.split(/\r?\n/)) {
        const tr = line.trim();
        if (tr.startsWith('gitdir:')) {
          gitDirRaw = tr.slice(7).trim();
          break;
        }
      }
      if (gitDirRaw) {
        const gitDir = isAbsolute(gitDirRaw) ? gitDirRaw : resolve(rootDir, gitDirRaw);
        const commonFile = join(gitDir, 'commondir');
        let commonDir = gitDir;
        if (isFile(commonFile)) {
          const cRaw = readFileSync(commonFile, 'utf8').trim();
          if (cRaw) {
            commonDir = isAbsolute(cRaw) ? cRaw : resolve(gitDir, cRaw);
          }
        }
        return join(commonDir, '.lite-cache');
      }
    }
  } catch {
    // Non-git root; fall back to worktree-local .lite-cache without walking upward.
  }
  return join(rootDir, '.lite-cache');
}

function writeFileAtomic(dstPath: string, data: string | Buffer): void {
  mkdirSync(dirname(dstPath), { recursive: true });
  const tmpPath = `${dstPath}.tmp.${process.pid}`;
  try {
    writeFileSync(tmpPath, data);
    renameSync(tmpPath, dstPath);
  } catch (err) {
    rmSync(tmpPath, { force: true });
    throw err;
  }
}

function copyFileAtomicWithSidecar(srcPath: string, dstPath: string, mode?: number): string {
  mkdirSync(dirname(dstPath), { recursive: true });
  const tmpPath = `${dstPath}.tmp.${process.pid}`;
  const tmpMeta = `${tmpPath}.sha256`;
  try {
    copyFileSync(srcPath, tmpPath);
    if (mode !== undefined && process.platform !== 'win32') chmodSync(tmpPath, mode);
    const sha = sha256File(tmpPath);
    if (!sha) throw new Error(`ignite: cannot hash staged file ${tmpPath}`);
    writeFileSync(tmpMeta, `${sha}\n`, 'utf8');
    renameSync(tmpPath, dstPath);
    renameSync(tmpMeta, `${dstPath}.sha256`);
    return sha;
  } catch (err) {
    rmSync(tmpPath, { force: true });
    rmSync(tmpMeta, { force: true });
    throw err;
  }
}

function verifySidecarSha256(filePath: string): string | null {
  try {
    const metaPath = `${filePath}.sha256`;
    if (!isFile(filePath) || !isFile(metaPath)) return null;
    const expected = readFileSync(metaPath, 'utf8').trim();
    if (!/^[0-9a-f]{64}$/.test(expected)) return null;
    return sha256File(filePath) === expected ? expected : null;
  } catch {
    return null;
  }
}

function isStrictSeedBootstrap(): boolean {
  const v = (process.env['LITE_STRICT_SEED_BOOTSTRAP'] ?? '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function computeCcSig(ccInfo: CcInfo, hostTarget: string): string {
  return sha256Bytes(`${ccInfo.cc}\n${ccInfo.ccVersion}\n${hostTarget}`).slice(0, 16);
}

function readCompilerProvenance(compilerPath: string): { shardedC?: unknown; splitCDir?: unknown; seedVersion?: unknown } | null {
  if (!compilerPath) return null;
  const dir = dirname(compilerPath);
  for (const name of ['provenance.json', 'litec.provenance.json']) {
    const p = join(dir, name);
    if (!isFile(p)) continue;
    try {
      const parsed = JSON.parse(readFileSync(p, 'utf8')) as {
        shardedC?: unknown;
        splitCDir?: unknown;
        seedVersion?: unknown;
      };
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // Try next provenance filename.
    }
  }
  return null;
}

function resolveEscalatedBootstrap(
  rootDir: string,
  ccInfo: CcInfo,
  hostTarget: string,
): { path: string; sha256: string; sharded: boolean } | null {
  if (isStrictSeedBootstrap()) return null;
  const sharedDir = resolveSharedCacheDir(rootDir);
  const ccSig = computeCcSig(ccInfo, hostTarget);
  const pointerPath = join(sharedDir, 'bootstrap', `latest-sharded-${ccSig}.json`);
  if (!isFile(pointerPath)) return null;
  try {
    const ptr = JSON.parse(readFileSync(pointerPath, 'utf8')) as {
      path?: unknown;
      sha256?: unknown;
      shardedC?: unknown;
      splitCDir?: unknown;
    };
    const sharded = ptr.shardedC === true || ptr.splitCDir === true;
    if (
      typeof ptr.path !== 'string' ||
      !ptr.path ||
      typeof ptr.sha256 !== 'string' ||
      !/^[0-9a-f]{64}$/.test(ptr.sha256) ||
      !sharded
    ) {
      return null;
    }
    const verified = verifySidecarSha256(ptr.path);
    if (verified !== ptr.sha256) return null;
    return { path: ptr.path, sha256: verified, sharded: true };
  } catch {
    return null;
  }
}

function isFile(filePath: string): boolean {
  try {
    return statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function isValidRelPath(relPath: string): boolean {
  return (
    relPath.length > 0 &&
    !relPath.startsWith('/') &&
    !relPath.startsWith('../') &&
    !relPath.includes('/../') &&
    !relPath.endsWith('/..') &&
    !relPath.includes('\\')
  );
}

function toRelPosix(rootDir: string, absPath: string): string {
  const realRoot = existsSync(rootDir) ? realpathSync(rootDir) : rootDir;
  const canon = existsSync(absPath) ? realpathSync(absPath) : resolve(absPath);
  return relative(realRoot, canon).split(sep).join('/');
}

function findRepoRoot(startPath: string): string {
  const candidates = [startPath, process.cwd()];
  for (const raw of candidates) {
    if (!raw) continue;
    let dir = resolve(raw);
    try {
      if (existsSync(dir) && lstatSync(dir).isSymbolicLink()) {
        dir = dirname(dir);
      } else if (existsSync(dir) && !statSync(dir).isDirectory()) {
        dir = dirname(dir);
      }
    } catch {
      dir = dirname(dir);
    }
    for (let i = 0; i < 16; i += 1) {
      if (isFile(join(dir, 'config/versions.json'))) return dir;
      const parent = dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return '';
}

/** Maps a launcher symlink or alias script path to its `tools/src/<name>.lts` tool name, or `''` for direct igniter CLI. */
function toolForEntry(rawEntry: string): string {
  if (!rawEntry) return '';
  const base = basename(rawEntry);
  const parentDir = dirname(rawEntry);
  const parent = basename(parentDir);
  switch (base) {
    case 'igniter':
    case 'igniter-c':
    case 'igniter.ts':
    case 'lite-ignite':
    case 'lite-wipe':
      return '';
    case 'lite': return 'cli';
    case 'litec': return 'compile';
    case 'lite-check': return 'checker';
    case 'lite-doctor': return 'check';
    case 'lite-test': return 'test-runner';
    case 'ci.ts': return 'ci';
    case 'compiler-performance.ts': return 'compiler-performance';
    case 'compiler-worker.ts': return 'compiler-worker';
    case 'text-cache.ts': return 'text-cache';
    case 'serve.ts': return parent === 'site' ? 'site-serve' : '';
    case 'build.ts': return 'challenge-build';
    case 'build_benchmark_euler.ts': return 'challenge-build-euler';
    case 'build_benchmark_leetcode.ts': return 'challenge-build-leetcode';
    case 'build_tests.ts': return 'challenge-build-tests';
    case 'fetch_sources.ts': return 'challenge-fetch-sources';
    case 'fetch_tests.ts': return 'challenge-fetch-tests';
    case 'fetch_benchmark_euler.ts': return 'challenge-fetch-euler';
    case 'fetch_benchmark_leetcode.ts': return 'challenge-fetch-leetcode';
    case 'query.ts': return 'challenge-query';
    case 'validate.ts': return 'challenge-validate';
    case 'validate_benchmark.ts': return 'challenge-validate-benchmark';
    default:
      if (base.startsWith('lite-') && base.length > 5) return base.slice(5);
      return '';
  }
}

function readSeedField(text: string, key: string): string {
  const m = new RegExp(`"${key}"\\s*:\\s*"([^"]*)"`).exec(text);
  return m?.[1] ?? '';
}

function isSha256Hex64(s: string): boolean {
  return /^[0-9a-f]{64}$/.test(s);
}

function isValidShardRelPath(relPath: string): boolean {
  if (
    !relPath.startsWith('c/') ||
    !relPath.endsWith('.c.seed') ||
    relPath.startsWith('/') ||
    relPath.includes('..') ||
    relPath.includes('\\')
  ) {
    return false;
  }
  const rest = relPath.slice(2);
  return rest.length > '.c.seed'.length && !rest.includes('/');
}

function computeCanonicalBundleSha256(shards: readonly SeedShardEntry[]): string {
  const sorted = [...shards].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const lines = sorted.map((s) => `${s.path}:${s.sha256}\n`).join('');
  return sha256Bytes(lines);
}

function resolveSeedCcOpt(): string {
  const raw = (process.env['LITE_SEED_CC_OPT'] ?? '').trim().toLowerCase();
  if (!raw || raw === 'o2' || raw === '-o2') return '-O2';
  if (raw === 'o3' || raw === '-o3') return '-O3';
  throw new Error(`ignite: invalid LITE_SEED_CC_OPT value "${raw}" (expected O2 or O3)`);
}

function parseSeedCShardsArray(raw: string): SeedShardEntry[] {
  const m = /"cShards"\s*:\s*\[/.exec(raw);
  if (!m) {
    throw new Error('ignite: missing cShards array in bootstrap/seed.ts');
  }
  const start = m.index + m[0].length - 1;
  let depth = 0;
  let inStr = false;
  let esc = false;
  let end = -1;
  for (let i = start; i < raw.length; i += 1) {
    const ch = raw[i]!;
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '[') depth += 1;
    else if (ch === ']') {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end < 0) {
    throw new Error('ignite: unterminated cShards array in bootstrap/seed.ts');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.slice(start, end + 1));
  } catch (err) {
    throw new Error(`ignite: invalid cShards JSON in bootstrap/seed.ts: ${err instanceof Error ? err.message : String(err)}`);
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('ignite: cShards in bootstrap/seed.ts must be a non-empty array');
  }
  const out: SeedShardEntry[] = [];
  for (let i = 0; i < parsed.length; i += 1) {
    const ent = parsed[i] as { path?: unknown; sha256?: unknown } | null;
    if (!ent || typeof ent !== 'object' || typeof ent.path !== 'string' || typeof ent.sha256 !== 'string') {
      throw new Error(`ignite: invalid cShards[${i}] entry in bootstrap/seed.ts`);
    }
    if (!isValidShardRelPath(ent.path)) {
      throw new Error(`ignite: invalid cShards[${i}].path "${ent.path}" in bootstrap/seed.ts`);
    }
    if (!isSha256Hex64(ent.sha256)) {
      throw new Error(`ignite: invalid cShards[${i}].sha256 in bootstrap/seed.ts`);
    }
    out.push({ path: ent.path, sha256: ent.sha256 });
  }
  return out;
}

function readSeedInfo(rootDir: string): SeedInfo {
  const seedPath = join(rootDir, 'bootstrap/seed.ts');
  let raw: string;
  try {
    raw = readFileSync(seedPath, 'utf8');
  } catch (err) {
    throw new Error(`ignite: cannot read ${seedPath}: ${err instanceof Error ? err.message : String(err)}`);
  }
  const cArtifactSha256 = readSeedField(raw, 'cArtifactSha256');
  const cBundleSha256 = readSeedField(raw, 'cBundleSha256');
  const wasmArtifactSha256 = readSeedField(raw, 'wasmArtifactSha256');
  const sourceSha256 = readSeedField(raw, 'sourceSha256');
  const compilerVersion = readSeedField(raw, 'compilerVersion') || 'v2';
  if (!cArtifactSha256 || !cBundleSha256 || !wasmArtifactSha256 || !sourceSha256) {
    throw new Error('ignite: missing v2 seed hashes (including cBundleSha256) in bootstrap/seed.ts');
  }
  if (!isSha256Hex64(cBundleSha256)) {
    throw new Error('ignite: invalid cBundleSha256 in bootstrap/seed.ts');
  }
  const seedsDir = join(rootDir, 'bootstrap/seeds');
  const seedCHash = sha256File(join(seedsDir, 'compiler.c'));
  if (seedCHash !== cArtifactSha256) {
    throw new Error('ignite: bootstrap/seeds/compiler.c hash mismatch against seed.ts');
  }
  const cShards = parseSeedCShardsArray(raw);
  const shardSet = new Set<string>();
  for (const s of cShards) {
    if (shardSet.has(s.path)) {
      throw new Error(`ignite: duplicate cShards entry "${s.path}" in bootstrap/seed.ts`);
    }
    shardSet.add(s.path);
  }
  const cDir = join(seedsDir, 'c');
  if (!existsSync(cDir) || !statSync(cDir).isDirectory()) {
    throw new Error('ignite: missing bootstrap/seeds/c directory');
  }
  const diskShards = readdirSync(cDir)
    .filter((f) => f.endsWith('.c.seed'))
    .map((f) => `c/${f}`);
  for (const rel of diskShards) {
    if (!shardSet.has(rel)) {
      throw new Error(`ignite: unlisted shard file bootstrap/seeds/${rel}`);
    }
  }
  if (diskShards.length !== shardSet.size) {
    throw new Error(`ignite: bootstrap/seeds/c shard count mismatch (disk=${diskShards.length}, seed.ts=${shardSet.size})`);
  }
  for (const s of cShards) {
    const abs = join(seedsDir, s.path);
    const actual = sha256File(abs);
    if (actual !== s.sha256) {
      throw new Error(`ignite: shard hash mismatch for bootstrap/seeds/${s.path}`);
    }
  }
  const computedBundle = computeCanonicalBundleSha256(cShards);
  if (computedBundle !== cBundleSha256) {
    throw new Error(
      `ignite: bootstrap/seeds/c bundle hash mismatch (computed=${computedBundle}, seed.ts=${cBundleSha256})`,
    );
  }
  return { compilerVersion, cArtifactSha256, cBundleSha256, cShards, wasmArtifactSha256, sourceSha256 };
}

type CcFamily = 'clang' | 'gcc' | 'msvc' | 'unknown';
type LtoMode = 'off' | 'thin' | 'full';

type CcInfo = Readonly<{
  cc: string;
  family: CcFamily;
  ccVersion: string;
  hasLld: boolean;
  hasLlvmGold: boolean;
}>;

type IgniteBuildFlags = Readonly<{
  sectionGc: boolean;
  lto: LtoMode;
}>;

function parseLeadingPosInt(raw: string | undefined): number {
  if (!raw) return 0;
  const m = /^\s*(\d+)/.exec(raw);
  if (!m) return 0;
  const n = Number.parseInt(m[1]!, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function resolveHostVcpu(): number {
  const envCpu = parseLeadingPosInt(process.env['COORD_ENV_VCPU']);
  if (envCpu > 0) return envCpu;
  return Math.max(1, availableParallelism());
}

function resolveHostRamGiB(): number {
  const envRam = parseLeadingPosInt(process.env['COORD_ENV_RAM_GIB']);
  if (envRam > 0) return envRam;
  const gib = Math.floor(totalmem() / 1024 ** 3);
  return gib > 0 ? gib : 0;
}

function resolveShardCcJobs(): number {
  const envMax = parseLeadingPosInt(process.env['LITE_MAX_JOBS']);
  if (envMax > 0) return envMax;
  const vcpu = resolveHostVcpu();
  const ramGiB = resolveHostRamGiB();
  const tierCap = ramGiB > 0 && ramGiB <= 16 ? 4 : ramGiB >= 22 ? 12 : ramGiB > 16 ? 6 : 4;
  return Math.max(1, Math.min(vcpu, tierCap));
}

function findOnPath(exeName: string): string {
  const envPath = process.env['PATH'] ?? '';
  if (!envPath) return '';
  const delim = process.platform === 'win32' ? ';' : ':';
  for (const dir of envPath.split(delim)) {
    if (!dir) continue;
    const cand = join(dir, exeName);
    if (isFile(cand)) return cand;
  }
  return '';
}

function classifyCcFamily(banner: string): CcFamily {
  const low = banner.toLowerCase();
  if (low.includes('clang') || low.includes('apple llvm')) return 'clang';
  if (low.includes('microsoft (r) c/c++') || (low.includes('microsoft') && low.includes('optimizing compiler'))) {
    return 'msvc';
  }
  if (
    low.includes('free software foundation') ||
    low.includes('(gcc)') ||
    low.includes('gcc ') ||
    low.includes('gcc-') ||
    low.includes('gnu c')
  ) {
    return 'gcc';
  }
  return 'unknown';
}

function extractCcVersion(banner: string): string {
  for (const line of banner.split(/\r?\n/)) {
    const tr = line.trim();
    if (tr.length > 0) return tr;
  }
  return '';
}

function probeSingleCc(cc: string): CcInfo | null {
  const base = basename(cc).toLowerCase();
  const isCl = base === 'cl' || base === 'cl.exe';
  const res = spawnSync(cc, isCl ? [] : ['--version'], { encoding: 'utf8' });
  const combined = `${res.stdout ?? ''}\n${res.stderr ?? ''}`.trim();
  const family = classifyCcFamily(combined);
  if (res.error || (res.status !== 0 && family !== 'msvc')) {
    return null;
  }
  const ccVersion = extractCcVersion(combined);
  let hasLld = false;
  let hasLlvmGold = false;
  if (process.platform === 'linux' && (family === 'clang' || family === 'gcc')) {
    hasLld = findOnPath('ld.lld') !== '' || findOnPath('lld') !== '';
    if (family === 'clang') {
      for (const gp of [
        '/usr/lib/LLVMgold.so',
        '/usr/lib64/LLVMgold.so',
        '/usr/lib/x86_64-linux-gnu/LLVMgold.so',
        '/usr/lib/aarch64-linux-gnu/LLVMgold.so',
      ]) {
        if (isFile(gp)) {
          hasLlvmGold = true;
          break;
        }
      }
    }
  }
  return { cc, family, ccVersion, hasLld, hasLlvmGold };
}

function resolvePreferredCc(): string {
  const envCc = (process.env['CC'] ?? '').trim();
  if (envCc) return envCc;
  const isWin = process.platform === 'win32';
  if (findOnPath(isWin ? 'clang.exe' : 'clang') !== '' && probeSingleCc('clang') !== null) {
    return 'clang';
  }
  if (findOnPath(isWin ? 'gcc.exe' : 'gcc') !== '' && probeSingleCc('gcc') !== null) {
    return 'gcc';
  }
  return 'cc';
}

function resolveCc(): CcInfo {
  const cc = resolvePreferredCc();
  const probed = probeSingleCc(cc);
  if (!probed) {
    throw new Error(
      `ignite: no working C compiler (${cc}) found; bootstrap/seeds/compiler.wasm is available for zero-CC WASM compilation`,
    );
  }
  return probed;
}

function readIgniteEnvFlags(): IgniteBuildFlags {
  let sectionGc = true;
  let lto: LtoMode = 'off';
  const rawGc = (process.env['LITE_IGNITE_SECTION_GC'] ?? '').trim().toLowerCase();
  if (rawGc) {
    if (rawGc === '0' || rawGc === 'false' || rawGc === 'off') sectionGc = false;
    else if (rawGc === '1' || rawGc === 'true' || rawGc === 'on') sectionGc = true;
    else throw new Error(`ignite: invalid LITE_IGNITE_SECTION_GC value "${rawGc}" (expected on/off/true/false/1/0)`);
  }
  const rawLto = (process.env['LITE_IGNITE_LTO'] ?? '').trim().toLowerCase();
  if (rawLto) {
    if (rawLto === 'off' || rawLto === 'thin' || rawLto === 'full') lto = rawLto;
    else throw new Error(`ignite: invalid LITE_IGNITE_LTO value "${rawLto}" (expected off, thin, or full)`);
  }
  return { sectionGc, lto };
}

function buildIgniteCompileObjFlags(ccInfo: CcInfo, ccOpt: string, flags: IgniteBuildFlags): string[] {
  if (ccInfo.family === 'msvc') {
    const mOpt = ccOpt === '-O0' ? '/Od' : ccOpt === '-O1' || ccOpt === '-Os' || ccOpt === '-Oz' ? '/O1' : '/O2';
    const args: string[] = ['/nologo', '/std:c11', mOpt];
    if (flags.sectionGc) args.push('/Gy', '/Gw');
    if (flags.lto !== 'off') args.push('/GL');
    return args;
  }
  const args: string[] = ['-std=c11'];
  if (process.platform === 'linux') args.push('-D_DEFAULT_SOURCE');
  args.push(ccOpt);
  if (flags.sectionGc) args.push('-ffunction-sections', '-fdata-sections');
  if (flags.lto === 'thin') {
    args.push(ccInfo.family === 'gcc' ? '-flto=auto' : ccInfo.family === 'clang' ? '-flto=thin' : '-flto');
  } else if (flags.lto === 'full') {
    args.push('-flto');
  }
  return args;
}

function buildIgniteLinkObjsArgs(
  ccInfo: CcInfo,
  ccOpt: string,
  flags: IgniteBuildFlags,
  objPaths: readonly string[],
  outBin: string,
  extraFlags: readonly string[] = [],
): string[] {
  if (flags.lto !== 'off' && ccInfo.family === 'clang' && process.platform === 'linux' && !ccInfo.hasLld && !ccInfo.hasLlvmGold) {
    throw new Error(
      `ignite: --lto=${flags.lto} with Linux Clang requires 'lld' (ld.lld) or 'LLVMgold.so'; install lld or use --lto=off`,
    );
  }
  if (ccInfo.family === 'msvc') {
    const mOpt = ccOpt === '-O0' ? '/Od' : ccOpt === '-O1' || ccOpt === '-Os' || ccOpt === '-Oz' ? '/O1' : '/O2';
    const args: string[] = ['/nologo', mOpt, `/Fe:${outBin}`, ...objPaths];
    const linkArgs: string[] = [];
    if (flags.sectionGc) linkArgs.push('/OPT:REF');
    if (flags.lto !== 'off') linkArgs.push('/LTCG');
    for (const ef of extraFlags) {
      const t = ef.trim();
      if (t && t !== '/link') linkArgs.push(t);
    }
    if (linkArgs.length > 0) args.push('/link', ...linkArgs);
    return args;
  }
  const args: string[] = [ccOpt];
  if (flags.lto === 'thin') {
    args.push(ccInfo.family === 'gcc' ? '-flto=auto' : ccInfo.family === 'clang' ? '-flto=thin' : '-flto');
  } else if (flags.lto === 'full') {
    args.push('-flto');
  }
  if (process.platform === 'linux' && ccInfo.hasLld && (ccInfo.family === 'clang' || ccInfo.family === 'gcc')) {
    args.push('-fuse-ld=lld');
  }
  args.push(...objPaths, '-o', outBin);
  if (flags.sectionGc) {
    if (process.platform === 'darwin') args.push('-Wl,-dead_strip');
    else if (process.platform === 'linux') args.push('-Wl,--gc-sections');
  }
  args.push(...extraFlags);
  return args;
}

function buildIgniteCcArgs(
  ccInfo: CcInfo,
  ccOpt: string,
  flags: IgniteBuildFlags,
  cPath: string,
  outBin: string,
  extraFlags: readonly string[] = [],
): string[] {
  if (flags.lto !== 'off' && ccInfo.family === 'clang' && process.platform === 'linux' && !ccInfo.hasLld && !ccInfo.hasLlvmGold) {
    throw new Error(
      `ignite: --lto=${flags.lto} with Linux Clang requires 'lld' (ld.lld) or 'LLVMgold.so'; install lld or use --lto=off`,
    );
  }
  if (ccInfo.family === 'msvc') {
    const args = buildIgniteCompileObjFlags(ccInfo, ccOpt, flags);
    const linkArgs: string[] = [];
    if (flags.sectionGc) linkArgs.push('/OPT:REF');
    if (flags.lto !== 'off') linkArgs.push('/LTCG');
    args.push(`/Fe:${outBin}`, cPath);
    for (const ef of extraFlags) {
      const t = ef.trim();
      if (t && t !== '/link') linkArgs.push(t);
    }
    if (linkArgs.length > 0) args.push('/link', ...linkArgs);
    return args;
  }
  const args = buildIgniteCompileObjFlags(ccInfo, ccOpt, flags);
  if (process.platform === 'linux' && ccInfo.hasLld && (ccInfo.family === 'clang' || ccInfo.family === 'gcc')) {
    args.push('-fuse-ld=lld');
  }
  args.push(cPath, '-o', outBin);
  if (flags.sectionGc) {
    if (process.platform === 'darwin') args.push('-Wl,-dead_strip');
    else if (process.platform === 'linux') args.push('-Wl,--gc-sections');
  }
  args.push(...extraFlags);
  return args;
}

function parseSeedVersionFromNote(note: string): number {
  const m = /(?:^|[\s(-])v(\d+)\b/i.exec(note);
  if (!m) return 0;
  const ver = Number.parseInt(m[1]!, 10);
  return Number.isFinite(ver) && ver >= 10 ? ver : 0;
}

function isShardedEmitCapable(rootDir: string, compilerPath: string): boolean {
  const noSplit = (process.env['LITE_NO_SPLIT_C'] ?? '').trim().toLowerCase();
  if (noSplit === '1' || noSplit === 'true' || noSplit === 'yes') return false;
  const forceSplit = (process.env['LITE_SPLIT_C'] ?? '').trim().toLowerCase();
  if (forceSplit === '1' || forceSplit === 'true' || forceSplit === 'yes') return true;
  if (compilerPath) {
    const parsed = readCompilerProvenance(compilerPath);
    if (parsed && (parsed.shardedC === true || parsed.splitCDir === true)) return true;
  }
  const seedPath = join(rootDir, 'bootstrap/seed.ts');
  if (isFile(seedPath)) {
    try {
      const raw = readFileSync(seedPath, 'utf8');
      if (/"(?:shardedC|splitCDir)"\s*:\s*true\b/.test(raw)) return true;
      const verM = /"seedVersion"\s*:\s*(\d+)/.exec(raw);
      if (verM && Number.parseInt(verM[1]!, 10) >= 44) return true;
      const note = readSeedField(raw, 'note');
      if (note && parseSeedVersionFromNote(note) >= 44) return true;
    } catch {
      // Ignore unreadable seed metadata.
    }
  }
  return false;
}

function resolveObjCacheDir(rootDir: string): string {
  const envDir = (process.env['LITE_OBJ_CACHE_DIR'] ?? '').trim();
  return envDir || join(resolveSharedCacheDir(rootDir), 'obj-cache');
}

function computeObjCacheKey(
  shardCHash: string,
  ccInfo: CcInfo,
  hostTargetKey: string,
  compileFlags: readonly string[],
): string {
  return sha256Bytes(
    `lite-obj-cache-v1\n${ccInfo.cc}\n${ccInfo.ccVersion}\n${hostTargetKey}\n${compileFlags.join('\n')}\n${shardCHash}`,
  );
}

function isValidCachedObj(objPath: string): boolean {
  try {
    const st = statSync(objPath);
    if (!st.isFile() || st.size <= 0) return false;
    const metaPath = `${objPath}.sha256`;
    if (!isFile(metaPath)) return false;
    const expected = readFileSync(metaPath, 'utf8').trim();
    if (!/^[0-9a-f]{64}$/.test(expected)) return false;
    return sha256File(objPath) === expected;
  } catch {
    return false;
  }
}

function readEmittedShardPaths(cPath: string, splitCDir: string): string[] {
  const manifestPath = `${cPath}.shards`;
  if (isFile(manifestPath)) {
    const out: string[] = [];
    for (const line of readFileSync(manifestPath, 'utf8').split(/\r?\n/)) {
      const tr = line.trim();
      if (tr && isFile(tr)) out.push(tr);
    }
    if (out.length > 0) return out;
  }
  if (splitCDir && existsSync(splitCDir)) {
    return readdirSync(splitCDir)
      .filter((f) => f.endsWith('.c'))
      .sort()
      .map((f) => join(splitCDir, f))
      .filter((p) => isFile(p));
  }
  return [];
}

function hasCocoaCoreGraphicsMarker(monolithicCPath: string, shardPaths: readonly string[], splitCDir: string): boolean {
  if (process.platform !== 'darwin') return false;
  const marker = 'LITE_LINK_FRAMEWORKS: Cocoa CoreGraphics';
  if (shardPaths.length > 0) {
    const rtCand = splitCDir ? join(splitCDir, 'lt_runtime.c') : '';
    if (rtCand && isFile(rtCand) && readFileSync(rtCand, 'utf8').includes(marker)) {
      return true;
    }
    for (const sp of shardPaths) {
      if (basename(sp) === 'lt_runtime.c' && sp !== rtCand && isFile(sp) && readFileSync(sp, 'utf8').includes(marker)) {
        return true;
      }
    }
    return false;
  }
  return isFile(monolithicCPath) && readFileSync(monolithicCPath, 'utf8').includes(marker);
}

async function compileShardsWithObjCacheAsync(
  rootDir: string,
  shardCPaths: readonly string[],
  outBin: string,
  ccInfo: CcInfo,
  ccOpt: string,
  flags: IgniteBuildFlags,
  hostTarget: string,
  extraFlags: readonly string[],
): Promise<void> {
  if (shardCPaths.length === 0) {
    throw new Error('ignite: no C shards to compile');
  }
  const objCacheDir = resolveObjCacheDir(rootDir);
  mkdirSync(objCacheDir, { recursive: true });

  const compileFlags = buildIgniteCompileObjFlags(ccInfo, ccOpt, flags);
  const normArch = process.arch === 'x86_64' ? 'x64' : process.arch === 'aarch64' ? 'arm64' : process.arch;
  const hostTargetKey = `${process.platform}-${normArch}:${hostTarget}`;
  const allObjPaths: string[] = [];
  const misses: { shardC: string; dstObj: string; tmpObj: string }[] = [];
  const seenMissKeys = new Set<string>();
  const stamp = `${process.pid}-${Date.now()}`;

  for (let i = 0; i < shardCPaths.length; i += 1) {
    const shardC = shardCPaths[i]!;
    const shardCHash = sha256File(shardC);
    if (!shardCHash) throw new Error(`ignite: cannot hash shard ${shardC}`);
    const objKey = computeObjCacheKey(shardCHash, ccInfo, hostTargetKey, compileFlags);
    const cachedObj = join(objCacheDir, `${objKey}.o`);
    allObjPaths.push(cachedObj);
    if (!isValidCachedObj(cachedObj) && !seenMissKeys.has(objKey)) {
      seenMissKeys.add(objKey);
      misses.push({
        shardC,
        dstObj: cachedObj,
        tmpObj: join(objCacheDir, `.tmp-${objKey}-${stamp}-${i}.o`),
      });
    }
  }

  if (misses.length > 0) {
    const workerCount = Math.max(1, Math.min(misses.length, resolveShardCcJobs()));
    let nextIdx = 0;
    let firstErr: Error | null = null;
    const workers: Promise<void>[] = [];
    for (let w = 0; w < workerCount; w += 1) {
      workers.push(
        (async () => {
          while (firstErr === null) {
            const idx = nextIdx;
            nextIdx += 1;
            if (idx >= misses.length) break;
            const job = misses[idx]!;
            const isCSeed = job.shardC.endsWith('.c.seed');
            const cArgs =
              ccInfo.family === 'msvc'
                ? [...compileFlags, '/c', `/Fo:${job.tmpObj}`, ...(isCSeed ? ['/Tc'] : []), job.shardC]
                : [...compileFlags, '-c', ...(isCSeed ? ['-x', 'c'] : []), job.shardC, '-o', job.tmpObj];
            const res = await runSpawnAsync(ccInfo.cc, cArgs, rootDir);
            if (res.error || res.status !== 0) {
              rmSync(job.tmpObj, { force: true });
              const detail = res.error ? res.error.message : (res.stderr || res.stdout).trim();
              if (firstErr === null) {
                firstErr = new Error(`ignite: cc -c failed for ${job.shardC}: ${detail}`);
              }
              break;
            }
            const objSha = sha256File(job.tmpObj);
            if (!objSha) {
              rmSync(job.tmpObj, { force: true });
              if (firstErr === null) {
                firstErr = new Error(`ignite: missing compiled object ${job.tmpObj}`);
              }
              break;
            }
            const tmpMeta = `${job.tmpObj}.sha256`;
            try {
              writeFileSync(tmpMeta, `${objSha}\n`, 'utf8');
              renameSync(job.tmpObj, job.dstObj);
              renameSync(tmpMeta, `${job.dstObj}.sha256`);
            } catch (err) {
              rmSync(job.tmpObj, { force: true });
              rmSync(tmpMeta, { force: true });
              if (firstErr === null) {
                firstErr = err instanceof Error ? err : new Error(String(err));
              }
              break;
            }
          }
        })(),
      );
    }
    await Promise.all(workers);
    if (firstErr !== null) {
      for (const m of misses) {
        rmSync(m.tmpObj, { force: true });
        rmSync(`${m.tmpObj}.sha256`, { force: true });
      }
      throw firstErr;
    }
  }

  const linkArgs = buildIgniteLinkObjsArgs(ccInfo, ccOpt, flags, allObjPaths, outBin, extraFlags);
  const linkRes = await runSpawnAsync(ccInfo.cc, linkArgs, rootDir);
  if (linkRes.error || linkRes.status !== 0) {
    const detail = linkRes.error ? linkRes.error.message : (linkRes.stderr || linkRes.stdout).trim();
    throw new Error(`ignite: cc link failed: ${detail}`);
  }
}

type BootstrapCompiler = Readonly<{
  path: string;
  escalated: boolean;
  sharded: boolean;
}>;

async function ensureSeedBootstrapCompiler(
  rootDir: string,
  ccInfo: CcInfo,
  seed: SeedInfo,
  flags: IgniteBuildFlags,
  force: boolean,
  lockAlreadyHeld = false,
): Promise<string> {
  const bootDir = join(rootDir, 'dist/bootstrap');
  mkdirSync(bootDir, { recursive: true });
  const sharedBootRoot = join(resolveSharedCacheDir(rootDir), 'bootstrap');
  const hostTarget = resolveHostLiteTarget();
  const seedCcOpt = resolveSeedCcOpt();

  const trackedWasm = join(rootDir, 'bootstrap/seeds/compiler.wasm');
  const distWasm = join(bootDir, 'compiler.wasm');
  if (isFile(trackedWasm) && (force || sha256FileIndexed(rootDir, distWasm) !== seed.wasmArtifactSha256)) {
    copyFileAtomicWithSidecar(trackedWasm, distWasm);
  }

  const litecPath = join(bootDir, 'litec');
  const provPath = join(bootDir, 'litec.provenance.json');
  const bootKey = sha256Bytes(
    `${seed.cArtifactSha256}\n${seed.cBundleSha256}\n${ccInfo.cc}\n${ccInfo.ccVersion}\n${seedCcOpt}\n${flags.sectionGc ? 'gc1' : 'gc0'}\n${flags.lto}\n${hostTarget}`,
  ).slice(0, 32);
  const sharedBootDir = join(sharedBootRoot, bootKey);
  const sharedLitec = join(sharedBootDir, 'litec');
  const sharedProv = join(sharedBootDir, 'litec.provenance.json');

  const isProvMatch = (pPath: string, bPath: string, requireSidecar: boolean): string | null => {
    if (!isFile(pPath) || !isFile(bPath)) return null;
    try {
      const provText = readFileSync(pPath, 'utf8');
      const prov = JSON.parse(provText) as {
        compilerCSha256?: unknown;
        compilerCBundleSha256?: unknown;
        cc?: unknown;
        ccVersion?: unknown;
        ccOpt?: unknown;
        sectionGc?: unknown;
        lto?: unknown;
        artifactSha256?: unknown;
      };
      if (
        prov.compilerCSha256 !== seed.cArtifactSha256 ||
        prov.compilerCBundleSha256 !== seed.cBundleSha256 ||
        prov.cc !== ccInfo.cc ||
        prov.ccVersion !== ccInfo.ccVersion ||
        prov.ccOpt !== seedCcOpt ||
        prov.sectionGc !== flags.sectionGc ||
        prov.lto !== flags.lto ||
        typeof prov.artifactSha256 !== 'string'
      ) {
        return null;
      }
      const ok = requireSidecar
        ? verifySidecarSha256(bPath) === prov.artifactSha256
        : sha256FileIndexed(rootDir, bPath) === prov.artifactSha256;
      return ok ? provText : null;
    } catch {
      return null;
    }
  };

  if (!force && isProvMatch(provPath, litecPath, false) !== null) {
    return litecPath;
  }

  if (!force) {
    const sharedProvText = isProvMatch(sharedProv, sharedLitec, true);
    if (sharedProvText !== null) {
      copyFileAtomicWithSidecar(sharedLitec, litecPath, 0o755);
      writeFileAtomic(provPath, sharedProvText);
      return litecPath;
    }
  }

  const shardPaths = seed.cShards.map((s) => join(rootDir, 'bootstrap/seeds', s.path));
  const tmpBin = join(bootDir, `.litec.${process.pid}.tmp`);
  const releaseLock = lockAlreadyHeld ? () => {} : await acquireHeavyBuildLockAsync('igniter:bootstrap-litec');
  try {
    await compileShardsWithObjCacheAsync(
      rootDir,
      shardPaths,
      tmpBin,
      ccInfo,
      seedCcOpt,
      flags,
      hostTarget,
      [],
    );
  } catch (err) {
    rmSync(tmpBin, { force: true });
    throw new Error(`ignite: failed to build dist/bootstrap/litec: ${err instanceof Error ? err.message : String(err)}`);
  } finally {
    releaseLock();
  }
  chmodSync(tmpBin, 0o755);
  const artSha = sha256File(tmpBin);
  if (!artSha) {
    rmSync(tmpBin, { force: true });
    throw new Error('ignite: built litec binary disappeared');
  }
  renameSync(tmpBin, litecPath);
  const provText =
    JSON.stringify(
      {
        compilerCSha256: seed.cArtifactSha256,
        compilerCBundleSha256: seed.cBundleSha256,
        shardedC: true,
        splitCDir: true,
        cc: ccInfo.cc,
        ccVersion: ccInfo.ccVersion,
        ccOpt: seedCcOpt,
        sectionGc: flags.sectionGc,
        lto: flags.lto,
        artifactSha256: artSha,
      },
      null,
      2,
    ) + '\n';
  writeFileAtomic(provPath, provText);
  try {
    copyFileAtomicWithSidecar(litecPath, sharedLitec, 0o755);
    writeFileAtomic(sharedProv, provText);
  } catch {
    // Non-fatal shared cache publish error.
  }
  return litecPath;
}

async function ensureBootstrapCompiler(
  rootDir: string,
  ccInfo: CcInfo,
  seed: SeedInfo,
  flags: IgniteBuildFlags,
  force: boolean,
): Promise<BootstrapCompiler> {
  const bootDir = join(rootDir, 'dist/bootstrap');
  mkdirSync(bootDir, { recursive: true });
  const trackedWasm = join(rootDir, 'bootstrap/seeds/compiler.wasm');
  const distWasm = join(bootDir, 'compiler.wasm');
  if (isFile(trackedWasm) && (force || sha256FileIndexed(rootDir, distWasm) !== seed.wasmArtifactSha256)) {
    copyFileAtomicWithSidecar(trackedWasm, distWasm);
  }

  if (!force) {
    const hostTarget = resolveHostLiteTarget();
    const escalated = resolveEscalatedBootstrap(rootDir, ccInfo, hostTarget);
    if (escalated) {
      return { path: escalated.path, escalated: true, sharded: escalated.sharded };
    }
  }
  const seedLitec = await ensureSeedBootstrapCompiler(rootDir, ccInfo, seed, flags, force);
  return { path: seedLitec, escalated: false, sharded: true };
}

function resolveHostLiteTarget(): string {
  if (process.platform === 'linux') {
    return process.arch === 'arm64' ? 'aarch64-linux-gnu' : 'linux-x64';
  }
  if (process.platform === 'win32') return 'win32';
  return '';
}

function validateToolCachePaths(
  rootDir: string,
  name: string,
  toolPath: string,
  provPath: string,
  seed: SeedInfo,
  ccInfo: CcInfo,
  ccOpt: string,
  flags: IgniteBuildFlags,
  requireSidecar: boolean,
): { path: string; sha256: string; provText: string } | null {
  if (!isFile(toolPath) || !isFile(provPath)) return null;
  try {
    const provText = readFileSync(provPath, 'utf8');
    const prov = JSON.parse(provText) as {
      target?: unknown;
      hostTarget?: unknown;
      tool?: unknown;
      cc?: unknown;
      ccVersion?: unknown;
      ccOpt?: unknown;
      sectionGc?: unknown;
      lto?: unknown;
      compilerArtifactSha256?: unknown;
      compilerCBundleSha256?: unknown;
      artifactSha256?: unknown;
      dependencies?: unknown;
    };
    const expectedHostTarget = resolveHostLiteTarget();
    const hostTargetOk =
      expectedHostTarget === ''
        ? prov.hostTarget === undefined || prov.hostTarget === ''
        : prov.hostTarget === expectedHostTarget;
    if (
      prov.target !== 'c' ||
      !hostTargetOk ||
      prov.tool !== name ||
      prov.cc !== ccInfo.cc ||
      prov.ccVersion !== ccInfo.ccVersion ||
      prov.ccOpt !== ccOpt ||
      prov.sectionGc !== flags.sectionGc ||
      prov.lto !== flags.lto ||
      prov.compilerArtifactSha256 !== seed.cArtifactSha256 ||
      prov.compilerCBundleSha256 !== seed.cBundleSha256 ||
      typeof prov.artifactSha256 !== 'string' ||
      !Array.isArray(prov.dependencies) ||
      prov.dependencies.length === 0
    ) {
      return null;
    }
    const artOk = requireSidecar
      ? verifySidecarSha256(toolPath) === prov.artifactSha256
      : sha256FileIndexed(rootDir, toolPath) === prov.artifactSha256;
    if (!artOk) return null;
    const expectedEntry = `tools/src/${name}.lts`;
    for (let i = 0; i < prov.dependencies.length; i += 1) {
      const dep = prov.dependencies[i] as { path?: unknown; sha256?: unknown };
      if (typeof dep?.path !== 'string' || typeof dep.sha256 !== 'string' || !isValidRelPath(dep.path)) {
        return null;
      }
      if (i === 0 && dep.path !== expectedEntry) return null;
      if (sha256FileIndexed(rootDir, join(rootDir, dep.path)) !== dep.sha256) return null;
    }
    return { path: toolPath, sha256: prov.artifactSha256, provText };
  } catch {
    return null;
  }
}

function sharedToolCacheConfigDir(rootDir: string, name: string, seed: SeedInfo, ccInfo: CcInfo, ccOpt: string, flags: IgniteBuildFlags): string {
  const srcSha = sha256FileIndexed(rootDir, join(rootDir, 'tools/src', `${name}.lts`)) ?? '';
  const hostTarget = resolveHostLiteTarget();
  const key = sha256Bytes(
    `${name}\n${hostTarget}\n${ccInfo.cc}\n${ccInfo.ccVersion}\n${ccOpt}\n${flags.sectionGc ? 'gc1' : 'gc0'}\n${flags.lto}\n${seed.cArtifactSha256}\n${seed.cBundleSha256}\n${srcSha}`,
  ).slice(0, 32);
  return join(resolveSharedCacheDir(rootDir), 'tools', name, key);
}

function readValidToolCache(
  rootDir: string,
  name: string,
  seed: SeedInfo,
  ccInfo: CcInfo,
  ccOpt: string,
  flags: IgniteBuildFlags,
): { path: string; sha256: string } | null {
  const distDir = join(rootDir, 'dist/tools');
  const toolPath = join(distDir, name);
  const provPath = join(distDir, `${name}.provenance.json`);
  const localHit = validateToolCachePaths(rootDir, name, toolPath, provPath, seed, ccInfo, ccOpt, flags, false);
  if (localHit) return { path: localHit.path, sha256: localHit.sha256 };
  const cfgDir = sharedToolCacheConfigDir(rootDir, name, seed, ccInfo, ccOpt, flags);
  if (!existsSync(cfgDir)) return null;
  const candidates: string[] = [];
  try {
    for (const ent of readdirSync(cfgDir)) {
      if (/^[0-9a-f]{64}$/.test(ent)) {
        candidates.push(join(cfgDir, ent));
      }
    }
  } catch {
    return null;
  }
  for (const sDir of candidates) {
    const sTool = join(sDir, name);
    const sProv = join(sDir, `${name}.provenance.json`);
    const sharedHit = validateToolCachePaths(rootDir, name, sTool, sProv, seed, ccInfo, ccOpt, flags, true);
    if (!sharedHit) continue;
    try {
      const copiedSha = copyFileAtomicWithSidecar(sTool, toolPath, 0o755);
      if (copiedSha !== sharedHit.sha256) {
        rmSync(toolPath, { force: true });
        rmSync(`${toolPath}.sha256`, { force: true });
        continue;
      }
      writeFileAtomic(provPath, sharedHit.provText);
      return { path: toolPath, sha256: copiedSha };
    } catch {
      rmSync(toolPath, { force: true });
      rmSync(`${toolPath}.sha256`, { force: true });
      continue;
    }
  }
  return null;
}

async function igniteTool(
  rootDir: string,
  name: string,
  ccInfo: CcInfo,
  seed: SeedInfo,
  flags: IgniteBuildFlags,
  force: boolean,
  allowSkipExternal: boolean,
): Promise<ToolResult> {
  if (EXTERNAL_ONLY_TOOLS.has(name)) {
    if (allowSkipExternal) {
      return { name, target: 'skipped', path: '', sha256: '', rebuilt: false };
    }
    throw new Error(`ignite: ${name} requires external Node/HTTP/TS host bindings and cannot be ignited as a native v2 C11 binary`);
  }

  const srcPath = join(rootDir, 'tools/src', `${name}.lts`);
  if (!isFile(srcPath)) {
    throw new Error(`ignite: unknown tool "${name}" (missing ${srcPath})`);
  }

  const isDevIgnite = process.env.LITE_IGNITE_DEV === '1';
  const toolCcOpt = isDevIgnite ? '-O0' : '-O1';
  const ccOpt = isDevIgnite && name === 'cli' ? '-O1' : toolCcOpt;
  if (!force) {
    const cached = readValidToolCache(rootDir, name, seed, ccInfo, ccOpt, flags);
    if (cached) {
      return { name, target: 'c', path: cached.path, sha256: cached.sha256, rebuilt: false };
    }
    if (isDevIgnite && ccOpt !== '-O1') {
      const prodCached = readValidToolCache(rootDir, name, seed, ccInfo, '-O1', flags);
      if (prodCached) {
        return { name, target: 'c', path: prodCached.path, sha256: prodCached.sha256, rebuilt: false };
      }
    }
  }

  const boot = await ensureBootstrapCompiler(rootDir, ccInfo, seed, flags, false);
  mkdirSync(join(rootDir, 'dist/tools'), { recursive: true });
  return igniteToolAsync(rootDir, name, ccInfo, seed, flags, force, allowSkipExternal, boot);
}

const CORE_TOOLS: readonly string[] = [
  'cli', 'bootstrap', 'ignite', 'build', 'run', 'check', 'test',
  'test-runner', 'fmt', 'verify', 'xray', 'compile', 'compile-lvm', 'lsp', 'debug', 'cache',
];

type SpawnResult = Readonly<{ status: number | null; stdout: string; stderr: string; error?: Error }>;

function runSpawnAsync(cmd: string, args: readonly string[], cwd: string): Promise<SpawnResult> {
  return new Promise((resolvePromise) => {
    const child = spawn(cmd, args, { cwd, env: childEnvWithHeavyLock(), stdio: ['ignore', 'pipe', 'pipe'] });
    const outChunks: Buffer[] = [];
    const errChunks: Buffer[] = [];
    child.stdout?.on('data', (c: Buffer) => outChunks.push(c));
    child.stderr?.on('data', (c: Buffer) => errChunks.push(c));
    child.on('error', (error) => {
      resolvePromise({
        status: null,
        stdout: Buffer.concat(outChunks).toString('utf8'),
        stderr: Buffer.concat(errChunks).toString('utf8'),
        error,
      });
    });
    child.on('close', (status) => {
      resolvePromise({
        status,
        stdout: Buffer.concat(outChunks).toString('utf8'),
        stderr: Buffer.concat(errChunks).toString('utf8'),
      });
    });
  });
}

async function igniteToolAsync(
  rootDir: string,
  name: string,
  ccInfo: CcInfo,
  seed: SeedInfo,
  flags: IgniteBuildFlags,
  force: boolean,
  allowSkipExternal: boolean,
  boot: BootstrapCompiler,
): Promise<ToolResult> {
  if (EXTERNAL_ONLY_TOOLS.has(name)) {
    if (allowSkipExternal) {
      return { name, target: 'skipped', path: '', sha256: '', rebuilt: false };
    }
    throw new Error(`ignite: ${name} requires external Node/HTTP/TS host bindings and cannot be ignited as a native v2 C11 binary`);
  }
  const srcPath = join(rootDir, 'tools/src', `${name}.lts`);
  if (!isFile(srcPath)) {
    throw new Error(`ignite: unknown tool "${name}" (missing ${srcPath})`);
  }
  const distDir = join(rootDir, 'dist/tools');
  const isDevIgnite = process.env.LITE_IGNITE_DEV === '1';
  const toolCcOpt = isDevIgnite ? '-O0' : '-O1';
  // Seed litec fails #NoPanic under -Odev; keep -Os while cc -O0 cuts dev rebuilds to seconds.
  const toolLiteOpt = '-Os';
  // `cli` evaluates lite.lt manifests in-process via the bundled compiler; keeping it
  // at -O1 avoids -O0 stack overflows and keeps dev CLI invocations fast.
  const ccOpt = isDevIgnite && name === 'cli' ? '-O1' : toolCcOpt;
  if (!force) {
    const cached = readValidToolCache(rootDir, name, seed, ccInfo, ccOpt, flags);
    if (cached) return { name, target: 'c', path: cached.path, sha256: cached.sha256, rebuilt: false };
    // Dev mode may reuse a validated production (-O1) artifact when present.
    if (isDevIgnite && ccOpt !== '-O1') {
      const prodCached = readValidToolCache(rootDir, name, seed, ccInfo, '-O1', flags);
      if (prodCached) {
        return { name, target: 'c', path: prodCached.path, sha256: prodCached.sha256, rebuilt: false };
      }
    }
  }

  const workDir = mkdtempSync(join(tmpdir(), 'lite-ignite-v2-'));
  const tmpBin = join(distDir, `.${name}.${process.pid}.tmp`);
  const releaseLock = await acquireHeavyBuildLockAsync(`igniter:${name}`);
  try {
    const cPath = join(workDir, `${name}.c`);
    const depsTxt = join(workDir, 'deps.txt');
    const splitCDir = join(workDir, 'shards');
    const noSplitRaw = (process.env['LITE_NO_SPLIT_C'] ?? '').trim().toLowerCase();
    const noSplit = noSplitRaw === '1' || noSplitRaw === 'true' || noSplitRaw === 'yes';
    const hostTarget = resolveHostLiteTarget();

    const tryEmit = async (compilerPath: string, allowSplit: boolean): Promise<{ res: SpawnResult; usedSplit: boolean }> => {
      rmSync(splitCDir, { recursive: true, force: true });
      rmSync(cPath, { force: true });
      rmSync(`${cPath}.shards`, { force: true });
      rmSync(depsTxt, { force: true });
      const compArgs: string[] = [toolLiteOpt, '--emit=c'];
      if (allowSplit) {
        mkdirSync(splitCDir, { recursive: true });
        compArgs.push('-C', 'nativeC.splitC=32', '--split-c-dir', splitCDir);
      }
      if (hostTarget) compArgs.push('--target', hostTarget);
      compArgs.push('--root', rootDir, '--deps-out', depsTxt, srcPath, '-o', cPath);
      const runEmit = async (args: string[]): Promise<SpawnResult> =>
        process.platform === 'linux'
          ? runSpawnAsync('/bin/sh', ['-c', 'ulimit -s 65536 2>/dev/null || true; exec "$@"', 'lite-emit', compilerPath, ...args], rootDir)
          : runSpawnAsync(compilerPath, args, rootDir);
      let res = await runEmit(compArgs);
      if (allowSplit && (res.error || res.status !== 0)) {
        rmSync(splitCDir, { recursive: true, force: true });
        mkdirSync(splitCDir, { recursive: true });
        const fallbackArgs: string[] = [toolLiteOpt, '--emit=c', '--split-c-dir', splitCDir];
        if (hostTarget) fallbackArgs.push('--target', hostTarget);
        fallbackArgs.push('--root', rootDir, '--deps-out', depsTxt, srcPath, '-o', cPath);
        res = await runEmit(fallbackArgs);
      }
      return { res, usedSplit: allowSplit };
    };

    const initialSplit = !noSplit && (boot.sharded || isShardedEmitCapable(rootDir, boot.path));
    let emitted = await tryEmit(boot.path, initialSplit);
    if ((emitted.res.error || emitted.res.status !== 0) && boot.escalated) {
      process.stderr.write(`ignite: escalated bootstrap failed for ${name}; falling back to tracked seed compiler.c\n`);
      const seedLitec = await ensureSeedBootstrapCompiler(rootDir, ccInfo, seed, flags, false, true);
      const seedSplit = !noSplit && isShardedEmitCapable(rootDir, seedLitec);
      emitted = await tryEmit(seedLitec, seedSplit);
    }
    const compRes = emitted.res;
    const useSplitC = emitted.usedSplit;
    if (compRes.error || compRes.status !== 0) {
      const detail = compRes.error ? compRes.error.message : (compRes.stderr || compRes.stdout).trim();
      throw new Error(`ignite: v2 C11 compile failed for ${name}: ${detail}`);
    }

    const shardPaths = useSplitC ? readEmittedShardPaths(cPath, splitCDir) : [];
    const extraFlags: string[] = [];
    if (hasCocoaCoreGraphicsMarker(cPath, shardPaths, splitCDir)) {
      extraFlags.push('-framework', 'Cocoa', '-framework', 'CoreGraphics');
    }
    if (shardPaths.length > 0) {
      await compileShardsWithObjCacheAsync(
        rootDir,
        shardPaths,
        tmpBin,
        ccInfo,
        ccOpt,
        flags,
        hostTarget,
        extraFlags,
      );
    } else {
      const ccArgs = buildIgniteCcArgs(ccInfo, ccOpt, flags, cPath, tmpBin, extraFlags);
      const ccRes = await runSpawnAsync(ccInfo.cc, ccArgs, rootDir);
      if (ccRes.error || ccRes.status !== 0) {
        const detail = ccRes.error ? ccRes.error.message : (ccRes.stderr || ccRes.stdout).trim();
        throw new Error(`ignite: cc failed for ${name}: ${detail}`);
      }
    }

    chmodSync(tmpBin, 0o755);
    const artSha = sha256File(tmpBin);
    if (!artSha) {
      throw new Error(`ignite: output binary missing for ${name}`);
    }
    const finalPath = join(distDir, name);
    renameSync(tmpBin, finalPath);

    const seen = new Set<string>();
    const dependencies: { path: string; sha256: string }[] = [];
    const addDep = (rawPath: string): void => {
      const abs = isAbsolute(rawPath) ? rawPath : resolve(rootDir, rawPath);
      const rel = toRelPosix(rootDir, abs);
      if (!isValidRelPath(rel) || seen.has(rel)) return;
      const hash = sha256File(abs);
      if (!hash) return;
      seen.add(rel);
      dependencies.push({ path: rel, sha256: hash });
    };
    addDep(srcPath);
    if (isFile(depsTxt)) {
      for (const line of readFileSync(depsTxt, 'utf8').split(/\r?\n/)) {
        const trimmed = line.trim();
        if (trimmed) addDep(trimmed);
      }
    }

    const prov = {
      version: 2,
      tool: name,
      target: 'c',
      hostTarget,
      optPreset: 'Os',
      cc: ccInfo.cc,
      ccVersion: ccInfo.ccVersion,
      ccOpt: ccOpt,
      sectionGc: flags.sectionGc,
      lto: flags.lto,
      compilerArtifactSha256: seed.cArtifactSha256,
      compilerCBundleSha256: seed.cBundleSha256,
      compilerSourceSha256: seed.sourceSha256,
      artifactSha256: artSha,
      dependencies,
    };
    const provText = JSON.stringify(prov, null, 2) + '\n';
    writeFileAtomic(join(distDir, `${name}.provenance.json`), provText);
    try {
      const sDir = join(sharedToolCacheConfigDir(rootDir, name, seed, ccInfo, ccOpt, flags), artSha);
      copyFileAtomicWithSidecar(finalPath, join(sDir, name), 0o755);
      writeFileAtomic(join(sDir, `${name}.provenance.json`), provText);
    } catch {
      // Non-fatal shared cache publish error.
    }
    flushStatHashIndex(rootDir);
    return { name, target: 'c', path: finalPath, sha256: artSha, rebuilt: true };
  } finally {
    releaseLock();
    rmSync(tmpBin, { force: true });
    rmSync(workDir, { recursive: true, force: true });
  }
}

function listToolNames(rootDir: string): string[] {
  return readdirSync(join(rootDir, 'tools/src'))
    .filter((f) => f.endsWith('.lts'))
    .map((f) => f.slice(0, -4))
    .sort();
}

function printVersion(label: string, component: string, rootDir: string, asJson: boolean): void {
  let version = 'unassigned';
  let compilerVersion = 'unassigned';
  let runtimeVersion = 'unassigned';
  try {
    const vJson = JSON.parse(readFileSync(join(rootDir, 'config/versions.json'), 'utf8')) as Record<string, unknown>;
    if (typeof vJson[component] === 'string') version = vJson[component];
    if (typeof vJson['compiler'] === 'string') compilerVersion = vJson['compiler'];
    if (typeof vJson['runtime'] === 'string') runtimeVersion = vJson['runtime'];
  } catch {
    // Ignore missing versions.json
  }
  const sha = sha256File(join(rootDir, 'bootstrap/igniter.ts')) ?? '';
  if (asJson) {
    process.stdout.write(JSON.stringify({
      command: label,
      component,
      version,
      kind: 'bootstrap-igniter-ts',
      target: 'c',
      compilerVersion,
      runtimeVersion,
      artifact: 'bootstrap/igniter.ts',
      artifactSha256: sha,
    }, null, 2) + '\n');
  } else {
    process.stdout.write(`${label} ${version}\nkind: bootstrap-igniter-ts (target: c)\ncompiler: ${compilerVersion}\nruntime: ${runtimeVersion}\n`);
  }
}

async function main(): Promise<void> {
  const rawEntry = process.argv[1] ?? '';
  const rootDir = findRepoRoot(rawEntry);
  if (!rootDir) {
    process.stderr.write('ignite: could not locate LiteScript repository root\n');
    process.exit(1);
  }

  const rawArgs = process.argv.slice(2);
  const envFlags = readIgniteEnvFlags();
  const entryTool = toolForEntry(rawEntry);
  if (entryTool !== '') {
    const seed = readSeedInfo(rootDir);
    const ccInfo = resolveCc();
    const built = await igniteTool(rootDir, entryTool, ccInfo, seed, envFlags, false, false);
    flushStatHashIndex(rootDir);
    const res = spawnSync(built.path, rawArgs, {
      stdio: 'inherit',
      env: { ...process.env, LITE_NODE: process.execPath },
    });
    if (res.error) {
      process.stderr.write(`ignite: ${res.error.message}\n`);
      process.exit(1);
    }
    if (res.status === null && res.signal) {
      const sigNum = osConstants.signals[res.signal];
      process.stderr.write(`lite: ${entryTool} terminated by signal ${res.signal}\n`);
      process.exit(128 + (typeof sigNum === 'number' ? sigNum : 0));
    }
    process.exit(res.status ?? 1);
  }

  const baseEntry = basename(rawEntry);
  const label = baseEntry === 'lite-wipe' ? 'lite-wipe' : 'lite-ignite';
  if (rawArgs[0] === '--version') {
    if (rawArgs.length === 1) {
      printVersion(label, 'cli', rootDir, false);
      process.exit(0);
    }
    if (rawArgs.length === 2 && rawArgs[1] === '--json') {
      printVersion(label, 'cli', rootDir, true);
      process.exit(0);
    }
    process.stderr.write(`Usage: ${label} --version [--json]\n`);
    process.exit(2);
  }

  let force = false;
  let clean = false;
  let sectionGc = envFlags.sectionGc;
  let lto: LtoMode = envFlags.lto;
  let wipe = baseEntry === 'lite-wipe';
  let jsonOutput = false;
  let skipExternal = false;
  let checkMode = false;
  let verifyAfter = false;
  let profile: 'all' | 'core' = 'all';
  const envJobsRaw = process.env['LITE_IGNITE_JOBS']?.trim() ?? '';
  const hostRamGiB = resolveHostRamGiB();
  const hostVcpu = resolveHostVcpu();
  const defaultJobs = hostRamGiB > 0 && hostRamGiB < 22 ? 1 : Math.max(1, Math.min(hostVcpu, 8));
  let jobs = /^[1-9]\d*$/.test(envJobsRaw)
    ? Number.parseInt(envJobsRaw, 10)
    : defaultJobs;
  let installDeps = true;
  let ensureName = '';
  let runName = '';
  let runArgs: string[] = [];
  const selected: string[] = [];

  for (let i = 0; i < rawArgs.length; i += 1) {
    const arg = rawArgs[i]!;
    if (arg === '-h' || arg === '--help') {
      process.stdout.write(
        'Usage: ./bin/lite-ignite [--target c|auto] [--c] [--lto=off|thin|full] [--no-section-gc] [--force] [--clean] [--wipe [--no-install] [--no-check] [--verify]] [--jobs N] [--skip-external] [--json] [TOOL...]\n',
      );
      process.exit(0);
    } else if (arg === '--no-section-gc') {
      sectionGc = false;
    } else if (arg === '--lto' || arg.startsWith('--lto=')) {
      const rawVal = arg === '--lto' ? rawArgs[++i] : arg.slice(6);
      const val = (rawVal ?? '').trim().toLowerCase();
      if (val !== 'off' && val !== 'thin' && val !== 'full') {
        process.stderr.write(`ignite: invalid --lto value "${val}" (expected off, thin, or full)\n`);
        process.exit(2);
      }
      lto = val;
    } else if (arg === '--force') {
      force = true;
    } else if (arg === '--clean') {
      clean = true;
    } else if (arg === '--wipe') {
      wipe = true;
    } else if (arg === '--no-install') {
      installDeps = false;
    } else if (arg === '--verify') {
      verifyAfter = true;
    } else if (arg === '--json') {
      jsonOutput = true;
    } else if (arg === '--skip-external') {
      skipExternal = true;
    } else if (arg === '--check') {
      checkMode = true;
    } else if (arg === '--no-check') {
      checkMode = false;
    } else if (arg === '--c') {
      // C11 is the only native target.
    } else if (arg === '--ts') {
      process.stderr.write('ignite: --target ts has been retired in Lite v2; use --target c or compiler.wasm\n');
      process.exit(2);
    } else if (arg === '--target' || arg.startsWith('--target=')) {
      const val = arg === '--target' ? rawArgs[++i] : arg.slice(9);
      if (!val) {
        process.stderr.write('ignite: missing target after --target\n');
        process.exit(2);
      }
      if (val === 'ts') {
        process.stderr.write('ignite: --target ts has been retired in Lite v2; use --target c or compiler.wasm\n');
        process.exit(2);
      }
      if (val !== 'c' && val !== 'auto') {
        process.stderr.write(`ignite: unknown target "${val}" (expected c or auto)\n`);
        process.exit(2);
      }
    } else if (arg === '--jobs' || arg === '-j' || arg.startsWith('--jobs=')) {
      const val = arg.startsWith('--jobs=') ? arg.slice(7) : rawArgs[++i];
      if (!val || !/^[1-9]\d*$/.test(val)) {
        process.stderr.write('ignite: invalid --jobs value (expected positive integer)\n');
        process.exit(2);
      }
      jobs = Number.parseInt(val, 10);
    } else if (arg === '--profile' || arg.startsWith('--profile=')) {
      const val = arg.startsWith('--profile=') ? arg.slice(10) : rawArgs[++i];
      if (val !== 'core' && val !== 'all') {
        process.stderr.write(`ignite: invalid --profile value "${val ?? ''}" (expected core or all)\n`);
        process.exit(2);
      }
      profile = val;
    } else if (arg === '--ensure') {
      const val = rawArgs[++i];
      if (!val) {
        process.stderr.write('ignite: missing tool name for --ensure\n');
        process.exit(2);
      }
      ensureName = val;
    } else if (arg === '--run') {
      const val = rawArgs[++i];
      if (!val) {
        process.stderr.write('ignite: missing tool name for --run\n');
        process.exit(2);
      }
      runName = val;
      runArgs = rawArgs.slice(rawArgs[i + 1] === '--' ? i + 2 : i + 1);
      break;
    } else if (arg.startsWith('-')) {
      process.stderr.write(`ignite: unknown option ${arg}\n`);
      process.exit(2);
    } else {
      selected.push(arg);
    }
  }

  const seed = readSeedInfo(rootDir);
  const ccInfo = resolveCc();
  const buildFlags: IgniteBuildFlags = { sectionGc, lto };

  if (runName) {
    const built = await igniteTool(rootDir, runName, ccInfo, seed, buildFlags, force, false);
    const res = spawnSync(built.path, runArgs, {
      stdio: 'inherit',
      env: { ...process.env, LITE_NODE: process.execPath },
    });
    process.exit(res.status ?? 1);
  }

  if (ensureName) {
    const built = await igniteTool(rootDir, ensureName, ccInfo, seed, buildFlags, force, false);
    process.stdout.write(built.path + '\n');
    process.exit(0);
  }

  if (wipe) {
    const cleanRes = spawnSync('git', ['clean', '-ffdx'], { cwd: rootDir, encoding: 'utf8' });
    if (cleanRes.status !== 0) {
      process.stderr.write(`ignite: git clean failed: ${(cleanRes.stderr || cleanRes.stdout).trim()}\n`);
      process.exit(1);
    }
    if (installDeps) {
      for (const pkgDir of ['igniter', 'editors/vscode']) {
        const npmRes = spawnSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], {
          cwd: join(rootDir, pkgDir),
          encoding: 'utf8',
        });
        if (npmRes.status !== 0) {
          process.stderr.write(`ignite: npm ci (${pkgDir}) failed: ${(npmRes.stderr || npmRes.stdout).trim()}\n`);
          process.exit(1);
        }
      }
    }
    force = true;
  } else if (clean) {
    rmSync(join(rootDir, 'dist/tools'), { recursive: true, force: true });
    rmSync(join(rootDir, 'dist/bootstrap'), { recursive: true, force: true });
  }

  const boot = await ensureBootstrapCompiler(rootDir, ccInfo, seed, buildFlags, force);

  const allTools = listToolNames(rootDir);
  const allSet = new Set(allTools);
  const targets = selected.length > 0
    ? selected
    : (profile === 'core' ? CORE_TOOLS.filter((t) => allSet.has(t)) : allTools);
  const allowSkipExternal = skipExternal || selected.length === 0;

  const distToolsDir = join(rootDir, 'dist/tools');
  if (force && profile === 'core' && selected.length === 0) {
    rmSync(distToolsDir, { recursive: true, force: true });
  }
  mkdirSync(distToolsDir, { recursive: true });

  const results: ToolResult[] = new Array(targets.length);
  const workerCount = Math.max(1, Math.min(jobs, targets.length));
  let nextIdx = 0;
  let firstError: unknown = null;
  const workers: Promise<void>[] = [];
  for (let w = 0; w < workerCount; w += 1) {
    workers.push((async () => {
      while (firstError === null) {
        const idx = nextIdx;
        nextIdx += 1;
        if (idx >= targets.length) break;
        try {
          results[idx] = await igniteToolAsync(
            rootDir, targets[idx]!, ccInfo, seed, buildFlags, force, allowSkipExternal, boot,
          );
        } catch (err) {
          if (firstError === null) firstError = err;
          break;
        }
      }
    })());
  }
  await Promise.all(workers);
  if (firstError !== null) throw firstError;

  if (verifyAfter) {
    const chk = spawnSync(join(rootDir, 'bin/lite'), ['doctor'], { cwd: rootDir, stdio: jsonOutput ? 'pipe' : 'inherit' });
    if (chk.status !== 0) process.exit(chk.status ?? 1);
    const tst = spawnSync(join(rootDir, 'bin/lite'), ['test', '--smoke'], { cwd: rootDir, stdio: jsonOutput ? 'pipe' : 'inherit' });
    if (tst.status !== 0) process.exit(tst.status ?? 1);
  }

  flushStatHashIndex(rootDir);
  if (jsonOutput) {
    const emitted = results
      .filter((r) => r.target !== 'skipped' || skipExternal)
      .map((r) => ({ name: r.name, target: r.target, path: r.path, sha256: r.sha256, rebuilt: r.rebuilt }));
    process.stdout.write(JSON.stringify({ target: 'c', tools: emitted, checked: checkMode }, null, 2) + '\n');
  } else {
    const builtCount = results.filter((r) => r.target === 'c').length;
    const rebuiltCount = results.filter((r) => r.rebuilt).length;
    process.stdout.write(`Ignited ${builtCount} tool(s) into dist/tools (${rebuiltCount} rebuilt, target c).\n`);
  }
}

main().catch((err) => {
  process.stderr.write((err instanceof Error ? err.message : String(err)) + '\n');
  process.exit(1);
});
