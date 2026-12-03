import http from 'node:http';
import { execFile } from 'node:child_process';

const PORT = Number(process.env.PORTAL_PORT || 8080);
const GATEWAY_IP = process.env.GATEWAY_IP || '10.42.0.1';
const SESSION_TIMEOUT = process.env.SESSION_TIMEOUT || '2h'; // Ej: '2m' para pruebas rápidas
const FRONTEND_URL = process.env.FRONTEND_URL || ''; // Cuando Astro esté listo: http://10.42.0.1:4321

const IPV4_SUBNET_RE = /^10\.42\.0\.(\d{1,3})$/;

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

function renderPortalHtml(ip, message = '') {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Caja Trujillo Gratis — Wi-Fi</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; min-height: 100vh; background: #f4f6f9; display: flex; align-items: center; justify-content: center; padding: 16px; color: #1b2430; }
    .card { width: 100%; max-width: 420px; background: #fff; border-radius: 16px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,.08); border-top: 6px solid #c8102e; }
    .badge { display: inline-block; background: #fdecef; color: #c8102e; font-weight: 700; font-size: 12px; padding: 4px 10px; border-radius: 999px; margin-bottom: 10px; }
    h1 { margin: 0 0 6px; font-size: 22px; }
    p { margin: 0 0 16px; font-size: 14px; color: #4b5563; line-height: 1.45; }
    label.field { display: block; font-size: 13px; font-weight: 600; margin-bottom: 12px; }
    input[type="text"], input[type="date"] { width: 100%; margin-top: 4px; padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 10px; font-size: 15px; }
    .consent { display: flex; gap: 10px; align-items: flex-start; background: #f9fafb; padding: 12px; border-radius: 10px; border: 1px solid #e5e7eb; margin: 14px 0; font-size: 12.5px; color: #374151; }
    .consent input { margin-top: 3px; width: 18px; height: 18px; flex-shrink: 0; }
    button { width: 100%; padding: 13px; border: 0; border-radius: 10px; background: #c8102e; color: #fff; font-size: 15px; font-weight: 700; cursor: pointer; }
    button:hover { background: #a80d26; }
    .secondary { margin-top: 10px; background: #1f2937; }
    .meta { margin-top: 14px; font-size: 11.5px; color: #6b7280; text-align: center; }
    .alert { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 12px; border-radius: 10px; margin-bottom: 14px; font-size: 13.5px; }
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">Wi-Fi Patrocinado • Modo Prueba</span>
    <h1>Caja Trujillo Gratis</h1>
    <p>Conéctate gratis por <strong>${SESSION_TIMEOUT}</strong> completando tus datos. Para acceso ilimitado sin reconexiones, regístrate en la app oficial de Caja Trujillo.</p>
    ${message ? `<div class="alert">${message}</div>` : ''}
    <form method="POST" action="/api/authorize">
      <label class="field">
        Nombre completo
        <input type="text" name="nombre" required placeholder="Ej. María Pérez" />
      </label>
      <label class="field">
        DNI (8 dígitos)
        <input type="text" name="dni" required pattern="[0-9]{8}" maxlength="8" placeholder="Ej. 45678912" />
      </label>
      <label class="field">
        Fecha de nacimiento (validación RENIEC)
        <input type="date" name="fecha_nacimiento" required />
      </label>
      <label class="consent">
        <input type="checkbox" name="consentimiento" value="si" />
        <span>Autorizo de forma libre y expresa a Caja Trujillo a usar mi DNI para fines adicionales (consulta crediticia y ofertas comerciales) conforme a su Política de Privacidad. Puedo revocar este consentimiento en cualquier momento.</span>
      </label>
      <button type="submit">Activar Internet Gratis</button>
    </form>
    <div class="meta">IP detectada: ${ip} • Portal temporal (reemplazable por Astro + NestJS)</div>
  </main>
</body>
</html>`;
}

function renderConnectedHtml(ip, nombre) {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>¡Conectado! — Caja Trujillo Gratis</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; min-height: 100vh; background: #f4f6f9; display: flex; align-items: center; justify-content: center; padding: 16px; color: #1b2430; }
    .card { width: 100%; max-width: 420px; background: #fff; border-radius: 16px; padding: 24px; box-shadow: 0 10px 30px rgba(0,0,0,.08); border-top: 6px solid #16a34a; text-align: center; }
    h1 { margin: 0 0 8px; font-size: 22px; color: #15803d; }
    p { font-size: 14px; color: #4b5563; line-height: 1.5; }
    button { margin-top: 14px; width: 100%; padding: 11px; border: 1px solid #d1d5db; border-radius: 10px; background: #fff; color: #374151; font-size: 13px; cursor: pointer; }
  </style>
</head>
<body>
  <main class="card">
    <h1>¡Ya tienes internet!</h1>
    <p>Hola <strong>${nombre || 'usuario'}</strong>, tu dispositivo (<code>${ip}</code>) ya tiene acceso a internet por <strong>${SESSION_TIMEOUT}</strong>.</p>
    <p>Ya puedes cerrar esta ventana y navegar normalmente.</p>
    <form method="POST" action="/api/revoke">
      <button type="submit">Desconectar / Revocar acceso (para probar de nuevo)</button>
    </form>
  </main>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  const clientIp = getClientIp(req);
  const host = (req.headers.host || '').split(':')[0];
  const url = new URL(req.url || '/', `http://${GATEWAY_IP}:${PORT}`);

  // 1. Cualquier petición de chequeo de conectividad (Android/iOS/Windows) o dominio externo -> 302 al portal
  const isPortalHost = host === GATEWAY_IP || host === 'localhost' || host === '127.0.0.1';
  if (!isPortalHost) {
    const target = FRONTEND_URL || `http://${GATEWAY_IP}:${PORT}/portal`;
    console.log(`[CAPTIVE] Redirect 302 para ${clientIp} (${req.headers.host}${req.url}) -> ${target}`);
    res.writeHead(302, {
      Location: target,
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    });
    return res.end();
  }

  // 2. Pantalla principal del portal cautivo temporal
  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/portal')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(renderPortalHtml(clientIp));
  }

  // 3. Endpoint para autorizar el dispositivo en nftables (también usable desde NestJS)
  if (req.method === 'POST' && url.pathname === '/api/authorize') {
    try {
      const rawBody = await readBody(req);
      const isJson = (req.headers['content-type'] || '').includes('application/json');
      const data = isJson
        ? JSON.parse(rawBody || '{}')
        : Object.fromEntries(new URLSearchParams(rawBody));

      const targetIp = (isJson && data.ip) ? data.ip : clientIp;
      await authorizeIp(targetIp);

      console.log(`[AUTH OK] IP=${targetIp} | Nombre="${data.nombre || ''}" | DNI=${data.dni || ''} | Consentimiento=${data.consentimiento || 'no'} | Timeout=${SESSION_TIMEOUT}`);

      if (isJson) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ ok: true, ip: targetIp, timeout: SESSION_TIMEOUT }));
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderConnectedHtml(targetIp, String(data.nombre || '').replace(/[<>&"]/g, '')));
    } catch (err) {
      console.error(`[AUTH ERR] IP=${clientIp}:`, err.message);
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end(`Error al autorizar: ${err.message}`);
    }
  }

  // 4. Endpoint para revocar acceso y volver a bloquear internet (útil para pruebas/demo)
  if (req.method === 'POST' && url.pathname === '/api/revoke') {
    try {
      await revokeIp(clientIp);
      console.log(`[REVOKED] IP=${clientIp}`);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderPortalHtml(clientIp, 'Acceso revocado. Tu dispositivo vuelve a estar bloqueado sin internet.'));
    } catch (err) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end(`Error al revocar: ${err.message}`);
    }
  }

  // Fallback -> redirigir al portal
  res.writeHead(302, { Location: `/portal` });
  res.end();
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[PORTAL] Escuchando en http://${GATEWAY_IP}:${PORT}/portal (timeout=${SESSION_TIMEOUT})`);
});
