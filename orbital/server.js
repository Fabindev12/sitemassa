import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { normalize } from './data.js';

const upstream = 'https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=30';
const snapshot = JSON.parse(await readFile(new URL('./snapshot.json', import.meta.url)));
const assets = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/rocket.jpg': ['rocket.jpg', 'image/jpeg']
};
let cached;
let pending;
let retryAt = 0;

async function loadFeed() {
  const now = Date.now();
  if (cached && now - Date.parse(cached.updatedAt) < 15 * 60_000) {
    return { ...cached, source: 'live' };
  }
  if (now < retryAt) return { ...(cached ?? snapshot), source: 'snapshot' };

  pending ??= (async () => {
    try {
      const response = await fetch(upstream, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      cached = { updatedAt: new Date().toISOString(), missions: normalize(await response.json()) };
      return { ...cached, source: 'live' };
    } catch {
      retryAt = Date.now() + 5 * 60_000;
      return { ...(cached ?? snapshot), source: 'snapshot' };
    } finally {
      pending = undefined;
    }
  })();
  return pending;
}

async function sendImage(id, res) {
  const feed = await loadFeed();
  const image = feed.missions.find(mission => mission.id === id)?.image;
  try {
    const url = new URL(image);
    if (url.protocol !== 'https:' || url.hostname !== 'thespacedevs-prod.nyc3.digitaloceanspaces.com') {
      return res.writeHead(404).end();
    }
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
    const type = response.headers.get('content-type');
    if (!response.ok || !['image/jpeg', 'image/png', 'image/webp'].includes(type)) {
      return res.writeHead(502).end();
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' });
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.writeHead(405, { Allow: 'GET' }).end();

  if (url.pathname === '/api/launches') {
    const feed = await loadFeed();
    const missions = feed.missions.filter(mission => Date.parse(mission.date) > Date.now());
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.end(JSON.stringify({ ...feed, missions }));
  }

  const media = url.pathname.match(/^\/media\/([a-f0-9-]+)$/i);
  if (media) return sendImage(media[1], res);

  const font = url.pathname.match(/^\/fonts\/([a-z0-9-]+\.woff2)$/);
  const asset = font
    ? ['fonts/' + font[1], 'font/woff2']
    : Object.hasOwn(assets, url.pathname) && assets[url.pathname];
  if (!asset) return res.writeHead(404).end('Página não encontrada');
  try {
    const [name, type] = asset;
    const file = await readFile(new URL('./public/' + name, import.meta.url));
    res.writeHead(200, { 'Content-Type': type });
    res.end(file);
  } catch {
    res.writeHead(500).end('Erro ao carregar o arquivo');
  }
}).listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
