import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Hotspot, type HotspotType } from '../hotspots/hotspot.entity';
import { CreateWifiSessionDto } from './dto/create-wifi-session.dto';
import { LoginWifiSessionDto } from './dto/login-wifi-session.dto';
import { type RiskSegment, WifiSession } from './wifi-session.entity';

const DEFAULT_HOTSPOT_CODE = process.env.DEFAULT_HOTSPOT_CODE || 'HS-TRU-HERM-01';

// Simulación determinística de cruce interno RCC/SBS (solo se ejecuta si hay consentimiento explícito)
function simulateInternalRccLookup(dni: string): {
  segmento: RiskSegment;
  margenEstimadoSoles: number;
} {
  const hash = dni.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7) % 100;
  if (hash < 18) return { segmento: 'AAA', margenEstimadoSoles: 1850 };
  if (hash < 42) return { segmento: 'AA', margenEstimadoSoles: 1420 };
  if (hash < 68) return { segmento: 'A', margenEstimadoSoles: 980 };
  if (hash < 84) return { segmento: 'B', margenEstimadoSoles: 560 };
  if (hash < 92) return { segmento: 'C', margenEstimadoSoles: 240 };
  return { segmento: 'SIN_HISTORIAL', margenEstimadoSoles: 650 };
}

@Injectable()
export class WifiSessionsService {
  constructor(
    @InjectRepository(WifiSession)
    private readonly sessionRepo: Repository<WifiSession>,
    @InjectRepository(Hotspot)
    private readonly hotspotRepo: Repository<Hotspot>,
  ) {}

  async create(dto: CreateWifiSessionDto): Promise<WifiSession> {
    const code = dto.hotspotCodigo || DEFAULT_HOTSPOT_CODE;
    let hotspot = await this.hotspotRepo.findOneBy({ codigo: code });
    if (!hotspot) {
      hotspot = await this.hotspotRepo.findOne({ where: { activo: true }, order: { createdAt: 'ASC' } });
    }
    if (!hotspot) {
      throw new NotFoundException('No hay hotspots activos configurados en el sistema');
    }

    const consentimiento = Boolean(
      dto.consentimientoFinesAdicionales ?? dto.publicidad ?? false,
    );

    const priorCount = await this.sessionRepo.count({
      where: { dni: dto.dni, hotspotId: hotspot.id },
    });
    const esRecurrente = priorCount >= 1;

    // Cumplimiento Ley N° 29733: solo cruzamos con RCC/riesgo interno si existe consentimiento explícito
    const rcc = consentimiento ? simulateInternalRccLookup(dto.dni) : null;

    const entity = this.sessionRepo.create({
      hotspotId: hotspot.id,
      dni: dto.dni.trim(),
      nombre: dto.nombre.trim(),
      fechaNacimiento: dto.fechaNacimiento?.trim() || null,
      reniecValidado: true,
      aceptoTerminos: dto.terminos ?? true,
      consentimientoFinesAdicionales: consentimiento,
      revocacionSolicitada: false,
      esRecurrente,
      appCajaTrujilloRegistrado: Boolean(dto.appCajaTrujilloRegistrado),
      duracionMinutos: dto.appCajaTrujilloRegistrado ? 480 : 120,
      segmentoRiesgoInterno: rcc ? rcc.segmento : null,
      margenEstimadoSoles: rcc ? rcc.margenEstimadoSoles : null,
    });

    const saved = await this.sessionRepo.save(entity);
    saved.hotspot = hotspot;
    return saved;
  }

  async checkByDni(dni: string) {
    const cleanDni = dni.trim();
    const last = await this.sessionRepo.findOne({
      where: { dni: cleanDni },
      order: { createdAt: 'DESC' },
    });

    if (!last) {
      return { registered: false, dni: cleanDni };
    }

    const totalVisitas = await this.sessionRepo.count({ where: { dni: cleanDni } });
    return {
      registered: true,
      dni: cleanDni,
      primerNombre: last.nombre.split(/\s+/)[0] || last.nombre,
      requiereFechaNacimiento: Boolean(last.fechaNacimiento),
      tieneConsentimiento: last.consentimientoFinesAdicionales && !last.revocacionSolicitada,
      appCajaTrujilloRegistrado: last.appCajaTrujilloRegistrado,
      totalVisitas,
    };
  }

