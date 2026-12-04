import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { WifiSession } from '../wifi-sessions/wifi-session.entity';

export type HotspotType = 'MERCADO' | 'RESTAURANTE';

@Entity('hotspots')
export class Hotspot {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 40, unique: true })
  codigo: string;

  @Column({ type: 'varchar', length: 160 })
  nombre: string;

  @Column({ type: 'varchar', length: 20 })
  tipo: HotspotType;

  @Column({ type: 'varchar', length: 80 })
  departamento: string;

  @Column({ type: 'varchar', length: 80 })
  provincia: string;

  @Column({ type: 'varchar', length: 100 })
  distrito: string;

  @Column({ type: 'varchar', length: 6 })
  ubigeo: string;

  @Column({ type: 'double precision' })
  lat: number;

  @Column({ type: 'double precision' })
  lon: number;

  @Column({ name: 'partner_telco', type: 'varchar', length: 80, default: 'Claro' })
  partnerTelco: string;

  @Column({ type: 'boolean', default: true })
  activo: boolean;

  @OneToMany(() => WifiSession, (session) => session.hotspot)
  sessions: WifiSession[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
