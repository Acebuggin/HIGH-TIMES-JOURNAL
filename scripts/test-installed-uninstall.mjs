import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const root = process.cwd();
const installer = path.resolve(
  process.env.INSTALLER_PATH ?? path.join(root, 'installers', 'HIGH-TIMES-TRADINGS-JOURNAL-Setup-1.0.1-x64.exe')
);
const port = Number(process.env.UNINSTALL_TEST_PORT ?? 10009);
const testRoot = path.join(os.tmpdir(), `htt-uninstall-e2e-${Date.now()}`);
const installDir = path.join(testRoot, 'app');
const smokeDir = path.join(testRoot, 'profile');
const appExe = path.join(installDir, 'HIGH TIMES TRADINGS JOURNAL.exe');
const uninstaller = path.join(installDir, 'Uninstall HIGH TIMES TRADINGS JOURNAL.exe');
const powershell = path.join(
  process.env.SystemRoot ?? 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe'
);

const shortcutPaths = () => [
  path.join(process.env.USERPROFILE ?? '', 'Desktop', 'HIGH TIMES TRADINGS JOURNAL.lnk'),
  path.join(process.env.OneDrive ?? '', 'Desktop', 'HIGH TIMES TRADINGS JOURNAL.lnk'),
  path.join(process.env.APPDATA ?? '', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'HIGH TIMES TRADINGS JOURNAL.lnk'),
];
const helperFiles = () =>
  fs.readdirSync(os.tmpdir()).filter((name) => /^htt-uninstall-.*\.(cmd|ps1)$/.test(name));
const waitFor = async (check, timeoutMs) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if (await check()) return true;
    } catch {
      // The renderer may not have a document/API yet during startup.
    }
    await sleep(250);
  }
  return false;
};
const psQuote = (value) => `'${value.replace(/'/g, "''")}'`;
const processRunning = () => {
  try {
    return execFileSync(
      powershell,
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        "if (Get-Process -Name 'HIGH TIMES TRADINGS JOURNAL' -ErrorAction SilentlyContinue | Where-Object { -not $_.HasExited }) { 'RUNNING' }",
      ],
      { encoding: 'utf8' }
    ).includes('RUNNING');
  } catch {
    return false;
  }
};

const makeClient = async (webSocketUrl) => {
  const socket = new WebSocket(webSocketUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let nextId = 1;
  const pending = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if (message.error) request.reject(new Error(JSON.stringify(message.error)));
    else request.resolve(message.result);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text ?? 'Renderer evaluation failed');
    return result.result?.value;
  };
  return { socket, send, evaluate };
};

