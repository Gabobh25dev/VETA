export interface PartnerBenefit {
  id: string
  title: string
  description: string
}

export const PRIVACY_POLICY_URL =
  'https://zonasegura.cajatrujillo.com.pe/atencionalcliente_politicadatospersonales.html'

export const PARTNER_BENEFITS: PartnerBenefit[] = [
  {
    id: 'secure-wifi',
    title: 'Red separada y segura',
    description:
      'Funciona sobre tu internet actual sin exponer tu contraseña privada ni afectar tu POS o sistema de ventas.'
  },
  {
    id: 'branded-signage',
    title: 'Cartel y experiencia para tus clientes',
    description:
      'Incluye señalética "Wi-Fi Gratis Caja Trujillo" para mejorar la estadía y recurrencia en tu local.'
  },
  {
    id: 'commercial-benefit',
    title: 'Beneficio comercial de alianza',
    description:
      'Accede a un subsidio parcial del servicio y atención preferencial con asesores de negocio de Caja Trujillo.'
  },
  {
    id: 'zero-maintenance',
    title: 'Instalación sin costo ni soporte técnico',
    description:
      'Nuestro equipo y partner tecnológico se encargan de instalar y gestionar el punto de acceso.'
  }
]

export const BUSINESS_CATEGORIES = [
  'Restaurante / Menú',
  'Pollería',
  'Cevichería / Marisquería',
  'Juguería / Sanguchería',
  'Cafetería / Fuente de soda',
  'Chifa / Comida rápida',
  'Panadería / Pastelería',
  'Otro negocio gastronómico'
] as const

export const TRUJILLO_DISTRICTS = [
  'Trujillo (Cercado)',
  'Víctor Larco Herrera',
  'La Esperanza',
  'El Porvenir',
  'Florencia de Mora',
  'Huanchaco',
  'Moche',
  'Laredo',
  'Salaverry',
  'Otro distrito de La Libertad'
] as const

export const CAPACITY_OPTIONS = [
  { value: '15-30', label: '15 a 30 personas' },
  { value: '31-60', label: '31 a 60 personas' },
  { value: '61-100', label: '61 a 100 personas' },
  { value: '100+', label: 'Más de 100 personas' }
] as const
