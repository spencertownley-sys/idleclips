// Runs the headless balance simulator through Vite's SSR loader, so no extra TS runner is needed.
import { createServer } from 'vite';

const packId = process.argv[2];
const server = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});
let code = 1;
try {
  const mod = await server.ssrLoadModule('/src/games/simCli.ts');
  code = await mod.main(packId, process.argv.slice(3));
} catch (err) {
  console.error(err);
} finally {
  await server.close();
}
process.exit(code);
