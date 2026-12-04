import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExistingClient } from '../existing-clients/existing-client.entity';
import { Hotspot, type HotspotType } from '../hotspots/hotspot.entity';
import { PartnerApplication } from '../partner-applications/partner-application.entity';
import { type RiskSegment, WifiSession } from '../wifi-sessions/wifi-session.entity';
import {
  SAMPLE_FIRST_NAMES,
  SAMPLE_LAST_NAMES,
  SEED_HOTSPOTS,
  UPAO_DEMO_HOTSPOT,
} from './analytics.seed';

// Simulación de minutos reales conectados por sesión (el portal solo guarda la ventana
// autorizada de 2 h u 8 h). Mercados: jornadas largas; restaurantes: lo que dura la comida.
function simulateMinutosConectados(sessionId: string, tipo: string, appRegistrado: boolean): number {
  const hash = sessionId.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 100_003, 17);
  const r = (hash % 1000) / 1000;
  if (tipo === 'MERCADO') {
    return Math.round(appRegistrado ? 90 + r * 150 : 35 + r * 85);
  }
  return Math.round(18 + r * 47);
}

// Simulación del cruce con el core de Caja Trujillo: indica si el DNI ya tiene
// productos vigentes. Solo se consulta para usuarios con consentimiento activo (Ley N° 29733).
function simulateProductosVigentes(dni: string): boolean {
  const hash = dni.split('').reduce((acc, ch) => (acc * 37 + ch.charCodeAt(0)) % 1000, 11);
  return hash % 100 < 34;
}

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

const EXISTING_CLIENT_HUBS = [
  { agencia: 'Sede Institucional', departamento: 'LA LIBERTAD', lat: -8.112123, lon: -79.02803, count: 68, spread: 0.032 },
  { agencia: 'Agencia La Hermelinda', departamento: 'LA LIBERTAD', lat: -8.0958, lon: -79.0193, count: 44, spread: 0.022 },
  { agencia: 'Agencia Chepén', departamento: 'LA LIBERTAD', lat: -7.2266, lon: -79.4292, count: 16, spread: 0.022 },
  { agencia: 'Agencia Chiclayo', departamento: 'LAMBAYEQUE', lat: -6.773076, lon: -79.838537, count: 42, spread: 0.032 },
  { agencia: 'Agencia Piura', departamento: 'PIURA', lat: -5.195301, lon: -80.625953, count: 36, spread: 0.032 },
  { agencia: 'Agencia Chimbote', departamento: 'ANCASH', lat: -9.0745, lon: -78.5936, count: 28, spread: 0.026 },
  { agencia: 'Agencia Cajamarca', departamento: 'CAJAMARCA', lat: -7.165421, lon: -78.496649, count: 24, spread: 0.024 },
  { agencia: 'Agencia San Isidro', departamento: 'LIMA', lat: -12.092265, lon: -77.027206, count: 28, spread: 0.04 },
  { agencia: 'Agencia Los Olivos', departamento: 'LIMA', lat: -11.9767, lon: -77.0715, count: 24, spread: 0.035 },
  { agencia: 'Agencia Tarapoto', departamento: 'SAN MARTIN', lat: -6.487215, lon: -76.359728, count: 8, spread: 0.018 },
  { agencia: 'Agencia Yurimaguas', departamento: 'LORETO', lat: -5.894358, lon: -76.105379, count: 6, spread: 0.014 },
];

const CLIENT_RUBROS = [
  'Restaurante / Menú',
  'Pollería',
  'Cevichería',
  'Puesto de abarrotes',
  'Juguería / Sanguchería',
  'Distribuidora mercado',
  'Chifa / Comida criolla',
  'Panadería y cafetería',
];

const LIVE_TTL_MS = 15_000;

export interface LivePresencePayload {
  hotspotCodigo: string;
  online: boolean;
  activeConnections: number;
  clients?: Array<{ ip: string; nombre?: string }>;
}

interface LiveHotspotState {
  hotspotCodigo: string;
  departamento: string | null;
  tipo: HotspotType | null;
  online: boolean;
  activeConnections: number;
  clients: Array<{ ip: string; nombre?: string }>;
  lastSeenMs: number;
}

