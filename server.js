import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_FILE = path.join(__dirname, 'data', 'presets.json');
const AGRO_FILE = path.join(__dirname, 'data', 'agro_plasmids.json');
const PORT = Number(process.env.PORT) || 3000;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

async function readJsonList(file) {
  try {
    const raw = await fs.readFile(file, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeJsonList(file, list) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(list, null, 2), 'utf8');
}

function normalizeConstruct(c) {
  const genes = Array.isArray(c.genes) && c.genes.length
    ? c.genes.slice(0, 4).map((g) => String(g))
    : (c.gene ? [String(c.gene)] : []);
  if (!c.promoter || !genes.length) return null;
  const linker = ['P2A', 'IRES', 'RBS'].includes(c.linker) ? c.linker : 'P2A';
  return {
    promoter: String(c.promoter),
    genes,
    linker,
    copies: Math.max(1, Math.min(8, Number(c.copies) || 2))
  };
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 256 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);

  // Lightweight API for saving/deleting custom cell lines / presets
  if (pathname === '/api/presets' && req.method === 'GET') {
    return sendJson(res, 200, await readJsonList(DATA_FILE));
  }

  if (pathname === '/api/presets' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const constructs = Array.isArray(body.constructs)
        ? body.constructs.slice(0, 6).map(normalizeConstruct).filter(Boolean)
        : [];
      if (!body.name || !constructs.length) {
        return sendJson(res, 400, { error: '名称与表达盒不能为空' });
      }
      const list = await readJsonList(DATA_FILE);
      const allowedModes = ['stable', 'transient', 'direct', 'agro'];
      const mode = allowedModes.includes(body.mode) ? body.mode : 'stable';
      const item = {
        id: 'u_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
        name: String(body.name).slice(0, 28),
        sub: String(body.sub || '').slice(0, 60),
        baseId: String(body.baseId || 'hela'),
        kingdom: ['animal', 'plant', 'prokaryote'].includes(body.kingdom) ? body.kingdom : null,
        plantForm: ['protoplast', 'callus'].includes(body.plantForm) ? body.plantForm : null,
        mode,
        edits: body.edits && typeof body.edits === 'object' ? body.edits : null,
        constructs,
        savedFromDish: body.savedFromDish ? String(body.savedFromDish).slice(0, 32) : null,
        savedAt: new Date().toISOString(),
        custom: true
      };
      list.unshift(item);
      await writeJsonList(DATA_FILE, list.slice(0, 48));
      return sendJson(res, 201, item);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname.startsWith('/api/presets/') && req.method === 'DELETE') {
    const id = pathname.slice('/api/presets/'.length);
    const list = await readJsonList(DATA_FILE);
    const next = list.filter((p) => p.id !== id);
    await writeJsonList(DATA_FILE, next);
    return sendJson(res, 200, { ok: true });
  }

  // Agrobacterium Ti-plasmid library persistence
  if (pathname === '/api/agro-plasmids' && req.method === 'GET') {
    return sendJson(res, 200, await readJsonList(AGRO_FILE));
  }

  if (pathname === '/api/agro-plasmids' && req.method === 'POST') {
    try {
      const body = await readBody(req);
      const constructs = Array.isArray(body.constructs)
        ? body.constructs.slice(0, 6).map(normalizeConstruct).filter(Boolean)
        : [];
      if (!body.name || !constructs.length) {
        return sendJson(res, 400, { error: '质粒名称与 T-DNA 表达盒不能为空' });
      }
      const list = await readJsonList(AGRO_FILE);
      const item = {
        id: 'ti_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5),
        name: String(body.name).slice(0, 32),
        strain: String(body.strain || 'GV3101').slice(0, 24),
        efficiency: Math.max(0.2, Math.min(1, Number(body.efficiency) || 0.72)),
        constructs,
        createdAt: new Date().toISOString()
      };
      list.unshift(item);
      await writeJsonList(AGRO_FILE, list.slice(0, 32));
      return sendJson(res, 201, item);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname.startsWith('/api/agro-plasmids/') && req.method === 'DELETE') {
    const id = pathname.slice('/api/agro-plasmids/'.length);
    const list = await readJsonList(AGRO_FILE);
    const next = list.filter((p) => p.id !== id);
    await writeJsonList(AGRO_FILE, next);
    return sendJson(res, 200, { ok: true });
  }

  // Static files from ./public
  const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = path.resolve(PUBLIC_DIR, rel);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) throw new Error('Not file');
    const ext = path.extname(filePath).toLowerCase();
    const buf = await fs.readFile(filePath);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(buf);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
  }
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, () => {
    console.log(`CellScope server running at http://localhost:${PORT}`);
  });
}
