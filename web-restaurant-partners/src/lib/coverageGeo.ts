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
 * Realistic regional penetration profile of Caja Trujillo (simulated SQL business-unit portfolio):
 * - Historic Northern & Central-North strongholds have HIGH current penetration (65%–76% -> Consolidated / Blue).
 * - Southern, Central-South, East/South Lima, and Jungle-edge expansion corridors with real agencies (<= 2h)
 *   have LOW current penetration (12%–26% -> True Net Opportunity / Emerald).
 */
export function getSimulatedPenetrationRate(
  dept: string | undefined | null,
  lat: number
): number {
  const d = normalizeDeptKey(dept)
  if (d === 'LIMA' || d === 'CALLAO') {
    // Historic Lima Norte / Centro stronghold vs. under-penetrated Lima Sur-Este expansion
    return lat > -12.11 ? 0.7 : 0.18
  }
  const byDept: Record<string, number> = {
    // Consolidated strongholds (high current penetration -> Blue)
    'LA LIBERTAD': 0.76,
    LAMBAYEQUE: 0.72,
    PIURA: 0.7,
    ANCASH: 0.68,
    CAJAMARCA: 0.69,
    TUMBES: 0.66,
    AMAZONAS: 0.64,
    LORETO: 0.65,
    ICA: 0.61,
    HUANUCO: 0.58,
    PUNO: 0.56,
    TACNA: 0.59,
    MOQUEGUA: 0.57,
    PASCO: 0.55,
    APURIMAC: 0.54,
    'SAN MARTIN': 0.58,
    // True Top Strategic Expansion Corridors (real agencies <= 2h, high business density, very low penetration -> Green)
    AREQUIPA: 0.15,
    CUSCO: 0.14,
    JUNIN: 0.17,
    AYACUCHO: 0.16
  }
  return byDept[d] ?? 0.58
}

/**
 * Builds a realistic, policy-compliant simulated portfolio of existing Caja Trujillo business-unit clients
 * anchored directly to real commercial density within <= 2h of the 111 official agencies.
 * Guarantees 100% spatial consistency: zero clients outside <= 2h agency coverage, and realistic
 * contrast between consolidated northern hubs vs. high-potential expansion corridors.
 */
