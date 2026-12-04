export interface PartnerBenefit {
  id: string
  title: string
  description: string
}

export type CategoryIconKey =
  | 'utensils'
  | 'flame'
  | 'fish'
  | 'cup-soda'
  | 'coffee'
  | 'soup'
  | 'croissant'
  | 'store'

export interface BusinessCategoryMeta {
  value: string
  shortLabel: string
  hint: string
  icon: CategoryIconKey
}

export interface DistrictMeta {
  name: string
  lat: number
  lng: number
  zoom: number
}

export interface CapacityMeta {
  value: '15-30' | '31-60' | '61-100' | '100+'
  label: string
  tag: string
}

export interface PartnerFaq {
  question: string
  answer: string
}

export const PRIVACY_POLICY_URL =
  'https://zonasegura.cajatrujillo.com.pe/atencionalcliente_politicadatospersonales.html'

export const PARTNER_BENEFITS: PartnerBenefit[] = [
  {
    id: 'subsidy-70',
    title: 'Caja Trujillo cubre el 70% de tu internet',
    description:
      'Reduces tu gasto mensual todos los meses. Si aún no tienes internet en el local, también cubrimos el 70% de la instalación inicial.'
  },
  {
    id: 'separate-modem',
    title: 'Nuevo módem con red separada para tus clientes',
    description:
      'Te entregamos un equipo adicional que se conecta a tu proveedor actual sin tocar tu red privada, tu clave ni tu POS.'
  },
  {
    id: 'branded-signage',
    title: 'Cartel oficial para tus mesas y salón',
    description:
      'Tus comensales identifican al instante el Wi-Fi gratuito y se conectan sin interrumpir a tus mozos pidiendo contraseñas.'
  },
  {
    id: 'keep-provider',
    title: 'Conservas a tu operador de siempre',
    description:
      'Caja Trujillo no opera ni reemplaza tu servicio de internet: tú sigues con tu proveedor preferido y nosotros financiamos el 70%.'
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

export const BUSINESS_CATEGORIES_META: BusinessCategoryMeta[] = [
  {
    value: 'Restaurante / Menú',
    shortLabel: 'Restaurante',
    hint: 'Menú diario o carta',
    icon: 'utensils'
  },
  {
    value: 'Pollería',
    shortLabel: 'Pollería',
    hint: 'Brasas y parrillas',
    icon: 'flame'
  },
  {
    value: 'Cevichería / Marisquería',
    shortLabel: 'Cevichería',
    hint: 'Pescados y mariscos',
    icon: 'fish'
  },
  {
    value: 'Juguería / Sanguchería',
    shortLabel: 'Juguería',
    hint: 'Jugos y sánguches',
    icon: 'cup-soda'
  },
  {
    value: 'Cafetería / Fuente de soda',
    shortLabel: 'Cafetería',
    hint: 'Café y postres',
    icon: 'coffee'
  },
  {
    value: 'Chifa / Comida rápida',
    shortLabel: 'Chifa / Fast',
    hint: 'Wok y comida rápida',
    icon: 'soup'
  },
  {
    value: 'Panadería / Pastelería',
    shortLabel: 'Panadería',
    hint: 'Panes y pastelería',
    icon: 'croissant'
  },
  {
    value: 'Otro negocio gastronómico',
    shortLabel: 'Otro local',
    hint: 'Gastronomía y salón',
    icon: 'store'
  }
]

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

export const TRUJILLO_DISTRICTS_META: DistrictMeta[] = [
  { name: 'Trujillo (Cercado)', lat: -8.1116, lng: -79.0287, zoom: 15 },
  { name: 'Víctor Larco Herrera', lat: -8.1338, lng: -79.0449, zoom: 15 },
  { name: 'La Esperanza', lat: -8.0757, lng: -79.0429, zoom: 15 },
  { name: 'El Porvenir', lat: -8.0812, lng: -79.0005, zoom: 15 },
  { name: 'Florencia de Mora', lat: -8.0825, lng: -79.0226, zoom: 15 },
  { name: 'Huanchaco', lat: -8.0797, lng: -79.1205, zoom: 15 },
  { name: 'Moche', lat: -8.1704, lng: -79.0091, zoom: 15 },
  { name: 'Laredo', lat: -8.0894, lng: -78.9597, zoom: 15 },
  { name: 'Salaverry', lat: -8.2225, lng: -78.9769, zoom: 15 },
  { name: 'Otro distrito de La Libertad', lat: -8.1116, lng: -79.0287, zoom: 12 }
]

export const CAPACITY_OPTIONS: CapacityMeta[] = [
  { value: '15-30', label: '15 a 30 personas', tag: 'Salón compacto' },
  { value: '31-60', label: '31 a 60 personas', tag: 'Salón mediano' },
  { value: '61-100', label: '61 a 100 personas', tag: 'Alta rotación' },
  { value: '100+', label: 'Más de 100 personas', tag: 'Gran aforo' }
]

export const PARTNER_FAQS: PartnerFaq[] = [
  {
    question: '¿Caja Trujillo se vuelve mi operador de internet?',
    answer:
      'No. Caja Trujillo no opera ni mantiene el servicio de internet. Tú mantienes tu proveedor actual (Claro, Movistar, Win, Entel u otro) y recibes un nuevo módem que crea una red separada para tus clientes, mientras Caja Trujillo cubre el 70% de tu gasto mensual.'
  },
  {
    question: '¿Qué pasa si mi restaurante todavía no tiene internet?',
    answer:
      'No hay problema. Puedes contratar el servicio con el operador que prefieras para tu local y Caja Trujillo te apoya cubriendo el 70% del costo de instalación inicial y el 70% de tu mensualidad.'
  },
  {
    question: '¿Mis clientes pueden acceder a mi clave privada o afectar mi POS?',
    answer:
      'Nunca. El módem adicional crea la red pública "Caja Trujillo Gratis" completamente aislada de tu red privada. Tus equipos POS, comandas y contraseña interna permanecen protegidos.'
  },
  {
    question: '¿Cuánto cuesta recibir el módem y la señalética para mis mesas?',
    answer:
      'La entrega e instalación del módem adicional y el cartel oficial de salón no tienen costo adicional para el restaurante aliado.'
  },
  {
    question: '¿Cómo protege el programa los datos personales (Ley N° 29733)?',
    answer:
      'Todo el proceso cumple la Ley N° 29733 del Perú: el consentimiento de clientes y negocios aliados es libre, previo, expreso e informado, con casillas desmarcadas por defecto y derecho de revocatoria.'
  }
]
