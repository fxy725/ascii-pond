import { cp, mkdir, access } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// A portable production launcher for Next's standalone output (Windows/Linux/macOS).
const root = fileURLToPath(new URL('../', import.meta.url));
const standalone = path.join(root, '.next', 'standalone');
try {
  await access(path.join(standalone, 'server.js'));
} catch {
  throw new Error('Build the application first with npm run build.');
}
await mkdir(path.join(standalone, '.next'), { recursive: true });
await Promise.all([
  cp(path.join(root, 'public'), path.join(standalone, 'public'), { recursive: true, force: true }),
  cp(path.join(root, '.next', 'static'), path.join(standalone, '.next', 'static'), { recursive: true, force: true }),
]);
const server = spawn(process.execPath, [path.join(standalone, 'server.js')], {
  cwd: standalone,
  stdio: 'inherit',
  env: { ...process.env, NODE_ENV: 'production', PORT: process.env.PORT || '3000', HOSTNAME: process.env.POND_HOST || '127.0.0.1' },
});
process.on('SIGINT', () => server.kill('SIGINT'));
process.on('SIGTERM', () => server.kill('SIGTERM'));
server.on('exit', code => process.exit(code ?? 1));
