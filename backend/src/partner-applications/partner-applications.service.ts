import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { CreatePartnerApplicationDto } from './dto/create-partner-application.dto';
import {
  PartnerApplication,
  type PartnerStatus,
} from './partner-application.entity';

@Injectable()
export class PartnerApplicationsService {
  constructor(
    @InjectRepository(PartnerApplication)
    private readonly repo: Repository<PartnerApplication>,
  ) {}

  private async generateUniqueCode(preferred?: string): Promise<string> {
    if (preferred) {
      const exists = await this.repo.existsBy({ codigoSolicitud: preferred });
      if (!exists) return preferred;
    }

    for (let i = 0; i < 10; i++) {
      const randomPart = Math.floor(1000 + Math.random() * 9000);
      const code = `CT-ALI-${randomPart}`;
      const exists = await this.repo.existsBy({ codigoSolicitud: code });
      if (!exists) return code;
    }

    return `CT-ALI-${Date.now().toString().slice(-6)}`;
  }

  async create(dto: CreatePartnerApplicationDto): Promise<PartnerApplication> {
    const codigoSolicitud = await this.generateUniqueCode(dto.codigoSolicitud);

    const entity = this.repo.create({
      codigoSolicitud,
      nombreComercial: dto.nombreComercial.trim(),
      rubro: dto.rubro.trim(),
      tipoDocumento: dto.tipoDocumento,
      numeroDocumento: dto.numeroDocumento.trim(),
      nombreTitular: dto.nombreTitular.trim(),
      distrito: dto.distrito.trim(),
      direccion: dto.direccion.trim(),
      aforoEstimado: dto.aforoEstimado,
      tieneInternetPropio: dto.tieneInternetPropio,
      interesConvenioClaro: !dto.tieneInternetPropio && Boolean(dto.interesConvenioClaro),
      telefono: dto.telefono.trim(),
      correo: dto.correo?.trim() || null,
      autorizaContactoComercial: dto.autorizaContactoComercial,
      estado: 'PENDIENTE',
    });

    return this.repo.save(entity);
  }

  async findAll(filters?: {
    estado?: PartnerStatus;
    distrito?: string;
  }): Promise<PartnerApplication[]> {
    const where: FindOptionsWhere<PartnerApplication> = {};
    if (filters?.estado) where.estado = filters.estado;
    if (filters?.distrito) where.distrito = filters.distrito;

    return this.repo.find({
      where,
      order: { fechaRegistro: 'DESC' },
    });
  }

  async findOne(id: string): Promise<PartnerApplication> {
    const record = await this.repo.findOneBy({ id });
    if (!record) {
      throw new NotFoundException(`Solicitud ${id} no encontrada`);
    }
    return record;
  }

  async updateStatus(
    id: string,
    estado: PartnerStatus,
  ): Promise<PartnerApplication> {
    const record = await this.findOne(id);
    record.estado = estado;
    return this.repo.save(record);
  }

  async getStats() {
    const all = await this.repo.find();
    const porEstado: Record<string, number> = {
      PENDIENTE: 0,
      APROBADO: 0,
      RECHAZADO: 0,
    };
    const porDistrito: Record<string, number> = {};
    const porRubro: Record<string, number> = {};
    let conInternetPropio = 0;
    let conInteresClaro = 0;

    for (const item of all) {
      porEstado[item.estado] = (porEstado[item.estado] || 0) + 1;
      porDistrito[item.distrito] = (porDistrito[item.distrito] || 0) + 1;
      porRubro[item.rubro] = (porRubro[item.rubro] || 0) + 1;
      if (item.tieneInternetPropio) conInternetPropio++;
      if (item.interesConvenioClaro) conInteresClaro++;
    }

    return {
      total: all.length,
      conInternetPropio,
      sinInternetPropio: all.length - conInternetPropio,
      conInteresClaro,
      porEstado,
      porDistrito,
      porRubro,
    };
  }
}
