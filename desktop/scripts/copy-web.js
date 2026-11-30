const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const desktopDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(desktopDir, '..');
const distDir = path.join(rootDir, 'dist');
const appDir = path.join(desktopDir, 'app');

try {
  // Build the Vite app every time so start/dist never package a stale or missing UI.
  const npmCli = process.env.npm_execpath;
  if (npmCli) {
    execFileSync(process.execPath, [npmCli, 'run', 'build'], { cwd: rootDir, stdio: 'inherit' });
  } else {
    execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], {
      cwd: rootDir,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
  }

  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('Vite build did not produce dist/index.html');
  }

  fs.rmSync(appDir, { recursive: true, force: true });
  fs.mkdirSync(appDir, { recursive: true });
  fs.cpSync(distDir, appDir, { recursive: true });
  console.log(`Web app copied to ${appDir}`);
} catch (error) {
  console.error('Could not prepare the desktop app:', error.message);
  process.exit(1);
}
