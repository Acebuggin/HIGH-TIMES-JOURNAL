#!/usr/bin/env node
/**
 * Local deployment preflight for the queue-07 VDS runbook.
 *
 * This script is read-only and never contacts a server. It checks that the
 * deployment artifacts exist, that the deploy workflow is wired to the migration
 * and smoke scripts, that migrations are unique/ordered, and optionally that a
 * production env file has the required names and minimum secret lengths. It never
 * prints env values.
 *
 * Usage:
 *   node scripts/vds-preflight.mjs
 *   node scripts/vds-preflight.mjs --ref origin/main --require-clean --require-pushed
 *   node scripts/vds-preflight.mjs --env-file .env --production
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const results = [];

function record(level, name, detail) {
  results.push({ level, name, detail });
}

function pass(name, detail = '') {
  record('pass', name, detail);
}

function warn(name, detail = '') {
  record('warn', name, detail);
}

function fail(name, detail = '') {
  record('fail', name, detail);
}

function usage() {
  console.log(`Usage: node scripts/vds-preflight.mjs [options]

Options:
  --ref <ref>          Git ref to deploy (default: HEAD)
  --env-file <path>    Validate a production env file by key name and length
  --production         Require provider/backup keys in --env-file
  --require-clean      Fail if the working tree is dirty
  --require-pushed     Fail unless the ref is an ancestor of origin/main
  --json               Print machine-readable results
  -h, --help           Show this help
`);
}

function run(command, args) {
  return execFileSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function tryRun(command, args) {
  try {
    return run(command, args);
  } catch {
    return null;
  }
}

function read(relativePath) {
  return readFileSync(path.join(root, relativePath), 'utf8');
}

const options = {
  ref: 'HEAD',
  envFile: null,
  production: false,
  requireClean: false,
  requirePushed: false,
  json: false,
};

const argv = process.argv.slice(2);
for (let index = 0; index < argv.length; index += 1) {
  const argument = argv[index];
  switch (argument) {
    case '--ref':
      options.ref = argv[++index] ?? '';
      if (!options.ref) {
        console.error('--ref requires a value');
        process.exit(2);
      }
      break;
    case '--env-file':
      options.envFile = argv[++index] ?? '';
      if (!options.envFile) {
        console.error('--env-file requires a value');
        process.exit(2);
      }
      break;
    case '--production':
      options.production = true;
      break;
    case '--require-clean':
      options.requireClean = true;
      break;
    case '--require-pushed':
      options.requirePushed = true;
      break;
    case '--json':
      options.json = true;
      break;
    case '-h':
    case '--help':
      usage();
      process.exit(0);
      break;
    default:
      console.error(`Unknown option: ${argument}`);
      usage();
      process.exit(2);
  }
}

// --- Runtime and repository shape -----------------------------------------

const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor >= 20) {
  pass('Node runtime', `v${process.versions.node}`);
} else {
  fail('Node runtime', `v${process.versions.node}; Node 20.9+ is required`);
}

if (existsSync(path.join(root, 'package.json')) && existsSync(path.join(root, 'apps/web'))) {
  pass('Repository root', root);
} else {
  fail('Repository root', 'run this from the repository root');
}

if (existsSync(path.join(root, 'package-lock.json'))) {
  pass('Lockfile', 'package-lock.json present');
} else {
  fail('Lockfile', 'package-lock.json is missing');
}

// --- Required deployment artifacts ----------------------------------------

const artifacts = [
  ['infrastructure/docker/docker-compose.yml', 'Docker Compose'],
  ['infrastructure/docker/Dockerfile', 'Dockerfile'],
  ['infrastructure/proxy/nginx.conf', 'nginx config'],
  ['infrastructure/deployment/htt-web.service', 'systemd unit'],
  ['.github/workflows/deploy.yml', 'deploy workflow'],
  ['infrastructure/backups/backup.sh', 'encrypted backup script'],
  ['infrastructure/backups/restore-drill.sh', 'restore drill script'],
  ['scripts/smoke-check.mjs', 'read-only smoke check'],
  ['docs/VDS_RUNBOOK.md', 'VDS runbook'],
];

for (const [relativePath, label] of artifacts) {
  if (existsSync(path.join(root, relativePath))) {
    pass(label, relativePath);
  } else {
    fail(label, `${relativePath} is missing`);
  }
}

// --- Deployment wiring ----------------------------------------------------

if (existsSync(path.join(root, 'infrastructure/docker/Dockerfile'))) {
  const dockerfile = read('infrastructure/docker/Dockerfile');
  if (/AS\s+migrate/i.test(dockerfile) && /scripts\/migrate\.ts/.test(dockerfile)) {
    pass('Migration image target', 'Dockerfile has a migrate stage');
  } else {
    fail('Migration image target', 'Dockerfile has no migrate stage for scripts/migrate.ts');
  }
  if (/smoke-check\.mjs/.test(dockerfile)) {
    pass('Smoke script image copy', 'smoke-check.mjs is copied into the runtime image');
  } else {
    fail('Smoke script image copy', 'smoke-check.mjs is not copied into the runtime image');
  }
}

if (existsSync(path.join(root, 'infrastructure/docker/docker-compose.yml'))) {
  const compose = read('infrastructure/docker/docker-compose.yml');
  if (/^ {2}migrate:/m.test(compose)) {
    pass('Compose migration service', 'migrate service is defined');
  } else {
    fail('Compose migration service', 'no migrate service in docker-compose.yml');
  }
}

if (existsSync(path.join(root, '.github/workflows/deploy.yml'))) {
  const workflow = read('.github/workflows/deploy.yml');
  const checks = [
    ['run --rm migrate', 'runs the migration container'],
    ['--profile tools', 'enables the tools profile'],
    ['smoke-check.mjs', 'runs the smoke check'],
    ['infrastructure/backups/backup.sh', 'takes an encrypted backup'],
  ];
  for (const [needle, label] of checks) {
    if (workflow.includes(needle)) {
      pass(`Deploy workflow: ${label}`, needle);
    } else {
      fail(`Deploy workflow: ${label}`, `deploy.yml does not contain ${needle}`);
    }
  }
}

// --- Migrations -----------------------------------------------------------

if (existsSync(path.join(root, 'packages/db/src/migrations.ts'))) {
  const source = read('packages/db/src/migrations.ts');
  const ids = [...source.matchAll(/id:\s*'([^']+)'/g)].map((match) => match[1]);
  if (ids.length === 0) {
    fail('Migrations', 'no migration IDs found');
  } else if (new Set(ids).size !== ids.length) {
    fail('Migrations', 'migration IDs are not unique');
  } else if (ids.some((id) => !/^\d{4}_[a-z0-9_]+$/.test(id))) {
    fail('Migrations', `unexpected migration ID format: ${ids.join(', ')}`);
  } else if ([...ids].sort().join(',') !== ids.join(',')) {
    fail('Migrations', 'migration IDs are not in ascending order');
  } else {
    pass('Migrations', `${ids.length} ordered migrations: ${ids.join(', ')}`);
  }
}

// --- Git state ------------------------------------------------------------

const gitInside = tryRun('git', ['rev-parse', '--is-inside-work-tree']);
if (gitInside !== 'true') {
  fail('Git repository', 'not a Git working tree');
} else {
  const commit = tryRun('git', ['rev-parse', '--verify', `${options.ref}^{commit}`]);
  if (!commit) {
    fail('Deploy ref', `${options.ref} does not resolve to a commit`);
  } else {
    pass('Deploy ref', `${options.ref} → ${commit.slice(0, 12)}`);

    const trackedEnv = tryRun('git', ['ls-files', '--error-unmatch', '.env']);
    if (trackedEnv !== null) {
      fail('Tracked secrets', '.env is tracked by Git');
    } else {
      pass('Tracked secrets', '.env is not tracked');
    }

    const dirty = tryRun('git', ['status', '--porcelain']);
    if (dirty) {
      if (options.requireClean) {
        fail('Working tree', 'dirty; commit or stash before deploying');
      } else {
        warn('Working tree', 'dirty (ignored unless --require-clean is used)');
      }
    } else {
      pass('Working tree', 'clean');
    }

    if (options.requirePushed) {
      const remote = tryRun('git', ['rev-parse', '--verify', 'origin/main']);
      if (!remote) {
        fail('Pushed ref', 'origin/main is unavailable; fetch it first');
      } else if (tryRun('git', ['merge-base', '--is-ancestor', commit, remote]) === null) {
        fail('Pushed ref', `${commit.slice(0, 12)} is not on origin/main`);
      } else {
        pass('Pushed ref', `${commit.slice(0, 12)} is on origin/main`);
      }
    }
  }
}

// --- Script executable bits ----------------------------------------------

for (const relativePath of [
  'infrastructure/backups/backup.sh',
  'infrastructure/backups/restore-drill.sh',
]) {
  if (!existsSync(path.join(root, relativePath))) continue;
  const indexed = tryRun('git', ['ls-files', '-s', '--', relativePath]);
  if (indexed && !indexed.startsWith('100755')) {
    warn('Executable bit', `${relativePath} is not 100755 in the Git index`);
  } else if (indexed) {
    pass('Executable bit', relativePath);
  }
}

// --- Environment template and optional env file ---------------------------

if (existsSync(path.join(root, '.env.example'))) {
  const template = read('.env.example');
  const requiredTemplateKeys = [
    'POSTGRES_PASSWORD',
    'POSTGRES_APP_PASSWORD',
    'POSTGRES_SYSTEM_PASSWORD',
    'DATABASE_SYSTEM_URL',
    'AUTH_SECRET',
    'FILE_SIGNING_SECRET',
    'APP_ORIGIN',
    'APP_VERSION',
  ];
  for (const key of requiredTemplateKeys) {
    if (new RegExp(`^#?\\s*${key}=`, 'm').test(template)) {
      pass('Env template', key);
    } else {
      fail('Env template', `${key} is missing from .env.example`);
    }
  }
}

function parseEnvFile(contents) {
  const values = new Map();
  for (const line of contents.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values.set(match[1], value);
  }
  return values;
}

function validatePostgresRoleSeparation(values, { requireRolePasswords = false } = {}) {
  const pgOwnerPass = values.get('POSTGRES_PASSWORD') ?? '';
  const pgAppPass = values.get('POSTGRES_APP_PASSWORD') ?? '';
  const pgSystemPass = values.get('POSTGRES_SYSTEM_PASSWORD') ?? '';
  const databaseUrl = values.get('DATABASE_URL') ?? '';
  const databaseAdminUrl = values.get('DATABASE_ADMIN_URL') ?? '';

  const postgresConfigured = Boolean(
    pgOwnerPass || pgAppPass || pgSystemPass || /^postgres(ql)?:\/\//i.test(databaseUrl)
  );
  if (!postgresConfigured) return;

  if (requireRolePasswords) {
    for (const key of ['POSTGRES_APP_PASSWORD', 'POSTGRES_SYSTEM_PASSWORD']) {
      if (!values.get(key)) fail('Env file', `${key} is missing or empty`);
      else pass('Env file', `${key} is set`);
    }
  }

  if (pgOwnerPass && pgAppPass) {
    if (pgAppPass === pgOwnerPass) {
      fail('Env role separation', 'POSTGRES_APP_PASSWORD must differ from POSTGRES_PASSWORD (schema owner)');
    } else {
      pass('Env role separation', 'POSTGRES_APP_PASSWORD differs from POSTGRES_PASSWORD');
    }
  }

  if (pgOwnerPass && pgSystemPass) {
    if (pgSystemPass === pgOwnerPass) {
      fail('Env role separation', 'POSTGRES_SYSTEM_PASSWORD must differ from POSTGRES_PASSWORD (schema owner)');
    } else {
      pass('Env role separation', 'POSTGRES_SYSTEM_PASSWORD differs from POSTGRES_PASSWORD');
    }
  }

  if (pgAppPass && pgSystemPass && pgAppPass === pgSystemPass) {
    fail('Env role separation', 'POSTGRES_APP_PASSWORD and POSTGRES_SYSTEM_PASSWORD must differ');
  }

  if (databaseAdminUrl) {
    if ((pgOwnerPass && databaseAdminUrl.includes(pgOwnerPass)) || /^postgres(ql)?:\/\/htt:/i.test(databaseAdminUrl)) {
      fail(
        'Env runtime privilege',
        'DATABASE_ADMIN_URL must not expose schema-owner (POSTGRES_PASSWORD) credentials to the runtime app'
      );
    } else {
      warn('Env runtime privilege', 'DATABASE_ADMIN_URL is set; prefer DATABASE_SYSTEM_URL for runtime');
    }
  }
}

if (!options.envFile && existsSync(path.join(root, '.env'))) {
  const localEnvValues = parseEnvFile(read('.env'));
  validatePostgresRoleSeparation(localEnvValues, { requireRolePasswords: false });
}

if (options.envFile) {
  const envPath = path.resolve(root, options.envFile);
  if (!existsSync(envPath)) {
    fail('Env file', `${options.envFile} does not exist`);
  } else {
    const values = parseEnvFile(readFileSync(envPath, 'utf8'));
    const required = [
      'POSTGRES_PASSWORD',
      'AUTH_SECRET',
      'FILE_SIGNING_SECRET',
      'APP_ORIGIN',
      'APP_VERSION',
    ];
    if (options.production) {
      required.push(
        'STRIPE_SECRET_KEY',
        'STRIPE_WEBHOOK_SECRET',
        'STRIPE_PRICE_MONTHLY',
        'STRIPE_PRICE_ANNUAL',
        'RESEND_API_KEY',
        'EMAIL_FROM',
        'CRON_SECRET'
      );
    }

    for (const key of required) {
      if (!values.get(key)) fail('Env file', `${key} is missing or empty`);
      else pass('Env file', `${key} is set`);
    }

    const minimumLengths = {
      POSTGRES_PASSWORD: 16,
      POSTGRES_APP_PASSWORD: 16,
      POSTGRES_SYSTEM_PASSWORD: 16,
      AUTH_SECRET: 32,
      FILE_SIGNING_SECRET: 32,
      CRON_SECRET: 24,
    };
    for (const [key, minimum] of Object.entries(minimumLengths)) {
      const value = values.get(key);
      if (!value) continue;
      if (value.length < minimum) {
        fail('Env secret length', `${key} is shorter than ${minimum} characters`);
      } else {
        pass('Env secret length', `${key} meets ${minimum} characters`);
      }
    }

    validatePostgresRoleSeparation(values, { requireRolePasswords: options.production });

    const authSecret = values.get('AUTH_SECRET');
    const fileSecret = values.get('FILE_SIGNING_SECRET');
    if (authSecret && fileSecret && authSecret === fileSecret) {
      fail('Env secret separation', 'AUTH_SECRET and FILE_SIGNING_SECRET must differ');
    } else if (authSecret && fileSecret) {
      pass('Env secret separation', 'signing secrets are distinct');
    }

    const origin = values.get('APP_ORIGIN');
    if (options.production && origin && !origin.startsWith('https://')) {
      fail('Public origin', 'APP_ORIGIN must use HTTPS in production');
    } else if (origin) {
      pass('Public origin', origin);
    }
  }
}

// --- Summary --------------------------------------------------------------

const failed = results.filter((result) => result.level === 'fail').length;
const warned = results.filter((result) => result.level === 'warn').length;
const passed = results.filter((result) => result.level === 'pass').length;

if (options.json) {
  console.log(JSON.stringify({ passed, warned, failed, results }, null, 2));
} else {
  console.log(`VDS preflight — ${root}`);
  for (const result of results) {
    const label = result.level.toUpperCase().padEnd(4);
    console.log(`${label}  ${result.name}${result.detail ? ` — ${result.detail}` : ''}`);
  }
  console.log(`Summary: ${passed} passed, ${warned} warned, ${failed} failed`);
}

process.exitCode = failed > 0 ? 1 : 0;
