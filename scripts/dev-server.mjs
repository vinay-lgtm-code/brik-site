import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT) || 3000;

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.jsx': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function resolveStaticPath(urlPath) {
  const decoded = decodeURIComponent(urlPath);
  const relative = normalize(decoded === '/' ? '/index.html' : decoded).replace(/^[/\\]+/, '');
  const segments = relative.split(/[/\\]/);
  if (segments.some((segment) => segment.startsWith('.') || segment === 'node_modules')) return null;
  const filePath = resolve(root, relative);
  if (!filePath.startsWith(root + sep)) return null;
  return contentTypes[extname(filePath)] ? filePath : null;
}

async function serveStatic(pathname, res) {
  const filePath = resolveStaticPath(pathname);
  if (!filePath) return respondNotFound(res);
  try {
    const info = await stat(filePath);
    if (!info.isFile()) return respondNotFound(res);
    res.writeHead(200, { 'Content-Type': contentTypes[extname(filePath)] });
    res.end(await readFile(filePath));
  } catch {
    respondNotFound(res);
  }
}

function respondNotFound(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

async function serveApi(pathname, req, res) {
  const name = pathname.slice('/api/'.length).replace(/\/+$/, '');
  if (!/^[a-z0-9-]+$/i.test(name)) return respondNotFound(res);
  const modulePath = join(root, 'api', `${name}.js`);
  let handler;
  try {
    ({ default: handler } = await import(`${pathToFileURL(modulePath).href}?t=${Date.now()}`));
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND' || error.code === 'ENOENT') return respondNotFound(res);
    console.error('[dev-server] Failed to load', modulePath, error);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ error: 'Failed to load API route' }));
  }

  req.body = await readBody(req);
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (payload) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(payload));
  };

  try {
    await handler(req, res);
  } catch (error) {
    console.error('[dev-server] API route failed', error);
    if (!res.headersSent) res.status(500).json({ error: 'Internal server error' });
  }
}

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname === '/api' || pathname.startsWith('/api/')) return serveApi(pathname, req, res);
  return serveStatic(pathname, res);
});

server.listen(port, () => {
  console.log(`Brik dev server running at http://localhost:${port}`);
});