@Injectable()
export class AnalyticsService implements OnModuleInit {
  private readonly logger = new Logger(AnalyticsService.name);
  private readonly livePresenceMap = new Map<string, LiveHotspotState>();

  constructor(
    @InjectRepository(Hotspot)
    private readonly hotspotRepo: Repository<Hotspot>,
    @InjectRepository(WifiSession)
    private readonly sessionRepo: Repository<WifiSession>,
    @InjectRepository(PartnerApplication)
    private readonly partnerRepo: Repository<PartnerApplication>,
    @InjectRepository(ExistingClient)
    private readonly existingClientRepo: Repository<ExistingClient>,
  ) {}

  async reportLivePresence(payload: LivePresencePayload) {
    const code = (payload.hotspotCodigo || 'HS-TRU-HERM-01').trim();
    const online = Boolean(payload.online);
    const active = online ? Math.max(0, Math.floor(Number(payload.activeConnections) || 0)) : 0;

    let existing = this.livePresenceMap.get(code);
    let departamento = existing?.departamento ?? null;
    let tipo = existing?.tipo ?? null;
    if (!departamento || !tipo) {
      const hs = await this.hotspotRepo.findOneBy({ codigo: code });
      if (hs) {
        departamento = hs.departamento;
        tipo = hs.tipo;
      }
    }

    this.livePresenceMap.set(code, {
      hotspotCodigo: code,
      departamento,
      tipo,
      online,
      activeConnections: active,
      clients: online && Array.isArray(payload.clients) ? payload.clients : [],
      lastSeenMs: Date.now(),
    });

    return this.getLivePresence();
  }

  getLivePresence(filters?: { departamento?: string; tipo?: HotspotType }) {
    const now = Date.now();
    const hotspots: Array<{
      hotspotCodigo: string;
      departamento: string | null;
      tipo: HotspotType | null;
      online: boolean;
      activeConnections: number;
      clients: Array<{ ip: string; nombre?: string }>;
      lastSeen: string;
    }> = [];

    let totalConectadosAhora = 0;
    let hotspotsOnline = 0;

    for (const state of this.livePresenceMap.values()) {
      if (
        filters?.departamento &&
        state.departamento &&
        state.departamento.toUpperCase() !== filters.departamento.toUpperCase()
      ) {
        continue;
      }
      if (filters?.tipo && state.tipo && state.tipo !== filters.tipo) {
        continue;
      }

      const isFresh = now - state.lastSeenMs <= LIVE_TTL_MS;
      const online = state.online && isFresh;
      const activeConnections = online ? state.activeConnections : 0;

      if (online) hotspotsOnline += 1;
      totalConectadosAhora += activeConnections;

      hotspots.push({
        hotspotCodigo: state.hotspotCodigo,
        departamento: state.departamento,
        tipo: state.tipo,
        online,
        activeConnections,
        clients: online ? state.clients : [],
        lastSeen: new Date(state.lastSeenMs).toISOString(),
      });
    }

    return {
      totalConectadosAhora,
      hotspotsOnline,
      ttlSegundos: LIVE_TTL_MS / 1000,
      hotspots,
      timestamp: new Date(now).toISOString(),
    };
  }

  async onModuleInit() {
    await this.seedIfEmpty();
    await this.ensureDemoHotspot();
    await this.seedExistingClientsIfEmpty();
  }

  async ensureDemoHotspot() {
    const exists = await this.hotspotRepo.findOneBy({ codigo: UPAO_DEMO_HOTSPOT.codigo });
    if (!exists) {
      await this.hotspotRepo.save(
        this.hotspotRepo.create({
          codigo: UPAO_DEMO_HOTSPOT.codigo,
          nombre: UPAO_DEMO_HOTSPOT.nombre,
          tipo: UPAO_DEMO_HOTSPOT.tipo,
          departamento: UPAO_DEMO_HOTSPOT.departamento,
          provincia: UPAO_DEMO_HOTSPOT.provincia,
          distrito: UPAO_DEMO_HOTSPOT.distrito,
          ubigeo: UPAO_DEMO_HOTSPOT.ubigeo,
          lat: UPAO_DEMO_HOTSPOT.lat,
          lon: UPAO_DEMO_HOTSPOT.lon,
          partnerTelco: UPAO_DEMO_HOTSPOT.partnerTelco,
          activo: true,
        }),
      );
      this.logger.log(`Hotspot demo creado: ${UPAO_DEMO_HOTSPOT.codigo} (${UPAO_DEMO_HOTSPOT.nombre})`);
    }
  }

