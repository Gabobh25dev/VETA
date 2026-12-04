import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type DocumentType = 'RUC' | 'DNI';
export type PartnerStatus = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';

@Entity('partner_applications')
export class PartnerApplication {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'codigo_solicitud', type: 'varchar', length: 32, unique: true })
  codigoSolicitud: string;

  @Column({ name: 'nombre_comercial', type: 'varchar', length: 160 })
  nombreComercial: string;

  @Column({ type: 'varchar', length: 100 })
  rubro: string;

  @Column({ name: 'tipo_documento', type: 'varchar', length: 10 })
  tipoDocumento: DocumentType;

  @Column({ name: 'numero_documento', type: 'varchar', length: 11 })
  numeroDocumento: string;

  @Column({ name: 'nombre_titular', type: 'varchar', length: 160 })
  nombreTitular: string;

  @Column({ type: 'varchar', length: 100 })
  distrito: string;

  @Column({ type: 'varchar', length: 240 })
  direccion: string;

  @Column({ name: 'aforo_estimado', type: 'varchar', length: 20 })
  aforoEstimado: string;

  @Column({ name: 'tiene_internet_propio', type: 'boolean' })
  tieneInternetPropio: boolean;

  @Column({ name: 'interes_convenio_claro', type: 'boolean', default: false })
  interesConvenioClaro: boolean;

  @Column({ type: 'varchar', length: 15 })
  telefono: string;

  @Column({ type: 'varchar', length: 160, nullable: true })
  correo: string | null;

  @Column({ name: 'autoriza_contacto_comercial', type: 'boolean' })
  autorizaContactoComercial: boolean;

  @Column({ type: 'varchar', length: 20, default: 'PENDIENTE' })
  estado: PartnerStatus;

  @CreateDateColumn({ name: 'fecha_registro', type: 'timestamptz' })
  fechaRegistro: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
