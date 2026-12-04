# Documentación de API y CDN — Proyecto VETA (Caja Trujillo)

Referencia técnica exacta para los equipos/chats de **UI (Astro/Svelte)** que consumen el backend NestJS y los datasets geoespaciales en Cloudflare R2.

---

## 1. URLs Base y Variables de Entorno

| Servicio | URL Producción | Variable recomendada en Astro |
| :--- | :--- | :--- |
| **Backend API (NestJS + PostgreSQL)** | `https://caja-api.eddux.dev/api` | `PUBLIC_API_URL=https://caja-api.eddux.dev` |
| **CDN Estático (Cloudflare R2)** | `https://caja-cdn.eddux.dev` | `PUBLIC_CDN_URL=https://caja-cdn.eddux.dev` |

- **CORS API:** Habilitado dinámicamente para `https://caja.eddux.dev`, `https://caja-panel.eddux.dev` y `localhost`.
- **Healthcheck:** `GET https://caja-api.eddux.dev/api/health` → `{ "ok": true, "service": "veta-backend", "timestamp": "..." }`.

---

## 2. CDN Geoespacial (Vista 1: Exploración Nacional — Mercados y Restaurantes)

Todos los archivos están optimizados y listos para renderizar con **MapLibre GL** (o Leaflet) en todo el Perú (**25 departamentos, 1,890 distritos, 2,069 mercados y 16,742 restaurantes reales**).

### Recursos disponibles en `https://caja-cdn.eddux.dev`

| Ruta en CDN | Tamaño | Uso en la UI |
| :--- | :---: | :--- |
| `/data/resumen-nacional.json` | 20.4 KB | KPIs país, ranking de 25 departamentos y Top 50 distritos CENAMA. |
| `/geo/departamentos.geojson` | 138.2 KB | Polígonos de los 25 departamentos (INEI) con métricas CENAMA + OSM embebidas. |
| `/geo/distritos/{ccdd}.geojson` | ~125 KB c/u | Polígonos de distritos del departamento `ccdd` (`01`..`25`, ej. La Libertad = `13.geojson`) con métricas CENAMA por `ubigeo`. |
| `/points/peru-mercados.geojson` | 283.5 KB | 2,069 puntos reales de mercados geolocalizados (clusters / heatmap desde el inicio). |
| `/points/peru-restaurantes.geojson` | 2.36 MB *(~450 KB gzip)* | 16,742 puntos reales de restaurantes, pollerías, cafés y patios de comida (clusters / heatmap desde el inicio). |
| `/points/peru-agencias-cajatrujillo.geojson` | ~22 KB | **111 agencias oficiales de Caja Trujillo** en 21 departamentos (extraídas del portal oficial de Caja Trujillo) para cruzar cobertura y cercanía a mercados/restaurantes. |

### Esquema de `properties` en cada archivo del CDN

1. **`/geo/departamentos.geojson`** (`FeatureCollection` de `Polygon` / `MultiPolygon`):
   ```json
   {
     "ccdd": "13",
     "departamento": "LA LIBERTAD",
     "mercadosCenama": 160,
     "puestosFijos": 22816,
     "puestosActivos": 17705,
     "mercadosOsm": 79,
     "restaurantesOsm": 1114,
     "bbox": [-79.6792, -8.9722, -76.8998, -6.9554],
     "distritosUrl": "geo/distritos/13.geojson"
   }
   ```
   > **Tip UI:** Usa `bbox` para hacer `map.fitBounds(props.bbox)` al hacer clic en un departamento y carga bajo demanda `${CDN_URL}/${props.distritosUrl}`.

2. **`/geo/distritos/{ccdd}.geojson`** (`FeatureCollection` de `Polygon` / `MultiPolygon`):
   ```json
   {
     "ubigeo": "130101",
     "distrito": "TRUJILLO",
     "provincia": "TRUJILLO",
     "departamento": "LA LIBERTAD",
     "mercadosCenama": 42,
     "puestosFijos": 9064,
     "puestosActivos": 7502,
     "bbox": [-79.0641, -8.1492, -78.9821, -8.0652]
   }
   ```

3. **`/points/peru-mercados.geojson`** (`FeatureCollection` de `Point`):
   ```json
   { "n": "La Hermelinda", "d": "LA LIBERTAD", "c": "Trujillo" }
   ```
   - `n`: nombre del mercado
   - `d`: departamento (en mayúsculas)
   - `c`: ciudad/distrito (opcional)

