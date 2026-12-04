export interface AgencyFeature {
  type: 'Feature'
  properties: {
    n: string
    d: string
    dir: string
    tel: string
    maps?: string
  }
  geometry: {
    type: 'Point'
    coordinates: [number, number]
  }
}

export interface AgencyFeatureCollection {
  type: 'FeatureCollection'
  features: AgencyFeature[]
}

export interface AgencyCoverageResult {
  agencyName: string
  agencyDepartment: string
  agencyAddress: string
  agencyPhone: string
  agencyMaps?: string
  distanceKm: number
  travelHours: number
  travelMinutes: number
  mode: 'Fluvial' | 'Terrestre'
  withinPolicy: boolean
}

export interface SimplePointFeature {
  type: 'Feature'
  properties: Record<string, unknown>
  geometry: {
    type: 'Point'
    coordinates: [number, number]
  }
}

export interface SimplePointCollection {
  type: 'FeatureCollection'
  features: SimplePointFeature[]
}

const EARTH_RADIUS_KM = 6371
const TERRESTRIAL_SPEED_KMH = 45 // ~90 km effective straight-line radius for 2h travel
const FLUVIAL_SPEED_KMH = 21 // ~42 km effective radius for 2h jungle/river travel

const FLUVIAL_DEPARTMENTS = new Set([
  'LORETO',
  'UCAYALI',
  'AMAZONAS',
  'SAN MARTIN',
  'SAN MARTÍN',
  'MADRE DE DIOS'
])

export function normalizeDeptKey(dept: string | undefined | null): string {
  return (dept || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toUpperCase()
}

export function isFluvialDepartment(dept: string | undefined | null): boolean {
  return FLUVIAL_DEPARTMENTS.has(normalizeDeptKey(dept))
}

export function getPolicyRadiusKm(dept: string | undefined | null): number {
  return isFluvialDepartment(dept)
    ? FLUVIAL_SPEED_KMH * 2
    : TERRESTRIAL_SPEED_KMH * 2
}

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function evaluateAgencyCoverage(
  lon: number,
  lat: number,
  agencies: AgencyFeature[]
): AgencyCoverageResult | null {
  if (!agencies.length) return null

  let best: AgencyCoverageResult | null = null

  for (const ag of agencies) {
    const [agLon, agLat] = ag.geometry.coordinates
    const distKm = haversineKm(lat, lon, agLat, agLon)
    const fluvial = isFluvialDepartment(ag.properties.d)
    const speed = fluvial ? FLUVIAL_SPEED_KMH : TERRESTRIAL_SPEED_KMH
    const travelHours = distKm / speed

    if (!best || travelHours < best.travelHours) {
      best = {
        agencyName: ag.properties.n || 'Agencia Caja Trujillo',
        agencyDepartment: ag.properties.d || '',
        agencyAddress: ag.properties.dir || '',
        agencyPhone: ag.properties.tel || '',
        agencyMaps: ag.properties.maps,
        distanceKm: Number(distKm.toFixed(1)),
        travelHours: Number(travelHours.toFixed(2)),
        travelMinutes: Math.max(1, Math.round(travelHours * 60)),
        mode: fluvial ? 'Fluvial' : 'Terrestre',
        withinPolicy: travelHours <= 2.0
      }
    }
  }

  return best
}

export function formatTravelDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hrs = Math.floor(minutes / 60)
  const rem = minutes % 60
  return rem > 0 ? `${hrs} h ${rem} min` : `${hrs} h`
}

function createCircleRing(
  lon: number,
  lat: number,
  radiusKm: number,
  steps = 36
): [number, number][] {
  const coords: [number, number][] = []
  const latRad = (lat * Math.PI) / 180
  const degLat = radiusKm / 111.32
  const degLon = radiusKm / (111.32 * Math.max(0.2, Math.cos(latRad)))

  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2
    coords.push([
      Number((lon + Math.cos(theta) * degLon).toFixed(5)),
      Number((lat + Math.sin(theta) * degLat).toFixed(5))
    ])
  }
  return coords
}