  async seedExistingClientsIfEmpty() {
    const existingCount = await this.existingClientRepo.count();
    if (existingCount > 0) {
      return { seeded: false, total: existingCount };
    }

    const rand = seededRandom(20261205);
    const batch: ExistingClient[] = [];
    let seq = 1;

    for (const hub of EXISTING_CLIENT_HUBS) {
      for (let i = 0; i < hub.count; i++) {
        // Gaussian-like jitter around agency commercial core
        const angle = rand() * Math.PI * 2;
        const radius = Math.pow(rand(), 0.72) * hub.spread;
        const latNegocio = Number((hub.lat + Math.sin(angle) * radius).toFixed(6));
        const lonNegocio = Number((hub.lon + Math.cos(angle) * radius).toFixed(6));
        const latDomicilio = Number((latNegocio + (rand() - 0.5) * 0.018).toFixed(6));
        const lonDomicilio = Number((lonNegocio + (rand() - 0.5) * 0.018).toFixed(6));

        const rubro = CLIENT_RUBROS[Math.floor(rand() * CLIENT_RUBROS.length)];
        const fn = SAMPLE_FIRST_NAMES[Math.floor(rand() * SAMPLE_FIRST_NAMES.length)];
        const ln = SAMPLE_LAST_NAMES[Math.floor(rand() * SAMPLE_LAST_NAMES.length)];
        const segRoll = rand();
        const segmentoRiesgo: 'AAA' | 'AA' | 'A' | 'B' =
          segRoll < 0.28 ? 'AAA' : segRoll < 0.6 ? 'AA' : segRoll < 0.86 ? 'A' : 'B';

        batch.push(
          this.existingClientRepo.create({
            codigoCliente: `CT-CLI-${String(seq).padStart(5, '0')}`,
            dni: String(18000000 + seq * 317 + Math.floor(rand() * 90)).slice(0, 8),
            nombreNegocio: `${rubro.split(' / ')[0]} ${fn} ${ln}`,
            rubro,
            latNegocio,
            lonNegocio,
            latDomicilio,
            lonDomicilio,
            agenciaAsignada: hub.agencia,
            departamento: hub.departamento,
            segmentoRiesgo,
          }),
        );
        seq++;
      }
    }

    await this.existingClientRepo.save(batch, { chunk: 100 });
    this.logger.log(`Seed completado: ${batch.length} clientes actuales simulados (SQL unidad de negocio).`);
    return { seeded: true, total: batch.length };
  }

  async getExistingClientsGeoJson(departamento?: string) {
    await this.seedExistingClientsIfEmpty();

    const qb = this.existingClientRepo.createQueryBuilder('c');
    if (departamento) {
      qb.where('UPPER(c.departamento) = UPPER(:dep)', { dep: departamento });
    }
    const clients = await qb.getMany();

    const porDepartamento: Record<string, number> = {};
    for (const c of clients) {
      porDepartamento[c.departamento] = (porDepartamento[c.departamento] || 0) + 1;
    }

    return {
      simulado: true,
      fuente: 'Base interna simulada Caja Trujillo (SQL unidad de negocio)',
      total: clients.length,
      porDepartamento,
      geojson: {
        type: 'FeatureCollection' as const,
        features: clients.map((c) => ({
          type: 'Feature' as const,
          properties: {
            codigo: c.codigoCliente,
            nombre: c.nombreNegocio,
            rubro: c.rubro,
            agencia: c.agenciaAsignada,
            departamento: c.departamento,
            segmento: c.segmentoRiesgo,
          },
          geometry: {
            type: 'Point' as const,
            coordinates: [c.lonNegocio, c.latNegocio] as [number, number],
          },
        })),
      },
    };
  }

