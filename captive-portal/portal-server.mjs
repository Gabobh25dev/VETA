import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Carga captive-portal/.env (sudo no pasa las variables del usuario).
try {
  process.loadEnvFile(path.join(__dirname, '.env'));
} catch {
  // Sin .env: se usan las variables del entorno.
}
const DIST_DIR = process.env.DIST_DIR || path.resolve(__dirname, '../web-user-mockup/dist');

const PORT = Number(process.env.PORTAL_PORT || 8080);
const GATEWAY_IP = process.env.GATEWAY_IP || '10.42.0.1';
const SESSION_TIMEOUT = process.env.SESSION_TIMEOUT || '2h';
const VETA_API_URL = (process.env.VETA_API_URL || 'https://caja-api.eddux.dev').replace(/\/$/, '');
const HOTSPOT_CODE = process.env.HOTSPOT_CODE || 'HS-TRU-UPAO-01';

const FACTILIZA_URL = 'https://api.factiliza.com/v1/dni/info';
const FACTILIZA_TOKEN = process.env.FACTILIZA_TOKEN || '';
const FACTILIZA_TIMEOUT_MS = Number(process.env.FACTILIZA_TIMEOUT_MS || 6000);

const IPV4_SUBNET_RE = /^10\.42\.0\.(\d{1,3})$/;
const AP_IFACE = process.env.AP_IFACE || 'wlan0';
const authorizedUntil = new Map();
const authorizedNames = new Map();

function execAsync(cmd, args) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: 2000 }, (err, stdout) => {
      resolve({ ok: !err, stdout: err ? '' : String(stdout || '') });
    });
  });
}

async function getLiveActiveClients() {
  const now = Date.now();
  for (const [ip, exp] of authorizedUntil.entries()) {
    if (now >= exp) {
      authorizedUntil.delete(ip);
      authorizedNames.delete(ip);
    }
  }

  if (authorizedUntil.size === 0) return [];

  // Verifica qué estaciones siguen físicamente conectadas al Wi-Fi (iw station dump + tabla ARP)
  const [stationRes, neighRes] = await Promise.all([
    execAsync('iw', ['dev', AP_IFACE, 'station', 'dump']),
    execAsync('ip', ['neigh', 'show', 'dev', AP_IFACE]),
  ]);

  const associatedMacs = new Set();
  for (const m of stationRes.stdout.matchAll(/Station\s+([0-9a-f:]{17})/gi)) {
    associatedMacs.add(m[1].toLowerCase());
  }

  // Si iw respondió bien y hay 0 estaciones asociadas al Wi-Fi, no hay nadie conectado ahora
  if (stationRes.ok && associatedMacs.size === 0) {
    return [];
  }

  const ipToMac = new Map();
  for (const line of neighRes.stdout.split('\n')) {
    const m = /^(\d+\.\d+\.\d+\.\d+)\s+.*lladdr\s+([0-9a-f:]{17})/i.exec(line.trim());
    if (m) ipToMac.set(m[1], m[2].toLowerCase());
  }

  const clients = [];
  for (const ip of authorizedUntil.keys()) {
    const mac = ipToMac.get(ip);
    // Si tenemos la MAC y ya no aparece en iw station dump, el celular apagó el Wi-Fi / se desconectó
    if (stationRes.ok && mac && !associatedMacs.has(mac)) {
      continue;
    }
    clients.push({ ip, nombre: authorizedNames.get(ip) || undefined });
  }
  return clients;
}