4. **`/points/peru-restaurantes.geojson`** (`FeatureCollection` de `Point`):
   ```json
   { "n": "Pollería la Barra", "t": "r", "d": "LA LIBERTAD", "k": "chicken" }
   ```
   - `n`: nombre del local
   - `t`: tipo (`"r"` = restaurant, `"f"` = fast_food, `"c"` = cafe, `"p"` = food_court)
   - `d`: departamento
   - `k`: cocina/especialidad (opcional)

5. **`/points/peru-agencias-cajatrujillo.geojson`** (`FeatureCollection` de `Point`):
   ```json
   {
     "n": "Agencia La Hermelinda",
     "d": "LA LIBERTAD",
     "dir": "Av. América Norte 1275",
     "tel": "(044) 47-1000",
     "maps": "https://goo.gl/maps/GqDboC1e6dHhVBa29"
   }
   ```
   - `n`: nombre oficial de la agencia / sede
   - `d`: departamento (en mayúsculas, igual que en `departamentos.geojson`)
   - `dir`: dirección oficial
   - `tel`: teléfono de agencia
   - `maps`: enlace de Google Maps (opcional)

---

## 3. Analítica Histórica de VETA (Vista 2)

El backend incluye un **seed automático** al arrancar (18 hotspots reales en 8 departamentos + 550 sesiones históricas de 30 días), por lo que la Vista 2 tiene volumen realista desde el primer segundo y se actualiza con cada conexión real.

### `GET /api/analytics/overview`
Devuelve todos los datos agregados para la Vista 2 en una sola petición.

- **Query params (todos opcionales):**
  - `days`: número de días hacia atrás (`1`–`90`, default `30`)
  - `departamento`: filtrar por departamento (ej. `LA LIBERTAD`, `LIMA`)
  - `tipo`: `MERCADO` o `RESTAURANTE`

- **Respuesta (`200 OK`):**
  ```json
  {
    "periodoDias": 30,
    "kpis": {
      "totalSesiones": 550,
      "usuariosUnicos": 185,
      "usuariosConConsentimiento": 116,
      "tasaConsentimientoPct": 63,
      "usuariosRecurrentes": 141,
      "tasaRecurrenciaPct": 76,
      "registradosAppCajaTrujillo": 41,
      "prospectosCalificadosAAA_A": 88,
      "margenPotencialEstimadoSoles": 126327,
      "hotspotsActivos": 18,
      "solicitudesRestaurantesAliados": 3
    },
    "porDia": [
      { "fecha": "2026-11-28", "sesiones": 24, "consentimientos": 15, "nuevosUsuarios": 9 }
    ],
    "topHotspots": [
      {
        "codigo": "HS-TRU-HERM-01",
        "nombre": "Mercado La Hermelinda — Pabellón Aves y Verduras",
        "tipo": "MERCADO",
        "departamento": "LA LIBERTAD",
        "distrito": "TRUJILLO",
        "lat": -8.09111,
        "lon": -79.02535,
        "sesiones": 76,
        "usuariosUnicos": 25,
        "consentimientos": 47,
        "tasaConsentimientoPct": 62,
        "tasaRecurrenciaPct": 88,
        "appRegistrados": 11
      }
    ],
    "porDepartamento": [
      { "departamento": "LA LIBERTAD", "sesiones": 210, "usuariosUnicos": 68, "consentimientos": 135 }
    ],
    "porTipo": {
      "MERCADO": { "sesiones": 460, "consentimientos": 310 },
      "RESTAURANTE": { "sesiones": 90, "consentimientos": 51 }
    },
    "porSegmentoRiesgo": {
      "AAA": 27,
      "AA": 30,
      "A": 31,
      "B": 16,
      "C": 8,
      "SIN_HISTORIAL": 4
    },
    "heatmap": {
      "type": "FeatureCollection",
      "features": [
        {
          "type": "Feature",
          "properties": {
            "codigo": "HS-TRU-HERM-01",
            "nombre": "Mercado La Hermelinda — Pabellón Aves y Verduras",
            "tipo": "MERCADO",
            "departamento": "LA LIBERTAD",
            "distrito": "TRUJILLO",
            "sesiones": 76,
            "usuariosUnicos": 25,
            "consentimientos": 47,
            "tasaConsentimientoPct": 62,
            "tasaRecurrenciaPct": 88
          },
          "geometry": { "type": "Point", "coordinates": [-79.02535, -8.09111] }
        }
      ]
    }
  }
  ```

