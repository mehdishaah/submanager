// Copy the web build (dist/index.html) into desktop/app
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', '..', 'dist', 'index.html');
const dstDir = path.join(__dirname, '..', 'app');
if (!fs.existsSync(src)) {
  console.error('dist/index.html not found. Run "npm run build" in the project root first.');
  process.exit(1);
}
fs.mkdirSync(dstDir, { recursive: true });
fs.copyFileSync(src, path.join(dstDir, 'index.html'));
console.log('UI copied ->', path.join(dstDir, 'index.html'));
