export const API_BASE_URL = (
  import.meta.env.PUBLIC_API_URL || 'https://caja-api.eddux.dev'
).replace(/\/+$/, '')

export const CDN_BASE_URL = (
  import.meta.env.PUBLIC_CDN_URL || 'https://caja-cdn.eddux.dev'
).replace(/\/+$/, '')

export const MAP_API_KEY = (import.meta.env.PUBLIC_MAP_API_KEY || '').trim()

export function createCartoLightStyle(includeGlyphs = false) {
  const qs = MAP_API_KEY ? `?key=${encodeURIComponent(MAP_API_KEY)}` : ''
  return {
    version: 8 as const,
    ...(includeGlyphs
      ? {
          glyphs:
            'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf'
        }
      : {}),
    sources: {
      'carto-light': {
        type: 'raster' as const,
        tiles: [
          `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png${qs}`
        ],
        tileSize: 256,
        attribution: '&copy; OpenStreetMap &copy; CARTO'
      }
    },
    layers: [
      {
        id: 'carto-light-layer',
        type: 'raster' as const,
        source: 'carto-light',
        minzoom: 0,
        maxzoom: 19
      }
    ]
  }
}

export interface DepartamentoSummary {
  ccdd: string
  departamento: string
  mercadosCenama: number
  puestosFijos: number
  puestosActivos: number
  mercadosOsm: number
  restaurantesOsm: number
  bbox: [number, number, number, number]
  distritosUrl: string
}

export interface DistritoCenamaSummary {
  ubigeo: string
  mercadosCenama: number
  puestosFijos: number
  puestosActivos: number
  socios?: number
  distrito: string
  provincia: string
  departamento: string
}

export interface ResumenNacional {
  totales: {
    departamentos: number
    mercadosCenama: number
    puestosFijos: number
    puestosActivos: number
    mercadosOsm: number
    restaurantesOsm: number
  }
  departamentos: DepartamentoSummary[]
  topDistritosCenama: DistritoCenamaSummary[]
}

export interface AnalyticsOverview {
  periodoDias: number
  kpis: {
    totalSesiones: number
    usuariosUnicos: number
    usuariosConConsentimiento: number
    tasaConsentimientoPct: number
    usuariosRecurrentes: number
    tasaRecurrenciaPct: number
    registradosAppCajaTrujillo: number
    prospectosCalificadosAAA_A: number
    margenPotencialEstimadoSoles: number
    hotspotsActivos: number
    solicitudesRestaurantesAliados: number
    usuariosConectadosAhora: number
    usuariosNoClientes: number
    porcentajeNoClientesPct: number
    dwellTimePromedioMin: number
  }
  porDia: Array<{
    fecha: string
    sesiones: number
    consentimientos: number
    nuevosUsuarios: number
  }>
  topHotspots: Array<{
    codigo: string
    nombre: string
    tipo: 'MERCADO' | 'RESTAURANTE'
    departamento: string
    distrito: string
    lat: number
    lon: number
    sesiones: number
    usuariosUnicos: number
    consentimientos: number
    tasaConsentimientoPct: number
    tasaRecurrenciaPct: number
    appRegistrados: number
  }>
  porDepartamento: Array<{
    departamento: string
    sesiones: number
    usuariosUnicos: number
    consentimientos: number
  }>
  porTipo: {
    MERCADO?: { sesiones: number; consentimientos: number }
    RESTAURANTE?: { sesiones: number; consentimientos: number }
  }
  porSegmentoRiesgo: Record<string, number>
  heatmap: {
    type: 'FeatureCollection'
    features: Array<{
      type: 'Feature'
      properties: {
        codigo: string
        nombre: string
        tipo: 'MERCADO' | 'RESTAURANTE'
        departamento: string
        distrito: string
        sesiones: number
        usuariosUnicos: number
        consentimientos: number
        tasaConsentimientoPct: number
        tasaRecurrenciaPct: number
      }
      geometry: {
        type: 'Point'
        coordinates: [number, number]
      }
    }>
  }
}

export interface WifiSessionItem {
  id: string
  dni: string
  nombre: string
  consentimientoFinesAdicionales?: boolean
  revocacionSolicitada?: boolean
  esRecurrente: boolean
  appCajaTrujilloRegistrado: boolean
  segmentoRiesgoInterno: string | null
  margenEstimadoSoles: number | null
  createdAt?: string
  ultimaConexion?: string
  totalVisitas?: number
  hotspot?: {
    codigo: string
    nombre: string
    tipo: 'MERCADO' | 'RESTAURANTE'
    departamento: string
    distrito: string
    lat: number
    lon: number
  } | null
  zona?: {
    hotspot: string
    tipo: 'MERCADO' | 'RESTAURANTE'
    departamento: string
    distrito: string
  } | null
}

export type PartnerStatus = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO'

export interface PartnerApplicationItem {
  id: string
  codigoSolicitud: string
  nombreComercial: string
  rubro: string
  tipoDocumento: 'RUC' | 'DNI'
  numeroDocumento: string
  nombreTitular: string
  distrito: string
  direccion: string
  aforoEstimado: string
  tieneInternetPropio: boolean
  interesConvenioClaro?: boolean
  telefono: string
  correo: string | null
  autorizaContactoComercial: boolean
  estado: PartnerStatus
  fechaRegistro: string
}

export interface PartnerStatsResponse {
  total: number
  conInternetPropio: number
  sinInternetPropio: number
  conInteresClaro?: number
  porEstado: Record<string, number>
  porDistrito: Record<string, number>
  porRubro: Record<string, number>
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '0'
  return Math.round(n).toLocaleString('es-PE')
}

export function formatSoles(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return 'S/ 0'
  return `S/ ${Math.round(n).toLocaleString('es-PE')}`
}

export function titleCaseEs(text: string): string {
  if (!text) return ''
  const lowerWords = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y'])
  return text
    .toLowerCase()
    .split(/\s+/)
    .map((word, idx) =>
      idx > 0 && lowerWords.has(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1)
    )
    .join(' ')
}

export function formatRelativeTime(isoDate: string): string {
  const ts = new Date(isoDate).getTime()
  if (Number.isNaN(ts)) return '—'
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (diffSec < 60) return `hace ${diffSec}s`
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `hace ${diffMin} min`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `hace ${diffHr} h`
  const diffDays = Math.floor(diffHr / 24)
  return `hace ${diffDays} d`
}

export function formatShortDate(yyyyMmDd: string): string {
  const parts = yyyyMmDd.split('-')
  if (parts.length !== 3) return yyyyMmDd
  const months = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic'
  ]
  const mIdx = Number(parts[1]) - 1
  return `${Number(parts[2])} ${months[mIdx] ?? parts[1]}`
}
