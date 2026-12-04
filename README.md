# VETA — Wi-Fi Aliado de Caja Trujillo

Propuesta del **Equipo Sardinas** para el Cajathon 2026 de Caja Trujillo, Eje 2: *Encontrar oportunidades donde otros no ven clientes*.

VETA usa el wifi gratuito como un canal propio de Caja Trujillo para captar, con consentimiento, a clientes de la economía informal en mercados de abastos y restaurantes aliados.

![Landing de Restaurantes Aliados](docs/screenshots/restaurantes-landing.jpg)

## El problema

Caja Trujillo ya tiene el DNI, el historial en el sistema financiero y la segmentación de riesgo de la mayoría de personas. Lo que le falta es:

- **El consentimiento previo** para usar esos datos con fines comerciales.
- **La ubicación de los negocios informales**, que no aparecen en SUNAT ni en Google Maps.

Hoy la prospección depende de referidos y de la experiencia de los asesores. Las listas que se compran a centrales privadas también las compran las demás entidades.

## La solución

La persona se conecta a la red **Caja Trujillo Gratis** y obtiene 2 horas de internet a cambio de un registro simple: DNI y fecha de nacimiento validados contra RENIEC, más una casilla opcional de consentimiento para fines adicionales. Con ese consentimiento, Inteligencia de Negocios cruza al prospecto con la base interna y entrega a los asesores contactos calificados.

| Frente | Público | Mecánica |
| --- | --- | --- |
| Mercados de abastos | Comerciantes y trabajadores con jornadas de 8 a 10 horas | Wifi por 2 horas con portal cautivo. El acceso ilimitado se obtiene al registrarse en la app de Caja Trujillo. |
| Restaurantes aliados | Dueños de restaurantes, pollerías y juguerías, y sus clientes | El local se afilia por web. Recibe un router con red separada que protege su POS, y la Caja subvenciona el 70 % de su internet. |

La infraestructura la opera un partner telco, para que Caja Trujillo no actúe como proveedor de internet.

### Recorrido

1. La persona se conecta a la red y se abre el portal con la marca de la Caja.
2. Ingresa su DNI y su fecha de nacimiento. El sistema valida que coincidan y obtiene su nombre oficial, así que no tiene que escribirlo.
3. Acepta los Términos y Condiciones y decide si autoriza fines adicionales. Esa casilla es opcional y está desmarcada por defecto.
4. Navega 2 horas. La sesión queda registrada con fecha, hora y punto de acceso.
5. Si autorizó, el registro aparece en el panel como prospecto, ordenado por margen estimado y asignado a la agencia más cercana dentro de la política de atención de 2 horas de trayecto.
6. El asesor decide la visita. La evaluación de crédito sigue el proceso normal de la Caja.

Un registro es una oportunidad comercial, no una aprobación de crédito.

## Capturas

<table>
  <tr>
    <td width="30%" valign="top">
      <img src="docs/screenshots/portal-cautivo.png" alt="Portal cautivo" width="100%">
      <p align="center"><b>Portal cautivo</b><br>Registro para usar el wifi</p>
    </td>
    <td width="70%" valign="top">
      <img src="docs/screenshots/restaurantes-afiliacion.png" alt="Afiliación de restaurantes" width="100%">
      <p align="center"><b>Afiliación de restaurantes</b><br>Postulación en 3 pasos</p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/screenshots/panel-caja.png" alt="Acceso al panel interno" width="480">
      <p align="center"><b>Panel de Caja Trujillo</b><br>Acceso para colaboradores</p>
    </td>
  </tr>
</table>

## Componentes

| Componente | Carpeta | Descripción |
| --- | --- | --- |
| Portal cautivo | [`web-user-mockup/`](web-user-mockup/) | Registro e ingreso rápido del usuario del wifi |
| Punto de acceso | [`captive-portal/`](captive-portal/) | Red abierta, redirección al portal y corte de sesión a las 2 horas, sobre Linux |
| Restaurantes aliados y panel | [`web-restaurant-partners/`](web-restaurant-partners/) | Landing, afiliación en `/afiliacion` y panel interno en `/acceso` |
| API | [`backend/`](backend/) | Sesiones wifi, prospectos, revocación, afiliaciones y analítica |
| Datos | [`data/`](data/) | Scripts y datasets de mercados, restaurantes, agencias y límites del INEI |

El panel tiene tres vistas:

1. **Exploración nacional:** mercados, restaurantes y las 111 agencias de la Caja, con cobertura de 2 horas y oportunidad neta (negocios menos clientes actuales).
2. **Analítica VETA:** registros, consentimientos y recurrencia por punto de acceso.
3. **Operación en vivo:** usuarios conectados ahora, feed de registros y prospectos listos para asesores.

### Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | Astro 5, Svelte 5, Tailwind CSS 4, MapLibre GL y Leaflet |
| Backend | NestJS 11 y PostgreSQL 16 |
| Archivos estáticos | Cloudflare R2, solo para datos geográficos y marca |
| Punto de acceso | Linux con dnsmasq, nftables, wpa_supplicant y Node.js |
| Equipos de referencia | MikroTik hAP lite (restaurante); MikroTik hEX con 6 antenas TP-Link EAP110-Outdoor (mercado) |

