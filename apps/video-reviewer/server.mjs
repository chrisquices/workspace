import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const host = '127.0.0.1';
const port = Number(process.env.PORT) || 3000;
const pagePath = fileURLToPath(new URL('./index.html', import.meta.url));
const reviewedPath = join(homedir(), 'Desktop', 'reviewed');

function send(response, status, body, type = 'text/plain; charset=utf-8') {
  response.writeHead(status, {
    'Content-Type': type,
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  response.end(body);
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || `${host}:${port}`}`);

  if (request.method === 'GET' && url.pathname === '/') {
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    createReadStream(pagePath).pipe(response);
    return;
  }

  if (request.method === 'POST' && url.pathname === '/copy') {
    const origin = request.headers.origin;
    if (origin && origin !== `http://${request.headers.host}`) {
      send(response, 403, 'Forbidden');
      return;
    }

    const name = url.searchParams.get('name') || '';
    if (!name || name === '.' || name === '..' || basename(name) !== name || name.includes('\\')) {
      send(response, 400, 'Invalid file name');
      return;
    }

    try {
      await mkdir(reviewedPath, { recursive: true });
      await pipeline(request, createWriteStream(join(reviewedPath, name), { flags: 'w' }));
      send(response, 200, 'Copied');
    } catch (error) {
      console.error(error);
      send(response, 500, 'Copy failed');
    }
    return;
  }

  send(response, 404, 'Not found');
});

server.listen(port, host, () => {
  console.log(`Video reviewer: http://${host}:${port}`);
});
