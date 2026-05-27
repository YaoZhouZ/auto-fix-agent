import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const previewRoot = resolve(process.env.AUTOFIX_PREVIEW_ROOT || '/tmp/autofix-previews');
const port = Number(process.env.AUTOFIX_PREVIEW_PORT || 8080);
const host = process.env.AUTOFIX_PREVIEW_BIND_HOST || process.env.AUTOFIX_PREVIEW_HOST || '127.0.0.1';
const publicHost = process.env.AUTOFIX_PREVIEW_HOST || host;

const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.gif', 'image/gif'],
  ['.webp', 'image/webp'],
  ['.ico', 'image/x-icon'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
]);

function send(res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, {
    'cache-control': 'no-store',
    ...headers,
  });
  res.end(body);
}

function decodePath(url) {
  try {
    return decodeURIComponent(new URL(url || '/', `http://${host}:${port}`).pathname);
  } catch {
    return null;
  }
}

function resolveSafePath(pathname) {
  const safePath = normalize(pathname).replace(/^([/\\])+/, '');
  const filePath = resolve(previewRoot, safePath);
  return filePath === previewRoot || filePath.startsWith(`${previewRoot}${sep}`) ? filePath : null;
}

function findPreviewIndex(pathname) {
  const match = pathname.match(/^\/previews\/([^/]+)(?:\/.*)?$/);
  if (!match?.[1] || match[1].includes('..')) {
    return null;
  }

  const indexPath = resolve(previewRoot, 'previews', match[1], 'index.html');
  return indexPath.startsWith(`${previewRoot}${sep}`) ? indexPath : null;
}

function pickFilePath(pathname) {
  const requestedPath = resolveSafePath(pathname);
  if (!requestedPath) {
    return null;
  }

  if (existsSync(requestedPath)) {
    const fileStat = statSync(requestedPath);
    if (fileStat.isFile()) {
      return requestedPath;
    }
    if (fileStat.isDirectory()) {
      const indexPath = join(requestedPath, 'index.html');
      if (existsSync(indexPath) && statSync(indexPath).isFile()) {
        return indexPath;
      }
    }
  }

  const previewIndex = findPreviewIndex(pathname);
  if (previewIndex && existsSync(previewIndex) && statSync(previewIndex).isFile()) {
    return previewIndex;
  }

  return null;
}

const server = createServer((req, res) => {
  const pathname = decodePath(req.url);
  if (!pathname) {
    send(res, 400, 'Bad Request');
    return;
  }

  if (pathname === '/health') {
    send(res, 200, JSON.stringify({ ok: true, root: previewRoot }), {
      'content-type': 'application/json; charset=utf-8',
    });
    return;
  }

  const filePath = pickFilePath(pathname);
  if (!filePath) {
    send(res, 404, 'Not Found');
    return;
  }

  res.writeHead(200, {
    'content-type': mimeTypes.get(extname(filePath).toLowerCase()) || 'application/octet-stream',
    'cache-control': 'no-store',
  });
  createReadStream(filePath).pipe(res);
});

server.listen(port, host, () => {
  console.log(`AutoFix preview server listening at http://${host}:${port}`);
  console.log(`Preview public host hint: http://${publicHost}:${port}`);
  console.log(`Serving static previews from ${previewRoot}`);
});
