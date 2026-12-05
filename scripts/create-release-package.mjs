#!/usr/bin/env node
/**
 * Build and verify a clean, reproducible deployment tarball from git history.
 *
 * Usage:
 *   node scripts/create-release-package.mjs
 *   node scripts/create-release-package.mjs --ref HEAD --out dist/high-times-tradings-release.tar.gz
 *   node scripts/create-release-package.mjs --temp
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = process.cwd();
const DEFAULT_OUT = 'dist/high-times-tradings-release.tar.gz';

const REQUIRED_FILES = [
  'package.json',
  'infrastructure/docker/Dockerfile',
  'infrastructure/docker/docker-compose.yml',
  'infrastructure/staging/docker-compose.staging.yml',
  'infrastructure/staging/.env.staging.example',
  'infrastructure/staging/nginx.staging.conf',
  'infrastructure/proxy/nginx.conf',
  'infrastructure/backups/backup.sh',
  'infrastructure/backups/restore-drill.sh',
  'infrastructure/deployment/htt-web.service',
  'infrastructure/deployment/htt-backup.timer',
  'infrastructure/deployment/htt-trial-reminders.timer',
  'packages/db/src/migrations.ts',
  '.env.example',
  'docs/FINAL_OWNER_HANDOFF.md',
];

const FORBIDDEN_DIRS = [
  'node_modules/',
  '.next/',
  '.data/',
  '.reference/',
  '.cloud-attachments/',
  '.freebuff/',
];

const FORBIDDEN_EXACT_NAMES = new Set(['.env', '.env.staging']);
const FORBIDDEN_EXTENSIONS = ['.pem', '.key', '.mp4', '.mov'];

function usage() {
  console.log(`Usage: node scripts/create-release-package.mjs [options]

Options:
  --ref <ref>    Git ref to archive (default: HEAD)
  --out <path>   Output tarball path (default: ${DEFAULT_OUT})
  --temp         Write to a temporary directory and remove it after verification
  -h, --help     Show this help
`);
}

function parseArgs(argv) {
  const options = {
    ref: 'HEAD',
    out: DEFAULT_OUT,
    temp: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case '--ref':
        options.ref = argv[++index] ?? '';
        if (!options.ref) {
          throw new Error('--ref requires a value');
        }
        break;
      case '--out':
        options.out = argv[++index] ?? '';
        if (!options.out) {
          throw new Error('--out requires a value');
        }
        break;
      case '--temp':
        options.temp = true;
        break;
      case '-h':
      case '--help':
        usage();
        process.exit(0);
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
}

function isForbiddenEntry(entry) {
  const normalized = entry.replace(/^\.\//, '');
  const lower = normalized.toLowerCase();

  for (const dir of FORBIDDEN_DIRS) {
    if (normalized === dir || normalized.startsWith(dir) || normalized.includes(`/${dir}`)) {
      return `forbidden directory (${dir})`;
    }
  }

  const base = path.posix.basename(normalized.replace(/\/$/, ''));
  if (FORBIDDEN_EXACT_NAMES.has(base)) {
    return `forbidden file (${base})`;
  }

  for (const ext of FORBIDDEN_EXTENSIONS) {
    if (lower.endsWith(ext)) {
      return `forbidden extension (*${ext})`;
    }
  }

  return null;
}

function main() {
  const options = parseArgs(process.argv.slice(2));

  execFileSync('git', ['rev-parse', '--verify', options.ref], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let tempDir = null;
  let resolvedOutPath = path.resolve(root, options.out);
  if (options.temp) {
    tempDir = mkdtempSync(path.join(tmpdir(), 'htt-release-'));
    resolvedOutPath = path.join(tempDir, 'high-times-tradings-release.tar.gz');
  }

  try {
    mkdirSync(path.dirname(resolvedOutPath), { recursive: true });
    rmSync(resolvedOutPath, { force: true });

    execFileSync(
      'git',
      ['archive', '--format=tar.gz', '--output', resolvedOutPath, options.ref],
      { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] },
    );

    const tarOutput = execFileSync('tar', ['-tzf', resolvedOutPath], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });

    const entries = tarOutput
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/^\.\//, ''))
      .filter(Boolean);

    const files = entries.filter((entry) => !entry.endsWith('/'));
    const fileSet = new Set(files);

    const missingRequired = REQUIRED_FILES.filter((required) => !fileSet.has(required));
    const forbiddenMatches = [];
    for (const entry of entries) {
      const reason = isForbiddenEntry(entry);
      if (reason) {
        forbiddenMatches.push({ entry, reason });
      }
    }

    if (missingRequired.length > 0 || forbiddenMatches.length > 0) {
      console.error(
        JSON.stringify(
          {
            status: 'FAIL',
            ref: options.ref,
            outPath: options.temp
              ? resolvedOutPath
              : path.relative(root, resolvedOutPath).replace(/\\/g, '/'),
            missingRequired,
            forbiddenMatches,
          },
          null,
          2,
        ),
      );
      process.exit(1);
    }

    const bytes = statSync(resolvedOutPath).size;
    console.log(
      JSON.stringify(
        {
          status: 'PASS',
          ref: options.ref,
          outPath: options.temp
            ? resolvedOutPath
            : path.relative(root, resolvedOutPath).replace(/\\/g, '/'),
          fileCount: files.length,
          bytes,
        },
        null,
        2,
      ),
    );
  } finally {
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
    }
  }
}

try {
  main();
} catch (error) {
  console.error(
    JSON.stringify(
      {
        status: 'FAIL',
        error: error instanceof Error ? error.message : String(error),
      },
      null,
      2,
    ),
  );
  process.exit(1);
}
