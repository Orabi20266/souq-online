import { copyFileSync, existsSync } from 'node:fs';

const source = 'dist/index.html';
const target = 'dist/404.html';

if (existsSync(source)) {
  copyFileSync(source, target);
  console.log('✓ 404.html جاهز لتوجيه مسارات SPA');
} else {
  console.warn('! dist/index.html غير موجود — لم يتم إنشاء 404.html');
}