async function pushLivePresence(online = true) {
  try {
    const clients = online ? await getLiveActiveClients() : [];
    await fetch(`${VETA_API_URL}/api/analytics/live-presence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hotspotCodigo: HOTSPOT_CODE,
        online,
        activeConnections: online ? clients.length : 0,
        clients,
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // No interrumpir el portal si falla el heartbeat temporalmente
  }
}

function parseTimeoutMs(spec) {
  const m = /^(\d+)([smhd])$/.exec(spec.trim());
  if (!m) return 2 * 3600 * 1000;
  const val = Number(m[1]);
  const mult = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[m[2]];
  return val * mult;
}

const SESSION_TIMEOUT_MS = parseTimeoutMs(SESSION_TIMEOUT);

function isAuthorized(ip) {
  const exp = authorizedUntil.get(ip);
  if (!exp) return false;
  if (Date.now() >= exp) {
    authorizedUntil.delete(ip);
    return false;
  }
  return true;
}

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
      authorizedUntil.set(ip, Date.now() + SESSION_TIMEOUT_MS);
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
      authorizedUntil.delete(ip);
      resolve(stdout);
    });
  });
}

class ValidationError extends Error {
  constructor(message, status = 422) {
    super(message);
    this.status = status;
  }
}

function normalizeName(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-ZÑ ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function maskDni(dni) {
  return String(dni || '').replace(/^(\d{2})\d{4}(\d{2})$/, '$1****$2');
}

function normalizeDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  // YYYY-MM-DD (o ISO con T...)
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  // DD/MM/YYYY o DD-MM-YYYY
  m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return null;
}

function isAdult(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  const monthDiff = now.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < d)) age--;
  return age >= 18 && age <= 115;
}

// Consulta RENIEC vía Factiliza y valida DNI + Fecha de nacimiento.
// Devuelve el nombre oficial de RENIEC para saludar al usuario sin que tenga que escribirlo.
async function verifyDniByBirthDate(dni, fechaNacimientoRaw) {
  if (!/^\d{8}$/.test(String(dni || ''))) {
    throw new ValidationError('Ingresa un DNI de 8 dígitos.', 400);
  }
  const typedDate = normalizeDate(fechaNacimientoRaw);
  if (!typedDate) {
    throw new ValidationError('Ingresa una fecha de nacimiento válida.', 400);
  }
  if (!isAdult(typedDate)) {
    throw new ValidationError('Debes ser mayor de 18 años para conectarte.', 400);
  }
  if (!FACTILIZA_TOKEN) {
    throw new ValidationError('El validador de DNI no está configurado (falta FACTILIZA_TOKEN).', 503);
  }

  let response;
  try {
    response = await fetch(`${FACTILIZA_URL}/${dni}`, {
      headers: { Authorization: `Bearer ${FACTILIZA_TOKEN}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(FACTILIZA_TIMEOUT_MS),
    });
  } catch {
    throw new ValidationError('No pudimos validar tu DNI en este momento. Inténtalo otra vez.', 502);
  }

  const body = await response.json().catch(() => ({}));
  if (response.status === 401 || response.status === 403) {
    throw new ValidationError('El validador de DNI rechazó el token configurado.', 503);
  }
  if (!response.ok || !body.success || !body.data) {
    throw new ValidationError('No encontramos ese DNI en RENIEC. Revisa el número.', 422);
  }

  const d = body.data;
  const reniecBirthRaw =
    d.fecha_nacimiento || d.fechaNacimiento || d.fec_nacimiento || d.nacimiento || null;

  if (reniecBirthRaw) {
    const reniecDate = normalizeDate(reniecBirthRaw);
    if (reniecDate && reniecDate !== typedDate) {
      throw new ValidationError(
        'La fecha de nacimiento no coincide con el DNI registrado en RENIEC.',
        422,
      );
    }
  } else {
    console.warn(`[RENIEC] Factiliza validó DNI=${maskDni(dni)} sin campo fecha_nacimiento en el plan actual.`);
  }

  const fullName =
    d.nombre_completo ||
    [d.nombres, d.apellido_paterno, d.apellido_materno].filter(Boolean).join(' ').trim() ||
    'Usuario Caja Trujillo';
  const rawFirst = (d.nombres || fullName).trim().split(/\s+/)[0] || '';
  const primerNombre = rawFirst
    ? rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1).toLowerCase()
    : '';

  return { nombre: fullName, primerNombre, fechaNacimiento: typedDate };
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

  // Elimina enlaces externos a Google Fonts en el HTML del portal cautivo para carga instantánea sin internet
  if (ext === '.html') {
    const html = fs
      .readFileSync(fullPath, 'utf8')
      .replace(/<link[^>]+fonts\.(?:googleapis|gstatic)\.com[^>]*>/gi, '');
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': cacheControl,
      'Content-Length': Buffer.byteLength(html),
    });
    res.end(html);
    return true;
  }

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

  // 0. RFC 8910 Captive Portal API (Android 11+ / iOS 14+ abren el portal al instante)
  if (req.method === 'GET' && url.pathname === '/capport') {
    const authed = isAuthorized(clientIp);
    const body = JSON.stringify(
      authed
        ? {
            captive: false,
            'seconds-remaining': Math.max(0, Math.floor((authorizedUntil.get(clientIp) - Date.now()) / 1000)),
            'venue-info-url': 'https://play.google.com/store/apps/details?id=com.appcajatrujillo',
          }
        : { captive: true, 'user-portal-url': `http://${GATEWAY_IP}:${PORT}/` }
    );
    res.writeHead(200, {
      'Content-Type': 'application/captive+json',
      'Cache-Control': 'no-store',
    });
    return res.end(body);
  }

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

      if (!data.terminos) {
        throw new ValidationError('Acepta los términos para conectarte.', 400);
      }

      const birthInput = data.fechaNacimiento || data.fecha_nacimiento || '';
      const verified = await verifyDniByBirthDate(String(data.dni || '').trim(), birthInput);

      const targetIp = isJson && data.ip ? data.ip : clientIp;
      await authorizeIp(targetIp);
      authorizedNames.set(targetIp, verified.primerNombre || verified.nombre);
      pushLivePresence(true);

      console.log(
        `[AUTH OK] IP=${targetIp} | DNI=${maskDni(data.dni)} validado en RENIEC (fecha nac.) | Terminos=${Boolean(data.terminos)} | Publicidad=${Boolean(data.publicidad)} | Timeout=${SESSION_TIMEOUT}`
      );

      // Reenvía el evento en vivo al backend de Caja Trujillo (sin bloquear la liberación del Wi-Fi)
      if (data.dni) {
        fetch(`${VETA_API_URL}/api/wifi-sessions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            hotspotCodigo: HOTSPOT_CODE,
            dni: String(data.dni).trim(),
            nombre: verified.nombre,
            fechaNacimiento: verified.fechaNacimiento,
            terminos: Boolean(data.terminos ?? true),
            publicidad: Boolean(data.publicidad ?? data.consentimiento),
          }),
        })
          .then((r) => console.log(`[API SYNC] POST /api/wifi-sessions -> ${r.status}`))
          .catch((e) => console.warn(`[API SYNC WARN] ${e.message}`));
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(
        JSON.stringify({
          ok: true,
          ip: targetIp,
          timeout: SESSION_TIMEOUT,
          nombre: verified.nombre,
          primerNombre: verified.primerNombre,
        }),
      );
    } catch (err) {
      console.error(`[AUTH ERR] IP=${clientIp}:`, err.message);
      res.writeHead(err instanceof ValidationError ? err.status : 400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ ok: false, error: err.message }));
    }
  }

  // 3. Endpoint para revocar acceso y volver a bloquear internet
  if (req.method === 'POST' && url.pathname === '/api/revoke') {
    try {
      await revokeIp(clientIp);
      authorizedNames.delete(clientIp);
      pushLivePresence(true);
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

if (!FACTILIZA_TOKEN) {
  console.warn('[AVISO] FACTILIZA_TOKEN no está definido: el portal rechazará todas las conexiones. Crea captive-portal/.env');
}

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[PORTAL] Sirviendo web-user-mockup (${DIST_DIR}) en http://${GATEWAY_IP}:${PORT}/ (timeout=${SESSION_TIMEOUT})`);
  pushLivePresence(true);
});

const heartbeatTimer = setInterval(() => {
  pushLivePresence(true);
}, 5000);

async function handleShutdown() {
  clearInterval(heartbeatTimer);
  await pushLivePresence(false);
  process.exit(0);
}

process.on('SIGTERM', handleShutdown);
process.on('SIGINT', handleShutdown);
