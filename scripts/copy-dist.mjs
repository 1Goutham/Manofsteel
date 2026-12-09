// Copies the static site into dist/ (Vercel serves dist/) and stamps every
// asset URL in index.html with a content hash (?v=…), so a new deploy can
// never be mixed with an old cached CSS/JS file.
import { rmSync, mkdirSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
cpSync('assets', 'dist/assets', { recursive: true });

const hash = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 10);
let html = readFileSync('index.html', 'utf8');
html = html.replace(/(["'])(assets\/[^"'?#]+\.(?:css|js|glb|svg))\1/g, (m, q, path) => `${q}${path}?v=${hash(path)}${q}`);
writeFileSync('dist/index.html', html);
console.log('Site copied to dist/ with versioned asset URLs');
