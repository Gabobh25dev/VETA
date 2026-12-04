import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class LoginWifiSessionDto {
  @IsString()
  @Matches(/^\d{8}$/, { message: 'DNI debe tener 8 dígitos' })
  dni: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  fechaNacimiento?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  hotspotCodigo?: string;
}