### `GET /api/analytics/live-presence`
Devuelve el conteo **en vivo real** de usuarios conectados al Wi-Fi (reportado por el hotspot cada 5s + eventos instantáneos de conexión/desconexión/apagado, con **TTL automático de 15 segundos** si el router se apaga sin avisar). También alimenta directamente `kpis.usuariosConectadosAhora` en `GET /api/analytics/overview`.
- **Query params opcionales:** `departamento`, `tipo` (`MERCADO` | `RESTAURANTE`)
- **Respuesta (`200 OK`):**
  ```json
  {
    "totalConectadosAhora": 2,
    "hotspotsOnline": 1,
    "ttlSegundos": 15,
    "hotspots": [
      {
        "hotspotCodigo": "HS-TRU-HERM-01",
        "departamento": "LA LIBERTAD",
        "tipo": "MERCADO",
        "online": true,
        "activeConnections": 2,
        "clients": [{ "ip": "10.42.0.25", "nombre": "María" }],
        "lastSeen": "2026-12-04T17:45:00.000Z"
      }
    ],
    "timestamp": "2026-12-04T17:45:02.000Z"
  }
  ```

### `GET /api/analytics/hotspots`
Lista los hotspots activos desplegados (`id`, `codigo`, `nombre`, `tipo`, `departamento`, `provincia`, `distrito`, `ubigeo`, `lat`, `lon`, `partnerTelco`, `activo`).

---

## 4. Portal Cautivo Wi-Fi, Logueo Simple y Eventos en Vivo (Portal + Vista 3)

### Flujo recomendado para el Portal Cautivo (`web-user-mockup`)
1. El usuario escribe su **DNI** (8 dígitos).
2. La UI consulta `GET /api/wifi-sessions/check/:dni`:
   - Si `registered === false`: muestra el **formulario completo** por única vez (DNI + Nombres y apellidos + Fecha de nacimiento + Términos + Check desmarcado de consentimiento para fines adicionales) y envía `POST /api/wifi-sessions`.
   - Si `registered === true`: muestra un **logueo rápido** (*"¡Hola de nuevo, {primerNombre}!"*), pide confirmar su `fechaNacimiento` (si `requiereFechaNacimiento === true`) y envía `POST /api/wifi-sessions/login` (sin volver a pedirle nombre ni términos).

### `GET /api/wifi-sessions/check/:dni`
- **Respuesta si NO existe (`200 OK`):**
  ```json
  { "registered": false, "dni": "45678912" }
  ```
- **Respuesta si YA existe (`200 OK`):**
  ```json
  {
    "registered": true,
    "dni": "45678912",
    "primerNombre": "María",
    "requiereFechaNacimiento": true,
    "tieneConsentimiento": true,
    "appCajaTrujilloRegistrado": false,
    "totalVisitas": 4
  }
  ```

### `POST /api/wifi-sessions` (Registro primera vez)
- **Body (`application/json`):**
  ```json
  {
    "dni": "45678912",
    "nombre": "María Pérez Ríos",
    "fechaNacimiento": "1990-05-15",
    "terminos": true,
    "publicidad": true,
    "hotspotCodigo": "HS-TRU-HERM-01"
  }
  ```
  - `hotspotCodigo` es **opcional** (si no se manda, el backend usa automáticamente `HS-TRU-HERM-01`; el usuario nunca elige ubicación).
  - `publicidad` (o `consentimientoFinesAdicionales`) controla el consentimiento explícito para fines adicionales.
- **Respuesta (`201 Created`):** Objeto `WifiSession` creado con su `hotspot`.

### `POST /api/wifi-sessions/login` (Logueo simple para recurrentes)
- **Body (`application/json`):**
  ```json
  {
    "dni": "45678912",
    "fechaNacimiento": "1990-05-15",
    "hotspotCodigo": "HS-TRU-HERM-01"
  }
  ```
- **Errores:**
  - `404 Not Found`: DNI no registrado aún (redirigir al formulario de registro).
  - `400 Bad Request`: `fechaNacimiento` no coincide con el registro guardado.
- **Respuesta (`201 Created`):** Nueva sesión marcada automáticamente con `esRecurrente: true`, respetando el consentimiento previo del usuario.