export function buildCoverageCirclesGeoJson(agencies: AgencyFeature[]) {
  return {
    type: 'FeatureCollection' as const,
    features: agencies.map((ag) => {
      const [lon, lat] = ag.geometry.coordinates
      const fluvial = isFluvialDepartment(ag.properties.d)
      const radioKm = fluvial ? FLUVIAL_SPEED_KMH * 2 : TERRESTRIAL_SPEED_KMH * 2
      return {
        type: 'Feature' as const,
        properties: {
          agencia: ag.properties.n,
          departamento: ag.properties.d,
          modo: fluvial ? 'Fluvial' : 'Terrestre',
          radioKm
        },
        geometry: {
          type: 'Polygon' as const,
          coordinates: [createCircleRing(lon, lat, radioKm)]
        }
      }
    })
  }
}

export function filterPointsWithin2h(
  collection: SimplePointCollection,
  agencies: AgencyFeature[]
): { filtered: SimplePointCollection; total: number; withinCount: number } {
  if (!agencies.length) {
    return {
      filtered: collection,
      total: collection.features.length,
      withinCount: collection.features.length
    }
  }

  // Pre-extract agency coordinates + squared degree bounding shortcut for fast filtering on 18k points
  const agMeta = agencies.map((a) => {
    const fluvial = isFluvialDepartment(a.properties.d)
    const maxKm = fluvial ? FLUVIAL_SPEED_KMH * 2 : TERRESTRIAL_SPEED_KMH * 2
    const maxDeg = maxKm / 100 // slight overestimate for fast pre-check
    return {
      lon: a.geometry.coordinates[0],
      lat: a.geometry.coordinates[1],
      maxKm,
      maxDeg
    }
  })

  const within: SimplePointFeature[] = []
  for (const f of collection.features) {
    const [lon, lat] = f.geometry.coordinates
    let ok = false
    for (let i = 0; i < agMeta.length; i++) {
      const a = agMeta[i]
      if (
        Math.abs(lat - a.lat) > a.maxDeg ||
        Math.abs(lon - a.lon) > a.maxDeg * 1.15
      ) {
        continue
      }
      if (haversineKm(lat, lon, a.lat, a.lon) <= a.maxKm) {
        ok = true
        break
      }
    }
    if (ok) within.push(f)
  }

  return {
    filtered: { type: 'FeatureCollection', features: within },
    total: collection.features.length,
    withinCount: within.length
  }
}

function seededRand(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 0x100000000
  }
}

/**
 * Deterministic fallback for Caja Trujillo existing clients (simulated SQL business units),
 * STRICTLY anchored to real official Caja Trujillo agencies and guaranteed within <= 2h coverage.
 * Deliberately concentrates penetration in Caja Trujillo's historic northern hubs and leaves
 * expansion corridors (Arequipa, Cusco, Junín, Ica, Puno, Tacna, Lima periphery) under-penetrated
 * so that Net Opportunity (Negocios - Clientes) accurately highlights unserved commercial density.
 */
