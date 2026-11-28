import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files = {
  '/': ['index.html', 'text/html'],
  '/index.html': ['index.html', 'text/html'],
  '/assets/carpick-welcome.webp': ['assets/carpick-welcome.webp', 'image/webp'],
  '/css/entry.css': ['css/entry.css', 'text/css'],
  '/css/styles.css': ['css/styles.css', 'text/css'],
  '/data/models.js': ['data/models.js', 'text/javascript'],
  '/data/listings.js': ['data/listings.js', 'text/javascript'],
  '/data/market-prices.json': ['data/market-prices.json', 'application/json'],
  '/js/market-prices.js': ['js/market-prices.js', 'text/javascript'],
  '/js/app.js': ['js/app.js', 'text/javascript'],
};

const port = Number(process.argv[2] ?? 5173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('포트는 1~65535 사이의 정수여야 합니다.');
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const pathname = request.url.split('?')[0];
  if (!Object.hasOwn(files, pathname)) {
    response.writeHead(404).end();
    return;
  }
  const [path, contentType] = files[pathname];
  try {
    const body = await readFile(new URL(path, import.meta.url));
    response.writeHead(200, {
      'Content-Type': contentType.startsWith('image/') ? contentType : contentType + '; charset=utf-8',
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log('CarPick: http://127.0.0.1:' + port);
});
