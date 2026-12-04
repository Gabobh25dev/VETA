import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateWifiSessionDto {
  // Opcional: si no se envía, el portal cautivo usa el hotspot configurado por defecto (sin pedir ubicación al usuario)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  hotspotCodigo?: string;

  @IsString()
  @Matches(/^\d{8}$/, { message: 'DNI debe tener 8 dígitos' })
  dni: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(160)
  nombre: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  fechaNacimiento?: string | null;

  @IsOptional()
  @IsBoolean()
  terminos?: boolean;

  // Mapea el campo `publicidad` o `consentimientoFinesAdicionales` del portal cautivo
  @IsOptional()
  @IsBoolean()
  publicidad?: boolean;

  @IsOptional()
  @IsBoolean()
  consentimientoFinesAdicionales?: boolean;

  @IsOptional()
  @IsBoolean()
  appCajaTrujilloRegistrado?: boolean;
}
