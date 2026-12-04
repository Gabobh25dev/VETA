import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = process.env.DIST_DIR || path.resolve(__dirname, '../web-user-mockup/dist');

const PORT = Number(process.env.PORTAL_PORT || 8080);
const GATEWAY_IP = process.env.GATEWAY_IP || '10.42.0.1';
const SESSION_TIMEOUT = process.env.SESSION_TIMEOUT || '2h';
const VETA_API_URL = (process.env.VETA_API_URL || 'https://caja-api.eddux.dev').replace(/\/$/, '');
const HOTSPOT_CODE = process.env.HOTSPOT_CODE || 'HS-TRU-HERM-01';

const IPV4_SUBNET_RE = /^10\.42\.0\.(\d{1,3})$/;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function getClientIp(req) {
  const raw = req.socket.remoteAddress || '';
  return raw.replace(/^::ffff:/, '');
}

function isValidClientIp(ip) {
  const match = IPV4_SUBNET_RE.exec(ip);
  if (!match) return false;
  const lastOctet = Number(match[1]);
  return lastOctet >= 2 && lastOctet <= 254;
}

function authorizeIp(ip) {
  return new Promise((resolve, reject) => {
    if (!isValidClientIp(ip)) {
      return reject(new Error(`IP fuera de subred permitida: ${ip}`));
    }
    const element = `{ ${ip} timeout ${SESSION_TIMEOUT} }`;
    execFile('nft', ['add', 'element', 'inet', 'captive', 'authorized_clients', element], (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(stdout);
    });
  });
}

function revokeIp(ip) {
  return new Promise((resolve, reject) => {
    if (!isValidClientIp(ip)) {
      return reject(new Error(`IP fuera de subred permitida: ${ip}`));
    }
    const element = `{ ${ip} }`;
    execFile('nft', ['delete', 'element', 'inet', 'captive', 'authorized_clients', element], (err, stdout, stderr) => {
      if (err && !String(stderr).includes('No such file or directory')) {
        return reject(new Error(stderr || err.message));
      }
      resolve(stdout);
    });
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 16_384) {
        req.destroy();
        reject(new Error('Body demasiado grande'));
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function serveStatic(pathname, res) {
  let relPath = decodeURIComponent(pathname);
  if (relPath === '/' || relPath === '/portal') {
    relPath = '/index.html';
  }
  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  let fullPath = path.join(DIST_DIR, safePath);

  if (!fullPath.startsWith(DIST_DIR)) {
    return false;
  }
  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory()) {
    fullPath = path.join(fullPath, 'index.html');
  }
  if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
    return false;
  }

  const ext = path.extname(fullPath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const cacheControl = ext === '.html' ? 'no-store' : 'public, max-age=3600';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': cacheControl,
  });
  fs.createReadStream(fullPath).pipe(res);
  return true;
}

const server = http.createServer(async (req, res) => {
  const clientIp = getClientIp(req);
  const host = (req.headers.host || '').split(':')[0];
  const url = new URL(req.url || '/', `http://${GATEWAY_IP}:${PORT}`);

  // 1. Chequeos de conectividad (Android/iOS/Windows) o dominios externos -> 302 al portal oficial
  const isPortalHost = host === GATEWAY_IP || host === 'localhost' || host === '127.0.0.1';
  if (!isPortalHost) {
    const target = `http://${GATEWAY_IP}:${PORT}/`;
    console.log(`[CAPTIVE] Redirect 302 para ${clientIp} (${req.headers.host}${req.url}) -> ${target}`);
    res.writeHead(302, {
      Location: target,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
    return res.end();
  }

  // 2. Endpoint para autorizar el dispositivo en nftables
  if (req.method === 'POST' && url.pathname === '/api/authorize') {
    try {
      const rawBody = await readBody(req);
      const isJson = (req.headers['content-type'] || '').includes('application/json');
      const data = isJson
        ? JSON.parse(rawBody || '{}')
        : Object.fromEntries(new URLSearchParams(rawBody));

      const targetIp = isJson && data.ip ? data.ip : clientIp;
      await authorizeIp(targetIp);

      console.log(
        `[AUTH OK] IP=${targetIp} | Nombre="${data.nombre || ''}" | DNI=${data.dni || ''} | Terminos=${Boolean(data.terminos)} | Publicidad=${Boolean(data.publicidad)} | Timeout=${SESSION_TIMEOUT}`
      );

      // Reenvía el evento en vivo al backend de Caja Trujillo (sin bloquear la liberación del Wi-Fi)
      if (data.dni && data.nombre) {
        fetch(`${VETA_API_URL}/api/wifi-sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hotspotCodigo: HOTSPOT_CODE,
            dni: String(data.dni),
            nombre: String(data.nombre),
            fechaNacimiento: data.fecha_nacimiento || data.fechaNacimiento || null,
            terminos: Boolean(data.terminos ?? true),
            publicidad: Boolean(data.publicidad ?? data.consentimiento),
          }),
        })
          .then((r) => console.log(`[API SYNC] POST /api/wifi-sessions -> ${r.status}`))
          .catch((e) => console.warn(`[API SYNC WARN] ${e.message}`));
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, ip: targetIp, timeout: SESSION_TIMEOUT }));
    } catch (err) {
      console.error(`[AUTH ERR] IP=${clientIp}:`, err.message);
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: false, error: err.message }));
    }
  }

  // 3. Endpoint para revocar acceso y volver a bloquear internet
  if (req.method === 'POST' && url.pathname === '/api/revoke') {
    try {
      await revokeIp(clientIp);
      console.log(`[REVOKED] IP=${clientIp}`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: true, ip: clientIp }));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: false, error: err.message }));
    }
  }

  // 4. Servir archivos estáticos del build de Astro (web-user-mockup/dist)
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (serveStatic(url.pathname, res)) {
      return;
    }
  }

  // Fallback -> redirigir al portal raíz
  res.writeHead(302, { Location: '/' });
  res.end();
});

if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  console.error(`[ERROR] No se encontró el build de Astro en ${DIST_DIR}. Ejecuta 'pnpm build' en web-user-mockup.`);
  process.exit(1);
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[PORTAL] Sirviendo web-user-mockup (${DIST_DIR}) en http://${GATEWAY_IP}:${PORT}/ (timeout=${SESSION_TIMEOUT})`);
});