export function buildFallbackExistingClientsGeoJson(
  agencies: AgencyFeature[] = []
): SimplePointCollection {
  const rubros = [
    'Restaurante / Menú',
    'Pollería',
    'Cevichería',
    'Puesto de abarrotes',
    'Juguería / Sanguchería',
    'Distribuidora mercado'
  ]
  const rand = seededRand(20261205)
  const features: SimplePointFeature[] = []
  let seq = 1

  // Target simulated existing-client penetration per department (only where real agencies exist)
  const deptWeight: Record<string, number> = {
    'LA LIBERTAD': 7,
    LAMBAYEQUE: 7,
    PIURA: 6,
    ANCASH: 6,
    CAJAMARCA: 3,
    LIMA: 3,
    'SAN MARTIN': 3,
    LORETO: 6, // Yurimaguas real agency only
    TUMBES: 3,
    HUANUCO: 2
    // Arequipa, Cusco, Junín, Ica, Puno, Tacna, Ayacucho, Apurímac, Moquegua, Pasco, Amazonas
    // intentionally have minimal/zero current penetration so Net Opportunity highlights real expansion whitespace.
  }

  if (agencies.length > 0) {
    for (const ag of agencies) {
      const depKey = normalizeDeptKey(ag.properties.d)
      const count = deptWeight[depKey] ?? 0
      if (count <= 0) continue

      const [agLon, agLat] = ag.geometry.coordinates
      const fluvial = isFluvialDepartment(ag.properties.d)
      // Strictly keep simulated clients well within <= 2h policy radius (<= 14 km fluvial, <= 24 km terrestrial)
      const maxKm = fluvial ? 14 : 24
      const degLat = maxKm / 111.32
      const degLon = maxKm / (111.32 * Math.max(0.25, Math.cos((agLat * Math.PI) / 180)))

      for (let i = 0; i < count; i++) {
        const angle = rand() * Math.PI * 2
        const frac = Math.pow(rand(), 0.78)
        const lat = Number((agLat + Math.sin(angle) * frac * degLat).toFixed(6))
        const lon = Number((agLon + Math.cos(angle) * frac * degLon).toFixed(6))
        const rubro = rubros[Math.floor(rand() * rubros.length)]
        const segRoll = rand()
        const segmento = segRoll < 0.3 ? 'AAA' : segRoll < 0.65 ? 'AA' : 'A'

        features.push({
          type: 'Feature',
          properties: {
            codigo: `CT-CLI-${String(seq).padStart(5, '0')}`,
            nombre: `Unidad de negocio ${rubro}`,
            rubro,
            agencia: ag.properties.n,
            departamento: ag.properties.d,
            segmento
          },
          geometry: {
            type: 'Point',
            coordinates: [lon, lat]
          }
        })
        seq++
      }
    }

    return { type: 'FeatureCollection', features }
  }

  return { type: 'FeatureCollection', features: [] }
}

export interface NetOpportunitySummary {
  geojson: SimplePointCollection
  topZones: Array<{
    key: string
    departamento: string
    agencia: string
    modo: 'Fluvial' | 'Terrestre'
    travelMinutes: number
    restaurantes: number
    mercados: number
    clientesActuales: number
    brechaNeta: number
    lon: number
    lat: number
  }>
}

/**
 * Computes Net Commercial Opportunity = (Restaurants + Weighted Markets) - Existing Caja Trujillo Clients,
 * strictly intersected with the <= 2h agency coverage policy.
 */