  async login(dto: LoginWifiSessionDto): Promise<WifiSession> {
    const last = await this.sessionRepo.findOne({
      where: { dni: dto.dni.trim() },
      order: { createdAt: 'DESC' },
    });

    if (!last) {
      throw new NotFoundException(
        'DNI no registrado aún. Completa el formulario de registro por única vez.',
      );
    }

    // Si el usuario tiene fecha de nacimiento registrada y la envía, verificamos identidad
    if (
      last.fechaNacimiento &&
      dto.fechaNacimiento &&
      last.fechaNacimiento !== dto.fechaNacimiento.trim()
    ) {
      throw new BadRequestException('La fecha de nacimiento no coincide con tu registro.');
    }

    const code = dto.hotspotCodigo || DEFAULT_HOTSPOT_CODE;
    let hotspot = await this.hotspotRepo.findOneBy({ codigo: code });
    if (!hotspot) {
      hotspot = await this.hotspotRepo.findOne({
        where: { activo: true },
        order: { createdAt: 'ASC' },
      });
    }
    if (!hotspot) {
      throw new NotFoundException('No hay hotspots activos configurados en el sistema');
    }

    const consentimientoActivo =
      last.consentimientoFinesAdicionales && !last.revocacionSolicitada;
    const rcc = consentimientoActivo ? simulateInternalRccLookup(last.dni) : null;

    const entity = this.sessionRepo.create({
      hotspotId: hotspot.id,
      dni: last.dni,
      nombre: last.nombre,
      fechaNacimiento: last.fechaNacimiento,
      reniecValidado: last.reniecValidado,
      aceptoTerminos: true,
      consentimientoFinesAdicionales: consentimientoActivo,
      revocacionSolicitada: last.revocacionSolicitada,
      esRecurrente: true,
      appCajaTrujilloRegistrado: last.appCajaTrujilloRegistrado,
      duracionMinutos: last.appCajaTrujilloRegistrado ? 480 : 120,
      segmentoRiesgoInterno: rcc ? rcc.segmento : null,
      margenEstimadoSoles: rcc ? rcc.margenEstimadoSoles : null,
    });

    const saved = await this.sessionRepo.save(entity);
    saved.hotspot = hotspot;
    return saved;
  }

  async findRecent(limit = 30) {
    const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
    const rows = await this.sessionRepo.find({
      relations: { hotspot: true },
      order: { createdAt: 'DESC' },
      take: safeLimit,
    });

    return rows.map((r) => ({
      id: r.id,
      dni: r.dni,
      nombre: r.nombre,
      consentimientoFinesAdicionales: r.consentimientoFinesAdicionales,
      revocacionSolicitada: r.revocacionSolicitada,
      esRecurrente: r.esRecurrente,
      appCajaTrujilloRegistrado: r.appCajaTrujilloRegistrado,
      segmentoRiesgoInterno: r.segmentoRiesgoInterno,
      margenEstimadoSoles: r.margenEstimadoSoles,
      createdAt: r.createdAt,
      hotspot: r.hotspot
        ? {
            codigo: r.hotspot.codigo,
            nombre: r.hotspot.nombre,
            tipo: r.hotspot.tipo,
            departamento: r.hotspot.departamento,
            distrito: r.hotspot.distrito,
            lat: r.hotspot.lat,
            lon: r.hotspot.lon,
          }
        : null,
    }));
  }

  async findLeads(filters: {
    departamento?: string;
    tipo?: HotspotType;
    soloRecurrentes?: boolean;
    limit?: number;
  }) {
    const safeLimit = Math.min(Math.max(Number(filters.limit) || 50, 1), 200);
    const qb = this.sessionRepo
      .createQueryBuilder('s')
      .innerJoinAndSelect('s.hotspot', 'h')
      .where('s.consentimientoFinesAdicionales = true')
      .andWhere('s.revocacionSolicitada = false');

    if (filters.departamento) {
      qb.andWhere('UPPER(h.departamento) = UPPER(:dep)', { dep: filters.departamento });
    }
    if (filters.tipo) {
      qb.andWhere('h.tipo = :tipo', { tipo: filters.tipo });
    }
    if (filters.soloRecurrentes) {
      qb.andWhere('s.esRecurrente = true');
    }

    const rows = await qb
      .orderBy('s.margenEstimadoSoles', 'DESC', 'NULLS LAST')
      .addOrderBy('s.createdAt', 'DESC')
      .take(safeLimit * 3)
      .getMany();

    // Deduplicar por DNI para entregar prospectos únicos a Inteligencia de Negocios
    const seen = new Set<string>();
    const unique: Array<Record<string, unknown>> = [];
    for (const r of rows) {
      if (seen.has(r.dni)) continue;
      seen.add(r.dni);
      unique.push({
        id: r.id,
        dni: r.dni,
        nombre: r.nombre,
        esRecurrente: r.esRecurrente,
        appCajaTrujilloRegistrado: r.appCajaTrujilloRegistrado,
        segmentoRiesgoInterno: r.segmentoRiesgoInterno,
        margenEstimadoSoles: r.margenEstimadoSoles,
        ultimaConexion: r.createdAt,
        zona: {
          hotspot: r.hotspot.nombre,
          tipo: r.hotspot.tipo,
          departamento: r.hotspot.departamento,
          distrito: r.hotspot.distrito,
        },
      });
      if (unique.length >= safeLimit) break;
    }

    return unique;
  }

  async revokeConsent(id: string) {
    const session = await this.sessionRepo.findOneBy({ id });
    if (!session) {
      throw new NotFoundException(`Sesión ${id} no encontrada`);
    }
    // Revoca el consentimiento para todas las sesiones de ese DNI (cumplimiento Ley N° 29733)
    await this.sessionRepo.update(
      { dni: session.dni },
      {
        consentimientoFinesAdicionales: false,
        revocacionSolicitada: true,
        segmentoRiesgoInterno: null,
        margenEstimadoSoles: null,
      },
    );
    return { ok: true, dni: session.dni, revocacionSolicitada: true };
  }
}