try {
  if (process.platform !== 'win32') throw new Error('This test requires Windows.');
  if (!fs.existsSync(installer)) throw new Error(`Installer not found: ${installer}`);
  if (fs.existsSync(testRoot)) throw new Error(`Test directory already exists: ${testRoot}`);
  fs.mkdirSync(smokeDir, { recursive: true });
  for (const helper of helperFiles()) fs.rmSync(path.join(os.tmpdir(), helper), { force: true });

  const install = spawn(installer, ['/S', `/D=${installDir}`], { stdio: 'ignore', windowsHide: true });
  const [installCode] = await once(install, 'exit');
  if (installCode !== 0) throw new Error(`Installer exited ${installCode}`);
  if (!(await waitFor(() => fs.existsSync(appExe), 30_000))) throw new Error('Installed exe did not appear');
  if (!fs.existsSync(uninstaller)) throw new Error('Installed uninstaller did not appear');

  process.env.HTT_SMOKE_TEST = '1';
  process.env.HTT_SMOKE_DIR = smokeDir;
  const launcher = spawn(
    powershell,
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `Start-Process -FilePath ${psQuote(appExe)} -ArgumentList '--remote-debugging-port=${port}','--remote-allow-origins=*'`,
    ],
    { stdio: 'ignore', windowsHide: true }
  );
  const [launchCode] = await once(launcher, 'exit');
  if (launchCode !== 0) throw new Error(`App launcher exited ${launchCode}`);

  let targets = null;
  await waitFor(async () => {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      return Boolean(targets?.length);
    } catch {
      return false;
    }
  }, 30_000);
  if (!targets?.length) throw new Error('DevTools endpoint did not appear');

  const target = targets.find((entry) => entry.type === 'page') ?? targets[0];
  const client = await makeClient(target.webSocketDebuggerUrl);
  await client.send('Runtime.enable');
  const ready = await waitFor(
    () => client.evaluate(`Boolean(window.htt) && document.body.innerText.length > 0`),
    20_000
  );
  if (!ready) throw new Error('Renderer did not become ready');

  const bootstrap = await client.evaluate(`window.htt.bootstrap()`);
  await client.evaluate(`location.hash = '#/settings'; true`);
  const settingsReady = await waitFor(
    () => client.evaluate(`document.body.innerText.includes('Uninstall app')`),
    10_000
  );
  if (!settingsReady) throw new Error('Settings uninstall panel did not render');

  const button = await client.evaluate(`(() => {
    const element = Array.from(document.querySelectorAll('button')).find((entry) => entry.textContent?.trim() === 'Uninstall app');
    return { found: Boolean(element), disabled: element?.disabled ?? null };
  })()`);
  if (!button.found || button.disabled) throw new Error(`Uninstall button unavailable: ${JSON.stringify(button)}`);

  await client.evaluate(`(() => {
    const element = Array.from(document.querySelectorAll('button')).find((entry) => entry.textContent?.trim() === 'Uninstall app');
    element?.click();
    return true;
  })()`);
  const dialog = await waitFor(
    () => client.evaluate(`Boolean(document.querySelector('[role="dialog"]'))`),
    5_000
  );
  if (!dialog) throw new Error('Confirmation dialog did not open');

  const title = await client.evaluate(`document.querySelector('[role="dialog"] h2')?.textContent?.trim() ?? null`);
  const confirm = client.send('Runtime.evaluate', {
    expression: `(() => {
      const dialog = document.querySelector('[role="dialog"]');
      const element = Array.from(dialog?.querySelectorAll('button') ?? []).find((entry) => entry.textContent?.trim() === 'Uninstall app');
      element?.click();
      return true;
    })()`,
    returnByValue: true,
    awaitPromise: true,
  });
  await Promise.race([confirm.catch(() => null), sleep(500)]);

  const appStopped = await waitFor(() => Promise.resolve(!processRunning()), 30_000);
  const cleanupComplete = await waitFor(
    () =>
      Promise.resolve(
        !fs.existsSync(appExe) &&
          !fs.existsSync(uninstaller) &&
          shortcutPaths().every((entry) => !fs.existsSync(entry)) &&
          helperFiles().length === 0
      ),
    60_000
  );
  const journalDb = path.join(bootstrap.dataDir, 'journal.db');
  const journalPreserved = fs.existsSync(journalDb) && fs.statSync(journalDb).size > 0;
  const result = {
    installCode,
    button,
    dialog: title,
    appStopped,
    cleanupComplete,
    installRemains: fs.existsSync(installDir) ? fs.readdirSync(installDir) : [],
    shortcutsRemaining: shortcutPaths().filter((entry) => fs.existsSync(entry)),
    helperFiles: helperFiles(),
    journalDb,
    journalDbSize: journalPreserved ? fs.statSync(journalDb).size : null,
    journalPreserved,
  };
  console.log(JSON.stringify(result, null, 2));
  if (!appStopped || !cleanupComplete || !journalPreserved) process.exitCode = 1;
} finally {
  if (processRunning()) {
    try {
      execFileSync('taskkill', ['/IM', 'HIGH TIMES TRADINGS JOURNAL.exe', '/F'], { stdio: 'ignore' });
    } catch {}
  }
  try {
    fs.rmSync(testRoot, { recursive: true, force: true });
  } catch {}
}
