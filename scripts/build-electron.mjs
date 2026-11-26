import { build } from 'esbuild';

const shared = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  sourcemap: false,
  logLevel: 'info',
  external: ['electron', 'sql.js'],
};

await build({
  ...shared,
  entryPoints: ['electron/main.ts'],
  format: 'cjs',
  outfile: 'dist-electron/main.cjs',
});

await build({
  ...shared,
  entryPoints: ['electron/preload.ts'],
  format: 'cjs',
  outfile: 'dist-electron/preload.cjs',
});

console.log('Electron bundles written to dist-electron/');
