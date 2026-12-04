import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Hotspot, type HotspotType } from '../hotspots/hotspot.entity';
import { PartnerApplication } from '../partner-applications/partner-application.entity';
import { type RiskSegment, WifiSession } from '../wifi-sessions/wifi-session.entity';
import {
  SAMPLE_FIRST_NAMES,
  SAMPLE_LAST_NAMES,
  SEED_HOTSPOTS,
} from './analytics.seed';

function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

@Injectable()
export class AnalyticsService implements OnModuleInit {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    @InjectRepository(Hotspot)
    private readonly hotspotRepo: Repository<Hotspot>,
    @InjectRepository(WifiSession)
    private readonly sessionRepo: Repository<WifiSession>,
    @InjectRepository(PartnerApplication)
    private readonly partnerRepo: Repository<PartnerApplication>,
  ) {}

  async onModuleInit() {
    await this.seedIfEmpty();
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
        const ts = new Date(now - daysAgo * 86_400_000 - (20 - hourOffset) * 3_600_000 - Math.floor(rand() * 3_600_000));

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
