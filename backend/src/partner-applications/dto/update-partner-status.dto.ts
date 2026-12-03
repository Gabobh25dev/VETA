import { IsIn } from 'class-validator';
import type { PartnerStatus } from '../partner-application.entity';

export class UpdatePartnerStatusDto {
  @IsIn(['PENDIENTE', 'APROBADO', 'RECHAZADO'])
  estado: PartnerStatus;
}