### `GET /api/wifi-sessions/recent?limit=30` (Vista 3: Feed en vivo)
Devuelve las últimas conexiones ordenadas de la más reciente a la más antigua (hacer polling cada 4–5 segundos en la Vista 3 para ver entrar en vivo las conexiones del pitch).
```json
[
  {
    "id": "uuid",
    "dni": "40138380",
    "nombre": "Silvia Paredes Huamán",
    "consentimientoFinesAdicionales": false,
    "revocacionSolicitada": false,
    "esRecurrente": true,
    "appCajaTrujilloRegistrado": false,
    "segmentoRiesgoInterno": null,
    "margenEstimadoSoles": null,
    "createdAt": "2026-12-04T05:02:03.621Z",
    "hotspot": {
      "codigo": "HS-TRU-HERM-01",
      "nombre": "Mercado La Hermelinda — Pabellón Aves y Verduras",
      "tipo": "MERCADO",
      "departamento": "LA LIBERTAD",
      "distrito": "TRUJILLO",
      "lat": -8.09111,
      "lon": -79.02535
    }
  }
]
```

### `GET /api/wifi-sessions/leads` (Vista 3: Prospectos listos para asesores)
Devuelve **únicamente** usuarios únicos (deduplicados por DNI) que otorgaron consentimiento explícito y no lo han revocado, ordenados por `margenEstimadoSoles DESC`.
- **Query params opcionales:** `departamento`, `tipo` (`MERCADO` | `RESTAURANTE`), `soloRecurrentes=true`, `limit=50`.

### `PATCH /api/wifi-sessions/:id/revoke` (Derecho de Cancelación — Ley N° 29733)
Revoca el consentimiento para todas las sesiones de ese DNI y limpia el cruce interno (`segmentoRiesgoInterno = null`, `margenEstimadoSoles = null`).
- **Respuesta (`200 OK`):** `{ "ok": true, "dni": "...", "revocacionSolicitada": true }`.

---

## 5. Restaurantes Aliados B2B (`web-restaurant-partners` + Vista 1 y 3)

### `POST /api/partner-applications`
Registra una nueva postulación desde `caja.eddux.dev`.
- **Body (`application/json`):**
  ```json
  {
    "nombreComercial": "Pollería El Sabroso",
    "rubro": "Pollería",
    "tipoDocumento": "RUC",
    "numeroDocumento": "10456789012",
    "nombreTitular": "María Mendoza Ríos",
    "distrito": "Trujillo (Cercado)",
    "direccion": "Av. Larco 842, frente al parque",
    "aforoEstimado": "31-60",
    "tieneInternetPropio": true,
    "telefono": "987654321",
    "correo": "contacto@elsabroso.pe",
    "autorizaContactoComercial": true
  }
  ```
- **Respuesta (`201 Created`):** Registro guardado con `id`, `codigoSolicitud` (`CT-ALI-XXXX`), `estado: "PENDIENTE"`, `fechaRegistro`.

### `GET /api/partner-applications`
Lista todas las solicitudes ordenadas por `fechaRegistro DESC`.
- **Query params opcionales:** `estado` (`PENDIENTE` | `APROBADO` | `RECHAZADO`), `distrito`.

### `GET /api/partner-applications/stats`
Resumen de solicitudes: `{ total, conInternetPropio, sinInternetPropio, porEstado, porDistrito, porRubro }`.

### `PATCH /api/partner-applications/:id/status`
Cambia el estado de una solicitud desde el panel de Caja Trujillo (Vista 3).
- **Body:** `{ "estado": "APROBADO" }` (`PENDIENTE` | `APROBADO` | `RECHAZADO`).

---

## 6. Reglas de Compliance para mostrar en la UI (Ley N° 29733)

- Si `consentimientoFinesAdicionales === false` (o `revocacionSolicitada === true`), los campos `segmentoRiesgoInterno` y `margenEstimadoSoles` llegan como **`null`** intencionalmente: mostrar etiqueta *"Sin consentimiento — sin cruce RCC"* para evidenciar cumplimiento legal ante el jurado.
- Mostrar siempre el botón/acción de **Revocar consentimiento** (`PATCH /api/wifi-sessions/:id/revoke`) en el listado de eventos/leads.
- Etiquetar los puntajes/segmentos como **"Prioridad de oportunidad comercial"** (nunca como aprobación o rechazo crediticio automático).
