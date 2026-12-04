import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class LivePresenceDto {
  @IsString()
  @MaxLength(40)
  hotspotCodigo: string;

  @IsBoolean()
  online: boolean;

  @IsInt()
  @Min(0)
  activeConnections: number;

  @IsOptional()
  @IsArray()
  clients?: Array<{ ip: string; nombre?: string }>;
}