  async seedIfEmpty(force = false) {
    const existingHotspots = await this.hotspotRepo.count();
    if (existingHotspots > 0 && !force) {
      return { seeded: false, hotspots: existingHotspots };
    }

    const hotspots: Hotspot[] = [];
    for (const def of SEED_HOTSPOTS) {
      let hs = await this.hotspotRepo.findOneBy({ codigo: def.codigo });
      if (!hs) {
        hs = await this.hotspotRepo.save(
          this.hotspotRepo.create({
            codigo: def.codigo,
            nombre: def.nombre,
            tipo: def.tipo,
            departamento: def.departamento,
            provincia: def.provincia,
            distrito: def.distrito,
            ubigeo: def.ubigeo,
            lat: def.lat,
            lon: def.lon,
            partnerTelco: def.partnerTelco,
            activo: true,
          }),
        );
      }
      hotspots.push(hs);
    }

    const existingSessions = await this.sessionRepo.count();
    if (existingSessions > 0 && !force) {
      return { seeded: false, hotspots: hotspots.length, sessions: existingSessions };
    }

    // Genera ~520 sesiones históricas realistas de los últimos 30 días
    const rand = seededRandom(20261204);
    const now = Date.now();
    const weightMap = new Map(SEED_HOTSPOTS.map((h) => [h.codigo, h.pesoTrafico]));
    const totalWeight = SEED_HOTSPOTS.reduce((acc, h) => acc + h.pesoTrafico, 0);

    // Pool de 185 personas/DNIs (muchas recurrentes en mercados)
    const people = Array.from({ length: 185 }, (_, i) => {
      const fn = SAMPLE_FIRST_NAMES[Math.floor(rand() * SAMPLE_FIRST_NAMES.length)];
      const ln1 = SAMPLE_LAST_NAMES[Math.floor(rand() * SAMPLE_LAST_NAMES.length)];
      const ln2 = SAMPLE_LAST_NAMES[Math.floor(rand() * SAMPLE_LAST_NAMES.length)];
      const dni = String(40120000 + i * 173 + Math.floor(rand() * 90)).slice(0, 8);
      const year = 1968 + Math.floor(rand() * 34);
      const month = String(1 + Math.floor(rand() * 12)).padStart(2, '0');
      const day = String(1 + Math.floor(rand() * 28)).padStart(2, '0');

      // Asigna un hotspot principal ponderado por tráfico
      let roll = rand() * totalWeight;
      let homeHotspot = hotspots[0];
      for (const h of hotspots) {
        roll -= weightMap.get(h.codigo) || 5;
        if (roll <= 0) {
          homeHotspot = h;
          break;
        }
      }

      const isMarket = homeHotspot.tipo === 'MERCADO';
      // En mercados hay mayor consentimiento y recurrencia por jornadas de 8-10h
      const consent = rand() < (isMarket ? 0.68 : 0.56);
      const appRegistered = consent && rand() < (isMarket ? 0.34 : 0.14);

      const segRoll = rand();
      let segmento: RiskSegment | null = null;
      let margen: number | null = null;
      if (consent) {
        if (segRoll < 0.2) {
          segmento = 'AAA';
          margen = 1750 + Math.floor(rand() * 450);
        } else if (segRoll < 0.46) {
          segmento = 'AA';
          margen = 1250 + Math.floor(rand() * 350);
        } else if (segRoll < 0.72) {
          segmento = 'A';
          margen = 850 + Math.floor(rand() * 300);
        } else if (segRoll < 0.87) {
          segmento = 'B';
          margen = 450 + Math.floor(rand() * 220);
        } else if (segRoll < 0.94) {
          segmento = 'C';
          margen = 180 + Math.floor(rand() * 140);
        } else {
          segmento = 'SIN_HISTORIAL';
          margen = 600 + Math.floor(rand() * 200);
        }
      }

      return {
        dni,
        nombre: `${fn} ${ln1} ${ln2}`,
        fechaNacimiento: `${year}-${month}-${day}`,
        homeHotspot,
        consent,
        appRegistered,
        segmento,
        margen,
        visits: isMarket ? 1 + Math.floor(rand() * 5) : 1 + Math.floor(rand() * 2),
      };
    });

    const batch: WifiSession[] = [];
    for (const p of people) {
      for (let v = 0; v < p.visits; v++) {
        // Distribución sesgada ligeramente hacia los días más recientes (crecimiento orgánico)
        const daysAgo = Math.floor(Math.pow(rand(), 1.25) * 29);
        const hourOffset = 7 + Math.floor(rand() * 13); // 7am - 8pm
        // Se resta 9 h para que ninguna sesión de semilla figure como conectada ahora.
        const ts = new Date(now - 9 * 3_600_000 - daysAgo * 86_400_000 - (20 - hourOffset) * 3_600_000 - Math.floor(rand() * 3_600_000));

        batch.push(
          this.sessionRepo.create({
            hotspotId: p.homeHotspot.id,
            dni: p.dni,
            nombre: p.nombre,
            fechaNacimiento: p.fechaNacimiento,
            reniecValidado: true,
            aceptoTerminos: true,
            consentimientoFinesAdicionales: p.consent,
            revocacionSolicitada: false,
            esRecurrente: p.visits >= 2,
            appCajaTrujilloRegistrado: p.appRegistered,
            duracionMinutos: p.appRegistered ? 480 : 120,
            segmentoRiesgoInterno: p.segmento,
            margenEstimadoSoles: p.margen,
            createdAt: ts,
          }),
        );
      }
    }

    await this.sessionRepo.save(batch, { chunk: 100 });
    this.logger.log(`Seed completado: ${hotspots.length} hotspots y ${batch.length} sesiones históricas.`);
    return { seeded: true, hotspots: hotspots.length, sessions: batch.length };
  }

