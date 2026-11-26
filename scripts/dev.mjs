import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import electronPath from 'electron';
import './build-electron.mjs';

const server = await createServer({
  server: { host: '127.0.0.1', port: 5180, strictPort: true },
});
await server.listen();
server.printUrls();

const url = 'http://127.0.0.1:5180';
const child = spawn(electronPath, ['.'], {
  stdio: 'inherit',
  env: { ...process.env, VITE_DEV_SERVER_URL: url },
});

const shutdown = async () => {
  await server.close();
  process.exit(0);
};

child.on('exit', shutdown);
process.on('SIGINT', async () => {
  child.kill();
  await shutdown();
});