export function buildSimulatedExistingClientsFromDensity(
  restaurants: SimplePointFeature[],
  markets: SimplePointFeature[],
  agencies: AgencyFeature[]
): SimplePointCollection {
  if (!agencies.length) return { type: 'FeatureCollection', features: [] }

  const rubros = [
    'Restaurante / Menú',
    'Pollería',
    'Cevichería',
    'Puesto de mercado',
    'Juguería / Sanguchería',
    'Distribuidora local'
  ]
  const rand = seededRand(20261205)
  const features: SimplePointFeature[] = []
  let seq = 1

  // Pre-compute fast agency bounding metadata
  const agMeta = agencies.map((a) => {
    const fluvial = isFluvialDepartment(a.properties.d)
    const maxKm = fluvial ? FLUVIAL_SPEED_KMH * 2 : TERRESTRIAL_SPEED_KMH * 2
    return {
      agency: a,
      lon: a.geometry.coordinates[0],
      lat: a.geometry.coordinates[1],
      maxKm,
      maxDeg: maxKm / 100
    }
  })

  const findNearestWithin = (lon: number, lat: number): AgencyFeature | null => {
    let best: AgencyFeature | null = null
    let bestKm = Infinity
    for (let i = 0; i < agMeta.length; i++) {
      const a = agMeta[i]
      if (
        Math.abs(lat - a.lat) > a.maxDeg ||
        Math.abs(lon - a.lon) > a.maxDeg * 1.15
      ) {
        continue
      }
      const km = haversineKm(lat, lon, a.lat, a.lon)
      if (km <= a.maxKm && km < bestKm) {
        bestKm = km
        best = a.agency
      }
    }
    return best
  }

  // Sample realistic existing clients from businesses strictly inside <= 2h coverage
  // Scale sampling factor (~0.32) so the simulated portfolio has ~2,500–3,500 crisp points on screen
  const allBusinesses = [...restaurants, ...markets]
  for (let i = 0; i < allBusinesses.length; i++) {
    const b = allBusinesses[i]
    const [lon, lat] = b.geometry.coordinates
    const nearest = findNearestWithin(lon, lat)
    if (!nearest) continue

    const dept = String(b.properties?.d || nearest.properties.d)
    const penetration = getSimulatedPenetrationRate(dept, lat)

    // Keep ~35% of penetrated businesses as visual SQL client markers (representing the portfolio distribution)
    if (rand() < penetration * 0.35) {
      const segRoll = rand()
      const segmento = segRoll < 0.3 ? 'AAA' : segRoll < 0.65 ? 'AA' : 'A'
      const rubro =
        String(b.properties?.k || '') ||
        rubros[Math.floor(rand() * rubros.length)]

      features.push({
        type: 'Feature',
        properties: {
          codigo: `CT-CLI-${String(seq).padStart(5, '0')}`,
          nombre: String(b.properties?.n || `Unidad de negocio ${rubro}`),
          rubro,
          agencia: nearest.properties.n,
          departamento: nearest.properties.d,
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

export interface NetOpportunitySummary {
  geojson: SimplePointCollection
  coveredGeojson: SimplePointCollection
  totals: {
    negociosEnCobertura: number
    clientesActuales: number
    negociosSinCubrir: number
    polosOportunidad: number
    polosCubiertos: number
  }
  topZones: Array<{
    key: string
    nombreZona: string
    departamento: string
    agencia: string
    modo: 'Fluvial' | 'Terrestre'
    travelMinutes: number
    restaurantes: number
    mercados: number
    negociosTotales: number
    clientesActuales: number
    penetracionPct: number
    brechaNeta: number
    lon: number
    lat: number
  }>
}

/**
 * Computes executive Net Commercial Opportunity = (Commercial Density within <= 2h) - (Existing Caja Trujillo Clients).
 * Groups into regional commercial poles (~28 km) and surfaces ONLY the genuine high-priority expansion poles
 * (high density + low penetration < 40%) contrasted cleanly against consolidated blue hubs (>= 50% penetration),
 * so the map answers "Where are the real untapped opportunities?" with ~12–16 clear targets instead of painting all Peru green.
 */
export function computeNetOpportunity(
  restaurants: SimplePointFeature[],
  markets: SimplePointFeature[],
  existingClients: SimplePointFeature[],
  agencies: AgencyFeature[]
): NetOpportunitySummary {
  // ~28 km regional corridor grid so national view displays crisp, non-overlapping strategic poles
  const CELL_DEG = 0.26

  const cells = new Map<
    string,
    {
      sumLon: number
      sumLat: number
      count: number
      restaurantes: number
      mercados: number
      clientesMuestra: number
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
        clientesMuestra: 0,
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
        clientesMuestra: 0,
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

  let totalSimulatedClients = 0
  for (const f of existingClients) {
    const [lon, lat] = f.geometry.coordinates
    const cov = evaluateAgencyCoverage(lon, lat, agencies)
    if (!cov || !cov.withinPolicy) continue
    totalSimulatedClients += 1

    const k = keyFor(lon, lat)
    const c = cells.get(k)
    if (c) {
      c.clientesMuestra += 1
    }
  }

  const gapFeatures: SimplePointFeature[] = []
  const coveredFeatures: SimplePointFeature[] = []
  const zones: NetOpportunitySummary['topZones'] = []
  let negociosEnCobertura = 0
  let negociosSinCubrir = 0

  for (const [key, c] of cells.entries()) {
    const lon = c.sumLon / c.count
    const lat = c.sumLat / c.count
    const coverage = evaluateAgencyCoverage(lon, lat, agencies)
    if (!coverage || !coverage.withinPolicy) continue

    const negociosTotales = c.restaurantes + c.mercados
    negociosEnCobertura += negociosTotales
    if (negociosTotales < 35) continue // Ignore tiny rural clusters at strategic pole level

    // Reconstruct estimated portfolio penetration from the 35% visual client sample
    const clientesEstimados = Math.min(
      negociosTotales,
      Math.round(c.clientesMuestra / 0.35)
    )
    const penetracionPct = Math.min(
      95,
      Math.round((clientesEstimados / Math.max(1, negociosTotales)) * 100)
    )
    const brechaNeta = Math.max(0, negociosTotales - clientesEstimados)
    const nombreZona = coverage.agencyName.replace(/^Agencia\s+/i, '')

    // CASE A: Consolidated Caja Trujillo Hub (>= 50% penetration -> BLUE, subtracted from opportunity!)
    if (penetracionPct >= 50) {
      coveredFeatures.push({
        type: 'Feature',
        properties: {
          nombreZona,
          clientesActuales: clientesEstimados,
          negociosTotales,
          restaurantes: c.restaurantes,
          mercados: c.mercados,
          penetracionPct,
          agencia: coverage.agencyName,
          departamento: c.departamento || coverage.agencyDepartment,
          label: `${penetracionPct}%`
        },
        geometry: {
          type: 'Point',
          coordinates: [Number(lon.toFixed(5)), Number(lat.toFixed(5))]
        }
      })
      continue
    }

    // CASE B: True Strategic Opportunity Pole (High density >= 180 businesses AND low penetration <= 30%)
    if (negociosTotales >= 180 && penetracionPct <= 30 && brechaNeta >= 150) {
      zones.push({
        key,
        nombreZona,
        departamento: c.departamento || coverage.agencyDepartment,
        agencia: coverage.agencyName,
        modo: coverage.mode,
        travelMinutes: coverage.travelMinutes,
        restaurantes: c.restaurantes,
        mercados: c.mercados,
        negociosTotales,
        clientesActuales: clientesEstimados,
        penetracionPct,
        brechaNeta,
        lon,
        lat
      })
    }
  }

  // Deduplicate green opportunity poles by region/proximity (keep the #1 strongest pole per department, max 6 nationwide)
  zones.sort((a, b) => b.brechaNeta - a.brechaNeta)
  const seenGapDepts = new Set<string>()
  const topStrategicZones: NetOpportunitySummary['topZones'] = []

  for (const z of zones) {
    const dKey = normalizeDeptKey(z.departamento)
    if (seenGapDepts.has(dKey)) continue
    seenGapDepts.add(dKey)
    topStrategicZones.push(z)
    if (topStrategicZones.length >= 6) break
  }

  for (const z of topStrategicZones) {
    negociosSinCubrir += z.brechaNeta
    const weight = Math.min(1, Math.max(0.35, Math.log1p(z.brechaNeta) / 6.8))
    const label =
      z.brechaNeta >= 1000
        ? `+${(z.brechaNeta / 1000).toFixed(1)}k`
        : `+${z.brechaNeta}`

    gapFeatures.push({
      type: 'Feature',
      properties: {
        nombreZona: z.nombreZona,
        brechaNeta: z.brechaNeta,
        label,
        weight,
        negociosTotales: z.negociosTotales,
        restaurantes: z.restaurantes,
        mercados: z.mercados,
        clientesActuales: z.clientesActuales,
        penetracionPct: z.penetracionPct,
        agencia: z.agencia,
        modo: z.modo,
        travelMinutes: z.travelMinutes,
        departamento: z.departamento
      },
      geometry: {
        type: 'Point',
        coordinates: [Number(z.lon.toFixed(5)), Number(z.lat.toFixed(5))]
      }
    })
  }

  // Also deduplicate blue consolidated hubs to 1 clean marker per department so labels never overlap
  coveredFeatures.sort(
    (a, b) =>
      Number(b.properties.negociosTotales || 0) -
      Number(a.properties.negociosTotales || 0)
  )
  const seenBlueDepts = new Set<string>()
  const cleanCoveredFeatures: SimplePointFeature[] = []
  for (const f of coveredFeatures) {
    const dKey = normalizeDeptKey(String(f.properties.departamento || ''))
    if (seenBlueDepts.has(dKey)) continue
    seenBlueDepts.add(dKey)
    cleanCoveredFeatures.push(f)
  }

  return {
    geojson: { type: 'FeatureCollection', features: gapFeatures },
    coveredGeojson: { type: 'FeatureCollection', features: cleanCoveredFeatures },
    totals: {
      negociosEnCobertura,
      clientesActuales: totalSimulatedClients,
      negociosSinCubrir,
      polosOportunidad: gapFeatures.length,
      polosCubiertos: cleanCoveredFeatures.length
    },
    topZones: topStrategicZones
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
