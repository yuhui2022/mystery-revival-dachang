import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripTypeScriptTypes } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '0.0.0.0';

function collectTsFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectTsFiles(full, out);
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

if (process.argv.includes('--check')) {
  const srcDir = path.join(__dirname, 'src');
  const files = fs.existsSync(srcDir) ? collectTsFiles(srcDir) : [];
  let ok = true;
  for (const f of files) {
    try {
      const code = fs.readFileSync(f, 'utf8');
      stripTypeScriptTypes(code, { mode: 'strip' });
    } catch (err) {
      ok = false;
      console.error(`[Syntax Error] ${path.relative(__dirname, f)}:`, err.message);
    }
  }
  console.log(`Checked ${files.length} TypeScript module(s). Status: ${ok ? 'OK' : 'FAILED'}`);
  if (!ok) process.exit(1);
  const { runDataValidation } = await import('./scripts/validate.mjs');
  const val = await runDataValidation();
  if (!val.ok) {
    for (const err of val.errors) console.error(`[Data Error] ${err}`);
    console.error(`Data validation FAILED (${val.errors.length} error(s)) in ${val.ms}ms.`);
    process.exit(1);
  }
  console.log(`Data validation OK in ${val.ms}ms.`);
  process.exit(0);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
};

const server = http.createServer((req, res) => {
  try {
    const rawUrl = (req.url || '/').split('?')[0];
    const relPath = decodeURIComponent(rawUrl === '/' ? '/index.html' : rawUrl);
    let target = path.normalize(path.join(__dirname, relPath));
    if (!target.startsWith(__dirname)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    // Resolve extensionless or .js imports pointing to .ts files seamlessly
    if (!fs.existsSync(target)) {
      if (fs.existsSync(target + '.ts')) {
        target = target + '.ts';
      } else if (target.endsWith('.js') && fs.existsSync(target.slice(0, -3) + '.ts')) {
        target = target.slice(0, -3) + '.ts';
      }
    }

    if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found: ' + relPath);
      return;
    }

    if (target.endsWith('.ts')) {
      const tsCode = fs.readFileSync(target, 'utf8');
      const jsCode = stripTypeScriptTypes(tsCode, { mode: 'strip' });
      res.writeHead(200, {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(jsCode);
      return;
    }

    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(target).pipe(res);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Server Error: ' + (err && err.stack ? err.stack : String(err)));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Iron Echoes 16-bit Dev Server running at http://127.0.0.1:${PORT} (bound ${HOST})`);
});
