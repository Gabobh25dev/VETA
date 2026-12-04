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
  image: string
}

export interface PeruRegionMeta {
  name: string
  capital: string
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
    icon: 'utensils',
    image: '/assets/rubros/restaurante.jpg'
  },
  {
    value: 'Pollería',
    shortLabel: 'Pollería',
    hint: 'Brasas y parrillas',
    icon: 'flame',
    image: '/assets/rubros/polleria.jpg'
  },
  {
    value: 'Cevichería / Marisquería',
    shortLabel: 'Cevichería',
    hint: 'Pescados y mariscos',
    icon: 'fish',
    image: '/assets/rubros/cevicheria.jpg'
  },
  {
    value: 'Juguería / Sanguchería',
    shortLabel: 'Juguería',
    hint: 'Jugos y sánguches',
    icon: 'cup-soda',
    image: '/assets/rubros/jugueria.jpg'
  },
  {
    value: 'Cafetería / Fuente de soda',
    shortLabel: 'Cafetería',
    hint: 'Café y postres',
    icon: 'coffee',
    image: '/assets/rubros/cafeteria.jpg'
  },
  {
    value: 'Chifa / Comida rápida',
    shortLabel: 'Chifa / Fast',
    hint: 'Wok y comida rápida',
    icon: 'soup',
    image: '/assets/rubros/chifa.jpg'
  },
  {
    value: 'Panadería / Pastelería',
    shortLabel: 'Panadería',
    hint: 'Panes y pastelería',
    icon: 'croissant',
    image: '/assets/rubros/panaderia.jpg'
  },
  {
    value: 'Otro negocio gastronómico',
    shortLabel: 'Otro local',
    hint: 'Gastronomía y salón',
    icon: 'store',
    image: '/assets/rubros/otro.jpg'
  }
]

export const PERU_REGIONS: PeruRegionMeta[] = [
  { name: 'Lima', capital: 'Lima', lat: -12.0464, lng: -77.0428, zoom: 13 },
  { name: 'La Libertad', capital: 'Trujillo', lat: -8.1116, lng: -79.0287, zoom: 14 },
  { name: 'Arequipa', capital: 'Arequipa', lat: -16.409, lng: -71.5375, zoom: 14 },
  { name: 'Lambayeque', capital: 'Chiclayo', lat: -6.7714, lng: -79.8409, zoom: 14 },
  { name: 'Piura', capital: 'Piura', lat: -5.1945, lng: -80.6328, zoom: 14 },
  { name: 'Cusco', capital: 'Cusco', lat: -13.532, lng: -71.9675, zoom: 14 },
  { name: 'Áncash', capital: 'Chimbote', lat: -9.0745, lng: -78.5936, zoom: 14 },
  { name: 'Cajamarca', capital: 'Cajamarca', lat: -7.1617, lng: -78.5128, zoom: 14 },
  { name: 'Junín', capital: 'Huancayo', lat: -12.0651, lng: -75.2049, zoom: 14 },
  { name: 'Ica', capital: 'Ica', lat: -14.0678, lng: -75.7286, zoom: 14 },
  { name: 'San Martín', capital: 'Tarapoto', lat: -6.4825, lng: -76.3727, zoom: 14 },
  { name: 'Loreto', capital: 'Iquitos', lat: -3.7437, lng: -73.2516, zoom: 14 },
  { name: 'Tacna', capital: 'Tacna', lat: -18.0146, lng: -70.2536, zoom: 14 },
  { name: 'Puno', capital: 'Puno', lat: -15.8402, lng: -70.0219, zoom: 14 },
  { name: 'Ucayali', capital: 'Pucallpa', lat: -8.3791, lng: -74.5539, zoom: 14 },
  { name: 'Callao', capital: 'Callao', lat: -12.0566, lng: -77.1181, zoom: 14 },
  { name: 'Otra región del Perú', capital: 'Perú', lat: -9.19, lng: -75.0152, zoom: 6 }
]

export const CAPACITY_OPTIONS: CapacityMeta[] = [
  { value: '15-30', label: '15 a 30 personas', tag: 'Salón compacto' },
  { value: '31-60', label: '31 a 60 personas', tag: 'Salón mediano' },
  { value: '61-100', label: '61 a 100 personas', tag: 'Alta rotación' },
  { value: '100+', label: 'Más de 100 personas', tag: 'Gran aforo' }
]

export const PARTNER_FAQS: PartnerFaq[] = [
  {
    question: '¿El programa aplica en todo el Perú y cómo se valida la cobertura?',
    answer:
      'Aplica para restaurantes y locales gastronómicos en todo el Perú ubicados dentro del radio de atención de hasta 2 horas (terrestre o fluvial) de cualquiera de las 111 agencias oficiales de Caja Trujillo.'
  },
  {
    question: '¿Caja Trujillo se vuelve mi operador de internet?',
    answer:
      'No. Caja Trujillo no opera ni mantiene tu servicio de internet. Tú sigues con tu proveedor actual y recibes un router adicional con red separada y segura para tus clientes, mientras la subvención mensual del 70% se abona directo a tu cuenta Caja Trujillo.'
  },
  {
    question: '¿Qué pasa si mi restaurante todavía no tiene internet?',
    answer:
      'Puedes solicitar tu alta nueva con Claro mediante el convenio Caja Trujillo + Claro para obtener un 10% de descuento adicional en total, sumado al apoyo del 70% en instalación inicial y mensual, más la entrega del router gestionado sin costo.'
  },
  {
    question: '¿Qué beneficio financiero obtengo al mantenerme afiliado?',
    answer:
      'Al cumplir 6 meses de afiliación activa en el programa, tu negocio accede a una tasa preferencial de +0.5% adicional en productos de ahorro pasivo o Depósito a Plazo Fijo sobre el tarifario regular vigente de Caja Trujillo. Este beneficio aplica exclusivamente a productos de ahorro.'
  },
  {
    question: '¿Cómo protege el programa los datos personales y la geolocalización (Ley N° 29733)?',
    answer:
      'Todo el proceso cumple la Ley N° 29733 y su actualización sobre geolocalización: se registra únicamente la ubicación del punto de acceso donde se conecta el usuario, con consentimiento previo desmarcado por defecto, trazabilidad auditable y derecho de revocatoria en 1 clic.'
  }
]