Despliegue de la demo:

| Servicio | URL |
| --- | --- |
| Restaurantes aliados | https://caja.eddux.dev |
| Panel | https://caja-panel.eddux.dev |
| API | https://caja-api.eddux.dev/api |
| CDN | https://caja-cdn.eddux.dev |

El detalle de endpoints y del CDN está en [`docs/API_AND_CDN.md`](docs/API_AND_CDN.md).

## Cómo ejecutarlo

Requisitos: Node.js 22, pnpm y Docker. El punto de acceso necesita Linux con una tarjeta wifi que soporte modo AP.

**API y base de datos**

```bash
docker compose up -d
```

Para desarrollo local sin Docker, copiar `backend/.env.example` a `backend/.env`, levantar PostgreSQL y ejecutar:

```bash
cd backend
npm install
npm run start:dev
```

**Restaurantes aliados y panel** (http://localhost:4322)

```bash
cd web-restaurant-partners
cp .env.example .env
pnpm install
pnpm dev
```

**Portal cautivo** (http://localhost:4321)

```bash
cd web-user-mockup
pnpm install
pnpm dev
```

**Punto de acceso real**

```bash
cd web-user-mockup && pnpm build && cd ..
cp captive-portal/.env.example captive-portal/.env   # token de Factiliza para validar el DNI
sudo ./captive-portal/start.sh                       # detecta la interfaz con internet
sudo ./captive-portal/stop.sh
```

## Datos

| Fuente | Uso |
| --- | --- |
| [CENAMA 2016 (INEI y PRODUCE)](https://www.datosabiertos.gob.pe/dataset/censo-nacional-de-mercado-de-abastos-cenama-2016-ministerio-de-la-producci%C3%B3n-produce) | Mercados de abastos: 99 mercados y 13,343 puestos activos en la provincia de Trujillo |
| OpenStreetMap (Overpass API) | 2,069 mercados y 16,742 restaurantes geolocalizados en el Perú |
| Portal de Caja Trujillo | 111 agencias en 21 departamentos |
| INEI | Límites de departamentos, provincias y distritos |
| Datos internos de Caja Trujillo | Sintéticos en la demo: clientes actuales, segmentos de riesgo y márgenes |

Los scripts para regenerar los datasets están en `data/`: `fetch_osm_peru.py`, `fetch_agencias_cajatrujillo.py`, `build_cdn_assets.py` y `upload_r2.py`.

## Modelo financiero

Fase inicial de 50 restaurantes y 3 zonas de mercado, en el escenario base:

| Concepto | Valor |
| --- | --- |
| Inversión inicial | S/ 31,371 |
| Costo del año 1 | S/ 110,931 |
| Créditos al año | 437 |
| ROI año 1 / año 2 | 294 % / 449 % |
| Margen mínimo por crédito para no perder el año 1 | S/ 254 |

Supuestos: 20 registros al mes por restaurante y 100 por zona de mercado; 70 % de registrados no es cliente; 4 % saca un crédito; margen neto de S/ 1,000 por crédito al año. **Caja Trujillo no ha confirmado estos supuestos.** Con un margen de S/ 600, el ROI del año 1 baja a 136 %.

El sustento, las fuentes y la sensibilidad están en [`docs/VETA_Metricas_ROI.md`](docs/VETA_Metricas_ROI.md) y [`docs/ROI.xlsx`](docs/ROI.xlsx).

## Datos personales

El diseño sigue la Ley N° 29733 y su reglamento (D.S. N° 016-2024-JUS):

- Consentimiento libre, previo, expreso, informado e inequívoco, con casillas desmarcadas por defecto.
- El acceso al wifi no depende de autorizar fines adicionales.
- La ubicación registrada es solo la del punto de acceso; los mapas muestran datos agregados.
- Revocación en un clic (`PATCH /api/wifi-sessions/:id/revoke`).
- El almacenamiento público de R2 nunca guarda datos de usuarios.

Los textos legales de este repositorio son material de trabajo y no constituyen una opinión legal.

## Estructura

```text
.
├── backend/                  API NestJS
├── captive-portal/           Punto de acceso Linux
├── data/                     Datasets y scripts de datos
├── docs/
│   ├── API_AND_CDN.md        Endpoints y archivos del CDN
│   ├── VETA_Metricas_ROI.md  Cifras, costos y ROI
│   ├── ROI.xlsx              Modelo financiero editable
│   ├── VETA_Benchmarking.md  Referentes y política de datos
│   ├── MEJORAS_PENDIENTES.md Próximos cambios
│   ├── TyC/                  Términos y política de privacidad
│   ├── mentorias/            Transcripciones de mentorías
│   └── screenshots/
├── web-restaurant-partners/  Restaurantes aliados y panel
├── web-user-mockup/          Portal cautivo
├── AGENTS.md                 Contexto y reglas para asistentes de código
└── docker-compose.yml
```

## Equipo

Equipo Sardinas · Cajathon 2026 · Caja Trujillo
