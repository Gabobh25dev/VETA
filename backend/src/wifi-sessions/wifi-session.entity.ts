import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Hotspot } from '../hotspots/hotspot.entity';

export type RiskSegment = 'AAA' | 'AA' | 'A' | 'B' | 'C' | 'SIN_HISTORIAL';

@Entity('wifi_sessions')
export class WifiSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'hotspot_id', type: 'uuid' })
  @Index()
  hotspotId: string;

  @ManyToOne(() => Hotspot, (hotspot) => hotspot.sessions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'hotspot_id' })
  hotspot: Hotspot;

  @Column({ type: 'varchar', length: 8 })
  @Index()
  dni: string;

  @Column({ type: 'varchar', length: 160 })
  nombre: string;

  @Column({ name: 'fecha_nacimiento', type: 'varchar', length: 10, nullable: true })
  fechaNacimiento: string | null;

  @Column({ name: 'reniec_validado', type: 'boolean', default: true })
  reniecValidado: boolean;

  @Column({ name: 'acepto_terminos', type: 'boolean', default: true })
  aceptoTerminos: boolean;

  @Column({ name: 'consentimiento_fines_adicionales', type: 'boolean', default: false })
  @Index()
  consentimientoFinesAdicionales: boolean;

  @Column({ name: 'revocacion_solicitada', type: 'boolean', default: false })
  revocacionSolicitada: boolean;

  @Column({ name: 'es_recurrente', type: 'boolean', default: false })
  esRecurrente: boolean;

  @Column({ name: 'app_caja_trujillo_registrado', type: 'boolean', default: false })
  appCajaTrujilloRegistrado: boolean;

  @Column({ name: 'duracion_minutos', type: 'int', default: 120 })
  duracionMinutos: number;

  // Solo poblado cuando consentimientoFinesAdicionales === true (cumplimiento Ley N° 29733)
  @Column({ name: 'segmento_riesgo_interno', type: 'varchar', length: 20, nullable: true })
  segmentoRiesgoInterno: RiskSegment | null;

  @Column({ name: 'margen_estimado_soles', type: 'int', nullable: true })
  margenEstimadoSoles: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  @Index()
  createdAt: Date;
}
