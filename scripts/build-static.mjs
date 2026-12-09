import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

function collectFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(full, out);
    else out.push(full);
  }
  return out;
}

function rewriteTsSpecifiers(jsCode) {
  return jsCode
    .replace(/(from\s+['"][^'"]+)\.ts(['"])/g, '$1.js$2')
    .replace(/(import\s*\(\s*['"][^'"]+)\.ts(['"]\s*\))/g, '$1.js$2');
}

const t0 = performance.now();
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

// 1. Transpile src/**/*.ts -> dist/src/**/*.js
const srcFiles = collectFiles(path.join(ROOT, 'src')).filter((f) => f.endsWith('.ts'));
for (const srcFile of srcFiles) {
  const rel = path.relative(ROOT, srcFile);
  const outRel = rel.replace(/\.ts$/, '.js');
  const outPath = path.join(DIST, outRel);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const tsCode = fs.readFileSync(srcFile, 'utf8');
  const stripped = stripTypeScriptTypes(tsCode, { mode: 'strip' });
  const jsCode = rewriteTsSpecifiers(stripped);
  fs.writeFileSync(outPath, jsCode, 'utf8');
}

// 2. Copy index.html (pointing to ./src/main.js), style.css & .nojekyll (for GitHub Pages)
const indexHtml = fs
  .readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  .replace(/\.\/src\/main\.ts/g, './src/main.js');
fs.writeFileSync(path.join(DIST, 'index.html'), indexHtml, 'utf8');
fs.copyFileSync(path.join(ROOT, 'style.css'), path.join(DIST, 'style.css'));
fs.writeFileSync(path.join(DIST, '.nojekyll'), '', 'utf8');

// 3. Copy runtime assets (skip dev-only concepts/ and _preview_sheet.png)
const assetsDir = path.join(ROOT, 'assets');
const assetFiles = collectFiles(assetsDir).filter((f) => {
  const rel = path.relative(assetsDir, f).replace(/\\/g, '/');
  return !rel.startsWith('concepts/') && rel !== '_preview_sheet.png';
});

let totalBytes = 0;
for (const af of assetFiles) {
  const rel = path.relative(ROOT, af);
  const outPath = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.copyFileSync(af, outPath);
}

for (const f of collectFiles(DIST)) {
  totalBytes += fs.statSync(f).size;
}

const ms = Math.round(performance.now() - t0);
const mb = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(
  `Built static web bundle -> dist/ (${srcFiles.length} JS modules, ${assetFiles.length} assets, ${mb} MB) in ${ms}ms.`
);