export function computeNetOpportunity(
  restaurants: SimplePointFeature[],
  markets: SimplePointFeature[],
  existingClients: SimplePointFeature[],
  agencies: AgencyFeature[]
): NetOpportunitySummary {
  const CELL_DEG = 0.045 // ~5 km grid cells

  const cells = new Map<
    string,
    {
      sumLon: number
      sumLat: number
      count: number
      restaurantes: number
      mercados: number
      clientes: number
      departamento: string
    }
  >()

  const keyFor = (lon: number, lat: number) =>
    `${Math.floor(lon / CELL_DEG)}:${Math.floor(lat / CELL_DEG)}`

  for (const f of restaurants) {
    const [lon, lat] = f.geometry.coordinates
    const k = keyFor(lon, lat)
    let c = cells.get(k)
    if (!c) {
      c = {
        sumLon: 0,
        sumLat: 0,
        count: 0,
        restaurantes: 0,
        mercados: 0,
        clientes: 0,
        departamento: String(f.properties?.d || '')
      }
      cells.set(k, c)
    }
    c.sumLon += lon
    c.sumLat += lat
    c.count += 1
    c.restaurantes += 1
    if (!c.departamento && f.properties?.d) {
      c.departamento = String(f.properties.d)
    }
  }

  for (const f of markets) {
    const [lon, lat] = f.geometry.coordinates
    const k = keyFor(lon, lat)
    let c = cells.get(k)
    if (!c) {
      c = {
        sumLon: 0,
        sumLat: 0,
        count: 0,
        restaurantes: 0,
        mercados: 0,
        clientes: 0,
        departamento: String(f.properties?.d || '')
      }
      cells.set(k, c)
    }
    c.sumLon += lon
    c.sumLat += lat
    c.count += 1
    c.mercados += 1
    if (!c.departamento && f.properties?.d) {
      c.departamento = String(f.properties.d)
    }
  }

  for (const f of existingClients) {
    const [lon, lat] = f.geometry.coordinates
    // Only count existing clients that comply with the <= 2h agency rule
    const cov = evaluateAgencyCoverage(lon, lat, agencies)
    if (!cov || !cov.withinPolicy) continue
    const k = keyFor(lon, lat)
    const c = cells.get(k)
    if (c) {
      c.clientes += 1
    }
  }

  const features: SimplePointFeature[] = []
  const zones: NetOpportunitySummary['topZones'] = []

  for (const [key, c] of cells.entries()) {
    const lon = c.sumLon / c.count
    const lat = c.sumLat / c.count
    const coverage = evaluateAgencyCoverage(lon, lat, agencies)
    if (!coverage || !coverage.withinPolicy) continue

    // Commercial demand minus existing client saturation (areas already covered by Caja Trujillo clients are subtracted out)
    const demandaBruta = c.restaurantes + c.mercados * 5
    const brechaNeta = Math.max(0, Math.round(demandaBruta - c.clientes * 12))
    if (brechaNeta <= 0) continue

    const weight = Math.min(1, Math.max(0.12, Math.log1p(brechaNeta) / 5.5))

    features.push({
      type: 'Feature',
      properties: {
        brechaNeta,
        weight,
        restaurantes: c.restaurantes,
        mercados: c.mercados,
        clientesActuales: c.clientes,
        agencia: coverage.agencyName,
        modo: coverage.mode,
        travelMinutes: coverage.travelMinutes,
        departamento: c.departamento || coverage.agencyDepartment
      },
      geometry: {
        type: 'Point',
        coordinates: [Number(lon.toFixed(5)), Number(lat.toFixed(5))]
      }
    })

    zones.push({
      key,
      departamento: c.departamento || coverage.agencyDepartment,
      agencia: coverage.agencyName,
      modo: coverage.mode,
      travelMinutes: coverage.travelMinutes,
      restaurantes: c.restaurantes,
      mercados: c.mercados,
      clientesActuales: c.clientes,
      brechaNeta,
      lon,
      lat
    })
  }

  zones.sort((a, b) => b.brechaNeta - a.brechaNeta)

  return {
    geojson: { type: 'FeatureCollection', features },
    topZones: zones.slice(0, 18)
  }
}

/**
 * Renders a crisp high-DPI MapLibre pin icon embedding the real Caja Trujillo logo (ZERO emojis).
 */
export async function buildCajaAgencyPinImageData(
  logoUrl = '/assets/logo-caja-trujillo.png'
): Promise<{ width: number; height: number; data: Uint8Array }> {
  const width = 56
  const height = 64
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return { width, height, data: new Uint8Array(width * height * 4) }
  }

  // Drop shadow
  ctx.save()
  ctx.shadowColor = 'rgba(28, 22, 21, 0.28)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 3

  // White outer pill + pointer
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.roundRect(4, 4, 48, 44, 12)
  ctx.fill()

  ctx.beginPath()
  ctx.moveTo(21, 46)
  ctx.lineTo(35, 46)
  ctx.lineTo(28, 59)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  // Crisp brand crimson inner frame
  ctx.fillStyle = '#D91416'
  ctx.beginPath()
  ctx.roundRect(7, 7, 42, 38, 9)
  ctx.fill()

  // Load and draw the real Caja Trujillo logo inside
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.crossOrigin = 'anonymous'
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = logoUrl
    })
    const padX = 9
    const maxW = 38
    const maxH = 26
    const scale = Math.min(maxW / img.width, maxH / img.height)
    const drawW = img.width * scale
    const drawH = img.height * scale
    const dx = padX + (maxW - drawW) / 2
    const dy = 7 + (38 - drawH) / 2
    ctx.drawImage(img, dx, dy, drawW, drawH)
  } catch {
    // Fallback crisp monogram if image fails
    ctx.fillStyle = '#FFFFFF'
    ctx.font = 'bold 16px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('CT', 28, 26)
  }

  const imageData = ctx.getImageData(0, 0, width, height)
  return {
    width,
    height,
    data: new Uint8Array(imageData.data.buffer)
  }
}