  async listHotspots() {
    return this.hotspotRepo.find({ order: { departamento: 'ASC', nombre: 'ASC' } });
  }

  async getOverview(filters: {
    days?: number;
    departamento?: string;
    tipo?: HotspotType;
  }) {
    const days = Math.min(Math.max(Number(filters.days) || 30, 1), 90);
    const since = new Date(Date.now() - days * 86_400_000);

    const qb = this.sessionRepo
      .createQueryBuilder('s')
      .innerJoinAndSelect('s.hotspot', 'h')
      .where('s.createdAt >= :since', { since });

    if (filters.departamento) {
      qb.andWhere('UPPER(h.departamento) = UPPER(:dep)', { dep: filters.departamento });
    }
    if (filters.tipo) {
      qb.andWhere('h.tipo = :tipo', { tipo: filters.tipo });
    }

    const sessions = await qb.orderBy('s.createdAt', 'ASC').getMany();

    // Usuarios conectados ahora en tiempo real (reportados por el hotspot vía heartbeat con TTL de 15s).
    const nowMs = Date.now();
    const livePresence = this.getLivePresence({
      departamento: filters.departamento,
      tipo: filters.tipo,
    });

    // Minutos conectados por usuario y día (para el dwell time).
    const minutosPorDia = new Map<string, Map<string, number>>();

    const uniqueDnis = new Set<string>();
    const consentDnis = new Set<string>();
    const recurrentDnis = new Set<string>();
    const appDnis = new Set<string>();
    const qualifiedLeadsDnis = new Set<string>();
    let totalMargenPotencial = 0;

    const byDayMap = new Map<
      string,
      { fecha: string; sesiones: number; consentimientos: number; nuevosDnis: Set<string> }
    >();
    const seenOverall = new Set<string>();

    const byHotspotMap = new Map<
      string,
      {
        hotspot: Hotspot;
        sesiones: number;
        dnis: Set<string>;
        consentimientos: number;
        recurrentes: number;
        appRegistrados: number;
        margenEstimado: number;
      }
    >();

    const byDepMap = new Map<
      string,
      { departamento: string; sesiones: number; dnis: Set<string>; consentimientos: number }
    >();

    const byTipo: Record<string, { sesiones: number; consentimientos: number }> = {
      MERCADO: { sesiones: 0, consentimientos: 0 },
      RESTAURANTE: { sesiones: 0, consentimientos: 0 },
    };

    const byRisk: Record<string, number> = {
      AAA: 0,
      AA: 0,
      A: 0,
      B: 0,
      C: 0,
      SIN_HISTORIAL: 0,
    };

    for (const s of sessions) {
      const h = s.hotspot;
      const dayKey = s.createdAt.toISOString().slice(0, 10);

      uniqueDnis.add(s.dni);

      const startMs = s.createdAt.getTime();
      const minutos = Math.max(
        0,
        Math.min(
          simulateMinutosConectados(s.id, h.tipo, s.appCajaTrujilloRegistrado),
          Math.floor((nowMs - startMs) / 60_000),
        ),
      );
      let usersOfDay = minutosPorDia.get(dayKey);
      if (!usersOfDay) {
        usersOfDay = new Map();
        minutosPorDia.set(dayKey, usersOfDay);
      }
      usersOfDay.set(s.dni, (usersOfDay.get(s.dni) || 0) + minutos);
      if (s.consentimientoFinesAdicionales && !s.revocacionSolicitada) {
        if (!consentDnis.has(s.dni)) {
          consentDnis.add(s.dni);
          if (s.segmentoRiesgoInterno && s.segmentoRiesgoInterno in byRisk) {
            byRisk[s.segmentoRiesgoInterno] += 1;
          }
          if (
            s.segmentoRiesgoInterno === 'AAA' ||
            s.segmentoRiesgoInterno === 'AA' ||
            s.segmentoRiesgoInterno === 'A'
          ) {
            qualifiedLeadsDnis.add(s.dni);
            totalMargenPotencial += s.margenEstimadoSoles || 0;
          }
        }
      }
      if (s.esRecurrente) recurrentDnis.add(s.dni);
      if (s.appCajaTrujilloRegistrado) appDnis.add(s.dni);

      // Serie diaria
      let dayEntry = byDayMap.get(dayKey);
      if (!dayEntry) {
        dayEntry = { fecha: dayKey, sesiones: 0, consentimientos: 0, nuevosDnis: new Set() };
        byDayMap.set(dayKey, dayEntry);
      }
      dayEntry.sesiones += 1;
      if (s.consentimientoFinesAdicionales) dayEntry.consentimientos += 1;
      if (!seenOverall.has(s.dni)) {
        seenOverall.add(s.dni);
        dayEntry.nuevosDnis.add(s.dni);
      }

      // Por hotspot
      let hsEntry = byHotspotMap.get(h.id);
      if (!hsEntry) {
        hsEntry = {
          hotspot: h,
          sesiones: 0,
          dnis: new Set(),
          consentimientos: 0,
          recurrentes: 0,
          appRegistrados: 0,
          margenEstimado: 0,
        };
        byHotspotMap.set(h.id, hsEntry);
      }
      hsEntry.sesiones += 1;
      hsEntry.dnis.add(s.dni);
      if (s.consentimientoFinesAdicionales) {
        hsEntry.consentimientos += 1;
        hsEntry.margenEstimado += s.margenEstimadoSoles || 0;
      }
      if (s.esRecurrente) hsEntry.recurrentes += 1;
      if (s.appCajaTrujilloRegistrado) hsEntry.appRegistrados += 1;

      // Por departamento
      let depEntry = byDepMap.get(h.departamento);
      if (!depEntry) {
        depEntry = { departamento: h.departamento, sesiones: 0, dnis: new Set(), consentimientos: 0 };
        byDepMap.set(h.departamento, depEntry);
      }
      depEntry.sesiones += 1;
      depEntry.dnis.add(s.dni);
      if (s.consentimientoFinesAdicionales) depEntry.consentimientos += 1;

      // Por tipo
      if (!byTipo[h.tipo]) byTipo[h.tipo] = { sesiones: 0, consentimientos: 0 };
      byTipo[h.tipo].sesiones += 1;
      if (s.consentimientoFinesAdicionales) byTipo[h.tipo].consentimientos += 1;
    }

    const totalHotspotsActivos = await this.hotspotRepo.count({ where: { activo: true } });
    const totalSolicitudesRestaurantes = await this.partnerRepo.count();

    const porDia = Array.from(byDayMap.values()).map((d) => ({
      fecha: d.fecha,
      sesiones: d.sesiones,
      consentimientos: d.consentimientos,
      nuevosUsuarios: d.nuevosDnis.size,
    }));

    const topHotspots = Array.from(byHotspotMap.values())
      .map((e) => ({
        codigo: e.hotspot.codigo,
        nombre: e.hotspot.nombre,
        tipo: e.hotspot.tipo,
        departamento: e.hotspot.departamento,
        distrito: e.hotspot.distrito,
        lat: e.hotspot.lat,
        lon: e.hotspot.lon,
        sesiones: e.sesiones,
        usuariosUnicos: e.dnis.size,
        consentimientos: e.consentimientos,
        tasaConsentimientoPct: e.sesiones ? Math.round((e.consentimientos / e.sesiones) * 100) : 0,
        tasaRecurrenciaPct: e.sesiones ? Math.round((e.recurrentes / e.sesiones) * 100) : 0,
        appRegistrados: e.appRegistrados,
      }))
      .sort((a, b) => b.sesiones - a.sesiones);

    // GeoJSON listo para mapa de calor / burbujas en MapLibre GL
    const heatmap = {
      type: 'FeatureCollection' as const,
      features: topHotspots.map((h) => ({
        type: 'Feature' as const,
        properties: {
          codigo: h.codigo,
          nombre: h.nombre,
          tipo: h.tipo,
          departamento: h.departamento,
          distrito: h.distrito,
          sesiones: h.sesiones,
          usuariosUnicos: h.usuariosUnicos,
          consentimientos: h.consentimientos,
          tasaConsentimientoPct: h.tasaConsentimientoPct,
          tasaRecurrenciaPct: h.tasaRecurrenciaPct,
        },
        geometry: {
          type: 'Point' as const,
          coordinates: [h.lon, h.lat],
        },
      })),
    };

    const porDepartamento = Array.from(byDepMap.values())
      .map((d) => ({
        departamento: d.departamento,
        sesiones: d.sesiones,
        usuariosUnicos: d.dnis.size,
        consentimientos: d.consentimientos,
      }))
      .sort((a, b) => b.usuariosUnicos - a.usuariosUnicos);

    const totalUnicos = uniqueDnis.size;

    // % que no es cliente = usuarios con consentimiento activo sin productos vigentes / con consentimiento activo.
    let noClientes = 0;
    for (const dni of consentDnis) {
      if (!simulateProductosVigentes(dni)) noClientes += 1;
    }

    // Dwell time = promedio de los días de (minutos totales conectados / usuarios únicos del día).
    const dwellDiario = Array.from(minutosPorDia.values()).map((users) => {
      const total = Array.from(users.values()).reduce((acc, m) => acc + m, 0);
      return users.size ? total / users.size : 0;
    });
    const dwellTimePromedioMin = dwellDiario.length
      ? Math.round(dwellDiario.reduce((acc, v) => acc + v, 0) / dwellDiario.length)
      : 0;
    return {
      periodoDias: days,
      kpis: {
        totalSesiones: sessions.length,
        usuariosUnicos: totalUnicos,
        usuariosConConsentimiento: consentDnis.size,
        tasaConsentimientoPct: totalUnicos
          ? Math.round((consentDnis.size / totalUnicos) * 100)
          : 0,
        usuariosRecurrentes: recurrentDnis.size,
        tasaRecurrenciaPct: totalUnicos
          ? Math.round((recurrentDnis.size / totalUnicos) * 100)
          : 0,
        registradosAppCajaTrujillo: appDnis.size,
        prospectosCalificadosAAA_A: qualifiedLeadsDnis.size,
        margenPotencialEstimadoSoles: totalMargenPotencial,
        usuariosConectadosAhora: livePresence.totalConectadosAhora,
        hotspotsOnlineAhora: livePresence.hotspotsOnline,
        usuariosNoClientes: noClientes,
        porcentajeNoClientesPct: consentDnis.size
          ? Math.round((noClientes / consentDnis.size) * 100)
          : 0,
        dwellTimePromedioMin,
        hotspotsActivos: totalHotspotsActivos,
        solicitudesRestaurantesAliados: totalSolicitudesRestaurantes,
      },
      porDia,
      topHotspots,
      porDepartamento,
      porTipo: byTipo,
      porSegmentoRiesgo: byRisk,
      heatmap,
    };
  }
}
