#!/usr/bin/env node
/**
 * Mandatory Release SemVer Bump Gate for liteland/lite (`release-v*` tags).
 *
 * Compares the previous `release-v*` tag against `HEAD` across every root path
 * and submodule gitlink mapped to a versioned component in `config/versions.json`
 * (plus `igniter/package.json` and `editors/vscode/package.json`).
 *
 * Hard-fails if ANY subcomponent has code changes since the previous `release-v*`
 * tag without a valid SemVer bump (or if any component version regressed/is invalid).
 */

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

function git(args, allowFail = false) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (err) {
    if (allowFail) return '';
    throw err;
  }
}

const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

function parseSemver(v) {
  if (typeof v !== 'string') return null;
  const m = SEMVER_RE.exec(v);
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    pre: m[4] ? m[4].split('.') : [],
  };
}

function compareSemver(aStr, bStr) {
  const a = parseSemver(aStr);
  const b = parseSemver(bStr);
  if (!a || !b) return NaN;
  for (const k of ['major', 'minor', 'patch']) {
    if (a[k] !== b[k]) return a[k] - b[k];
  }
  if (a.pre.length === 0 && b.pre.length === 0) return 0;
  if (a.pre.length === 0) return 1;
  if (b.pre.length === 0) return -1;
  const len = Math.max(a.pre.length, b.pre.length);
  for (let i = 0; i < len; i++) {
    if (i >= a.pre.length) return -1;
    if (i >= b.pre.length) return 1;
    const x = a.pre[i];
    const y = b.pre[i];
    if (x === y) continue;
    const xn = /^\d+$/.test(x);
    const yn = /^\d+$/.test(y);
    if (xn && yn) return Number(x) - Number(y);
    if (xn) return -1;
    if (yn) return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

function readJsonAtRef(ref, relPath) {
  if (!ref) return JSON.parse(readFileSync(relPath, 'utf8'));
  const raw = git(['show', `${ref}:${relPath}`], true);
  return raw ? JSON.parse(raw) : null;
}

function readSubmoduleSha(ref, mountPath) {
  const out = git(['ls-tree', ref, mountPath], true);
  if (!out) return '';
  const parts = out.split(/\s+/);
  return parts[1] === 'commit' ? parts[2] : '';
}

function readNestedSubmoduleSha(parentDir, commitSha, mountPath) {
  if (!commitSha) return '';
  const out = git(['-C', parentDir, 'ls-tree', commitSha, mountPath], true);
  if (!out) return '';
  const parts = out.split(/\s+/);
  return parts[1] === 'commit' ? parts[2] : '';
}

function subrepoFilesChanged(subDir, oldSha, newSha, pathPrefixes) {
  if (!oldSha || !newSha || oldSha === newSha) return false;
  const diff = git(['-C', subDir, 'diff', '--name-only', oldSha, newSha], true);
  if (!diff) return false;
  const files = diff.split('\n').filter(Boolean);
  return files.some((f) => pathPrefixes.some((p) => (p.endsWith('/') ? f.startsWith(p) : f === p)));
}

function main() {
  const currentRef = process.env.GITHUB_REF_NAME || '';
  if (currentRef && !currentRef.startsWith('release-v') && process.env.GITHUB_EVENT_NAME === 'push') {
    console.error(`ERROR: release.yml triggered on non-release tag "${currentRef}" (expected release-v*)`);
    process.exit(1);
  }

  const headVersions = readJsonAtRef('', 'config/versions.json');
  const headIgniter = readJsonAtRef('', 'igniter/package.json');
  const headVscode = readJsonAtRef('', 'editors/vscode/package.json');

  // Validate all current non-null versions are valid SemVer
  for (const [comp, ver] of Object.entries(headVersions)) {
    if (ver !== null && !parseSemver(ver)) {
      console.error(`ERROR: config/versions.json component "${comp}" has invalid SemVer: ${JSON.stringify(ver)}`);
      process.exit(1);
    }
  }
  if (!parseSemver(headIgniter?.version)) {
    console.error(`ERROR: igniter/package.json has invalid SemVer: ${JSON.stringify(headIgniter?.version)}`);
    process.exit(1);
  }
  if (!parseSemver(headVscode?.version) || headVscode.version.includes('-')) {
    console.error(`ERROR: editors/vscode/package.json must be plain MAJOR.MINOR.PATCH: ${JSON.stringify(headVscode?.version)}`);
    process.exit(1);
  }
  if (headVersions.vscode !== headVscode.version) {
    console.error(`ERROR: config/versions.json vscode (${headVersions.vscode}) != editors/vscode/package.json (${headVscode.version})`);
    process.exit(1);
  }
  if (currentRef.startsWith('release-v')) {
    const tagVer = currentRef.slice('release-v'.length);
    if (!parseSemver(tagVer)) {
      console.error(`ERROR: tag "${currentRef}" does not contain a valid SemVer`);
      process.exit(1);
    }
    if (headVersions.release !== tagVer) {
      console.error(`ERROR: tag ${currentRef} != config/versions.json release (${headVersions.release})`);
      process.exit(1);
    }
  }

  // Locate previous release-v* tag (excluding HEAD's exact tag)
  const allReleaseTags = git(['tag', '--list', 'release-v*', '--sort=-creatordate'], true)
    .split('\n')
    .filter((t) => t && t !== currentRef);

  if (allReleaseTags.length === 0) {
    console.log('First release-v* tag on this branch — baseline SemVer validation passed.');
    return;
  }

  const prevTag = allReleaseTags[0];
  console.log(`Checking mandatory subcomponent SemVer bumps: ${prevTag} -> HEAD`);

  const prevVersions = readJsonAtRef(prevTag, 'config/versions.json') || {};
  const prevIgniter = readJsonAtRef(prevTag, 'igniter/package.json') || {};
  const prevVscode = readJsonAtRef(prevTag, 'editors/vscode/package.json') || {};

  // Submodule gitlink SHAs at prevTag vs HEAD
  const subMounts = ['lib', 'tools', 'igniter', 'bootstrap/seeds', 'language', 'docs', 'editors', 'benchmark'];
  const prevSub = Object.fromEntries(subMounts.map((m) => [m, readSubmoduleSha(prevTag, m)]));
  const headSub = Object.fromEntries(subMounts.map((m) => [m, readSubmoduleSha('HEAD', m)]));

  const prevCompilerSha = readNestedSubmoduleSha('lib', prevSub['lib'], 'lite');
  const headCompilerSha = readNestedSubmoduleSha('lib', headSub['lib'], 'lite');

  const rootChanged = new Set(git(['diff', '--name-only', prevTag, 'HEAD'], true).split('\n').filter(Boolean));
  const rootHas = (prefixes) => [...rootChanged].some((f) => prefixes.some((p) => (p.endsWith('/') ? f.startsWith(p) : f === p)));

  const checks = [
    {
      name: 'compiler',
      changed: prevCompilerSha !== headCompilerSha || prevSub['bootstrap/seeds'] !== headSub['bootstrap/seeds'],
      prev: prevVersions.compiler,
      curr: headVersions.compiler,
      source: 'config/versions.json#compiler',
    },
    {
      name: 'igniter',
      changed: prevSub['igniter'] !== headSub['igniter'] || rootHas(['bootstrap/igniter.ts', 'bootstrap/seed.ts']),
      prev: prevIgniter.version,
      curr: headIgniter.version,
      source: 'igniter/package.json#version',
    },
    {
      name: 'runtime',
      changed: subrepoFilesChanged('lib', prevSub['lib'], headSub['lib'], ['core/', 'math/', 'data/', 'ds/', 'gfx/', 'media/', 'ui/', 'external/']),
      prev: prevVersions.runtime,
      curr: headVersions.runtime,
      source: 'config/versions.json#runtime',
    },
    {
      name: 'builtins',
      changed: subrepoFilesChanged('lib', prevSub['lib'], headSub['lib'], ['type/', '$preload.lt', '$context.lt', 'lite.lt']),
      prev: prevVersions.builtins,
      curr: headVersions.builtins,
      source: 'config/versions.json#builtins',
    },
    {
      name: 'cli',
      changed: subrepoFilesChanged('tools', prevSub['tools'], headSub['tools'], ['src/cli.lts', 'src/build.lts', 'src/run.lts', 'src/compile.lts', 'src/bootstrap.lts', 'src/ignite.lts', 'src/internal/']),
      prev: prevVersions.cli,
      curr: headVersions.cli,
      source: 'config/versions.json#cli',
    },
    {
      name: 'formatter',
      changed: subrepoFilesChanged('tools', prevSub['tools'], headSub['tools'], ['src/fmt.lts']) || subrepoFilesChanged('lib/lite', prevCompilerSha, headCompilerSha, ['compiler/format.lt']),
      prev: prevVersions.formatter,
      curr: headVersions.formatter,
      source: 'config/versions.json#formatter',
    },
    {
      name: 'checker',
      changed: subrepoFilesChanged('tools', prevSub['tools'], headSub['tools'], ['src/checker.lts']),
      prev: prevVersions.checker,
      curr: headVersions.checker,
      source: 'config/versions.json#checker',
    },
    {
      name: 'tester',
      changed: subrepoFilesChanged('tools', prevSub['tools'], headSub['tools'], ['src/test-runner.lts']),
      prev: prevVersions.tester,
      curr: headVersions.tester,
      source: 'config/versions.json#tester',
    },
    {
      name: 'verifier',
      changed: subrepoFilesChanged('tools', prevSub['tools'], headSub['tools'], ['src/verify.lts']),
      prev: prevVersions.verifier,
      curr: headVersions.verifier,
      source: 'config/versions.json#verifier',
    },
    {
      name: 'doctor',
      changed: subrepoFilesChanged('tools', prevSub['tools'], headSub['tools'], ['src/check.lts']),
      prev: prevVersions.doctor,
      curr: headVersions.doctor,
      source: 'config/versions.json#doctor',
    },
    {
      name: 'benchmark',
      changed: prevSub['benchmark'] !== headSub['benchmark'] || subrepoFilesChanged('tools', prevSub['tools'], headSub['tools'], ['src/bench.lts', 'src/challenge-']),
      prev: prevVersions.benchmark,
      curr: headVersions.benchmark,
      source: 'config/versions.json#benchmark',
    },
    {
      name: 'docs',
      changed: prevSub['docs'] !== headSub['docs'] || subrepoFilesChanged('tools', prevSub['tools'], headSub['tools'], ['src/docs.lts', 'src/internal/docs.lt']),
      prev: prevVersions.docs,
      curr: headVersions.docs,
      source: 'config/versions.json#docs',
    },
    {
      name: 'vscode',
      changed: prevSub['editors'] !== headSub['editors'],
      prev: prevVscode.version,
      curr: headVscode.version,
      source: 'editors/vscode/package.json#version',
    },
    {
      name: 'release',
      changed: true,
      prev: prevVersions.release,
      curr: headVersions.release,
      source: 'config/versions.json#release',
    },
  ];

  const failures = [];
  for (const c of checks) {
    if (!c.changed) continue;
    if (!c.curr) {
      failures.push(`${c.name}: changed since ${prevTag} but ${c.source} is null/unassigned`);
      continue;
    }
    if (c.prev && !(compareSemver(c.curr, c.prev) > 0)) {
      failures.push(`${c.name}: changed since ${prevTag} but ${c.source} was NOT bumped (${c.prev} -> ${c.curr})`);
    } else {
      console.log(`  OK  ${c.name.padEnd(11)} ${c.prev ?? 'none'} -> ${c.curr}`);
    }
  }

  if (failures.length > 0) {
    console.error('\nRELEASE GATE FAILED — Missing mandatory subcomponent SemVer bumps:');
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log('Mandatory subcomponent SemVer bump gate PASSED.');
}

main();
