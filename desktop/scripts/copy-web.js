// کپی خروجی ساخت وب (dist/index.html) به پوشه app دسکتاپ
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', '..', 'dist', 'index.html');
const dstDir = path.join(__dirname, '..', 'app');
if (!fs.existsSync(src)) {
  console.error('dist/index.html پیدا نشد. ابتدا در پوشه اصلی «npm run build» را اجرا کنید.');
  process.exit(1);
}
fs.mkdirSync(dstDir, { recursive: true });
fs.copyFileSync(src, path.join(dstDir, 'index.html'));
console.log('رابط کاربری کپی شد ->', path.join(dstDir, 'index.html'));
