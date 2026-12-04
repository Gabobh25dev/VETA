import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('existing_clients')
export class ExistingClient {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ name: 'codigo_cliente', type: 'varchar', length: 32 })
  codigoCliente: string;

  @Index()
  @Column({ type: 'varchar', length: 12 })
  dni: string;

  @Column({ name: 'nombre_negocio', type: 'varchar', length: 160 })
  nombreNegocio: string;

  @Column({ type: 'varchar', length: 64 })
  rubro: string;

  @Column({ name: 'lat_negocio', type: 'double precision' })
  latNegocio: number;

  @Column({ name: 'lon_negocio', type: 'double precision' })
  lonNegocio: number;

  @Column({ name: 'lat_domicilio', type: 'double precision' })
  latDomicilio: number;

  @Column({ name: 'lon_domicilio', type: 'double precision' })
  lonDomicilio: number;

  @Index()
  @Column({ name: 'agencia_asignada', type: 'varchar', length: 120 })
  agenciaAsignada: string;

  @Index()
  @Column({ type: 'varchar', length: 64 })
  departamento: string;

  @Column({ name: 'segmento_riesgo', type: 'varchar', length: 16 })
  segmentoRiesgo: 'AAA' | 'AA' | 'A' | 'B';

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
