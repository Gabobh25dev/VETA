import {
  Equals,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  Validate,
  ValidateIf,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'validDocumentNumber', async: false })
class ValidDocumentNumberConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    if (typeof value !== 'string') return false;
    const obj = args.object as CreatePartnerApplicationDto;
    if (obj.tipoDocumento === 'RUC') {
      return /^(10|20)\d{9}$/.test(value);
    }
    if (obj.tipoDocumento === 'DNI') {
      return /^\d{8}$/.test(value);
    }
    return false;
  }

  defaultMessage(args: ValidationArguments): string {
    const obj = args.object as CreatePartnerApplicationDto;
    return obj.tipoDocumento === 'RUC'
      ? 'RUC debe tener 11 dígitos e iniciar con 10 o 20'
      : 'DNI debe tener 8 dígitos';
  }
}

export class CreatePartnerApplicationDto {
  @IsOptional()
  @IsString()
  @MaxLength(32)
  codigoSolicitud?: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(160)
  nombreComercial: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  rubro: string;

  @IsIn(['RUC', 'DNI'])
  tipoDocumento: 'RUC' | 'DNI';

  @IsString()
  @Validate(ValidDocumentNumberConstraint)
  numeroDocumento: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(160)
  nombreTitular: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  distrito: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  @MaxLength(240)
  direccion: string;

  @IsIn(['15-30', '31-60', '61-100', '100+'])
  aforoEstimado: string;

  @IsBoolean()
  tieneInternetPropio: boolean;

  @IsOptional()
  @IsBoolean()
  interesConvenioClaro?: boolean;

  @IsString()
  @Matches(/^9\d{8}$/, {
    message: 'El teléfono debe tener 9 dígitos e iniciar con 9',
  })
  telefono: string;

  @IsOptional()
  @ValidateIf((o) => o.correo !== null && o.correo !== '')
  @IsEmail({}, { message: 'Correo electrónico inválido' })
  @MaxLength(160)
  correo?: string | null;

  @IsBoolean()
  @Equals(true, {
    message: 'Debe autorizar el contacto comercial para enviar la solicitud',
  })
  autorizaContactoComercial: boolean;

  @IsOptional()
  @IsString()
  fechaRegistro?: string;
}
