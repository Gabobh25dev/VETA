<script lang="ts">
  import {
    buildCajaAgencyPinImageData,
    buildCoverageCirclesGeoJson,
    buildFallbackExistingClientsGeoJson,
    computeNetOpportunity,
    evaluateAgencyCoverage,
    filterPointsWithin2h,
    formatTravelDuration,
    isFluvialDepartment,
    type AgencyFeature,
    type AgencyFeatureCollection,
    type NetOpportunitySummary,
    type SimplePointCollection
  } from '@/lib/coverageGeo'
  import {
    API_BASE_URL,
    CDN_BASE_URL,
    createCartoLightStyle,
    formatNumber,
    titleCaseEs,
    type DepartamentoSummary,
    type ResumenNacional
  } from '@/lib/vetaApi'
  import {
    ArrowLeft,
    Building2,
    Flame,
    Layers,
    Radar,
    Search,
    ShieldCheck,
    Store,
    Utensils
  } from 'lucide-svelte'
  import * as maplibregl from 'maplibre-gl'
  import 'maplibre-gl/dist/maplibre-gl.css'
  import { onMount } from 'svelte'

  type AnalysisMode = 'density' | 'clients' | 'net_gap'

  interface DistrictFeatureProps {
    ubigeo: string
    distrito: string
    provincia: string
    departamento: string
    mercadosCenama: number
    puestosFijos: number
    puestosActivos: number
    bbox?: [number, number, number, number]
  }

  let mapContainer = $state<HTMLDivElement | null>(null)
  let mapInstance: maplibregl.Map | null = null
  let activePopup: maplibregl.Popup | null = null

  let resumen = $state<ResumenNacional | null>(null)
  let loading = $state(true)
  let loadError = $state('')

  let selectedDept = $state<DepartamentoSummary | null>(null)
  let deptDistricts = $state<DistrictFeatureProps[]>([])
  let loadingDistricts = $state(false)
  let searchQuery = $state('')

  // Map analysis mode (MEJORAS_PENDIENTES §1.2)
  let analysisMode = $state<AnalysisMode>('density')

  // Layer toggles (§1.1 + §1.2)
  let showRestaurants = $state(true)
  let showMarkets = $state(true)
  let showAgencies = $state(true)
  let showCoverage2h = $state(true)
  let showCoveredInGap = $state(true)
  let showBusinessesInGap = $state(false)
  let onlyWithin2h = $state(false)
  let showPolygons = $state(true)
  let heatmapMode = $state(false)

  // Loaded spatial datasets for dynamic filtering & inspection
  let agenciesList = $state<AgencyFeature[]>([])
  let allRestaurantsGeo: SimplePointCollection | null = null
  let withinRestaurantsGeo: SimplePointCollection | null = null
  let allMarketsGeo: SimplePointCollection | null = null
  let withinMarketsGeo: SimplePointCollection | null = null
  let existingClientsCount = $state(0)
  let withinStats = $state({
    restWithin: 0,
    restTotal: 0,
    mercWithin: 0,
    mercTotal: 0
  })
  let netOpportunity = $state<NetOpportunitySummary | null>(null)

  const RESTAURANT_TYPE_LABELS: Record<string, string> = {
    r: 'Restaurante',
    f: 'Comida rápida',
    c: 'Cafetería',
    p: 'Patio de comidas'
  }

  const coveragePct = $derived.by(() => {
    const tot = withinStats.restTotal + withinStats.mercTotal
    if (!tot) return 0
    return Math.round(
      ((withinStats.restWithin + withinStats.mercWithin) / tot) * 100
    )
  })

  const filteredDepartamentos = $derived.by(() => {
    if (!resumen) return []
    const q = searchQuery.trim().toLowerCase()
    const list = [...resumen.departamentos].sort(
      (a, b) =>
        b.restaurantesOsm +
        b.mercadosCenama * 8 -
        (a.restaurantesOsm + a.mercadosCenama * 8)
    )
    if (!q) return list
    return list.filter((d) => d.departamento.toLowerCase().includes(q))
  })

  const filteredDistricts = $derived.by(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = [...deptDistricts].sort(
      (a, b) => b.puestosActivos - a.puestosActivos
    )
    if (!q) return list
    return list.filter(
      (d) =>
        d.distrito.toLowerCase().includes(q) ||
        d.provincia.toLowerCase().includes(q)
    )
  })

  const maxDeptMetric = $derived(
    filteredDepartamentos.length > 0
      ? Math.max(
          1,
          ...filteredDepartamentos.map(
            (d) => d.restaurantesOsm + d.mercadosCenama
          )
        )
      : 1
  )

  const maxDistrictPuestos = $derived(
    filteredDistricts.length > 0
      ? Math.max(1, ...filteredDistricts.map((d) => d.puestosActivos))
      : 1
  )

  const maxNetGapScore = $derived(
    netOpportunity && netOpportunity.topZones.length > 0
      ? Math.max(1, ...netOpportunity.topZones.map((z) => z.brechaNeta))
      : 1
  )

  function setLayerVis(layerId: string, visible: boolean) {
    if (!mapInstance || !mapInstance.getLayer(layerId)) return
    mapInstance.setLayoutProperty(
      layerId,
      'visibility',
      visible ? 'visible' : 'none'
    )
  }

  function syncFilteredPointSources() {
    if (!mapInstance || !allRestaurantsGeo || !allMarketsGeo) return
    const restData =
      onlyWithin2h && withinRestaurantsGeo
        ? withinRestaurantsGeo
        : allRestaurantsGeo
    const mercData =
      onlyWithin2h && withinMarketsGeo ? withinMarketsGeo : allMarketsGeo

    const rSrc = mapInstance.getSource('restaurantes') as
      | maplibregl.GeoJSONSource
      | undefined
    const rRaw = mapInstance.getSource('restaurantes-raw') as
      | maplibregl.GeoJSONSource
      | undefined
    const mSrc = mapInstance.getSource('mercados') as
      | maplibregl.GeoJSONSource
      | undefined
    const mRaw = mapInstance.getSource('mercados-raw') as
      | maplibregl.GeoJSONSource
      | undefined

    rSrc?.setData(restData)
    rRaw?.setData(restData)
    mSrc?.setData(mercData)
    mRaw?.setData(mercData)
  }

  function syncLayerVisibility() {
    if (!mapInstance) return

    const isDensity = analysisMode === 'density'
    const isClients = analysisMode === 'clients'
    const isNetGap = analysisMode === 'net_gap'

    // Density layers (restaurants & markets)
    setLayerVis(
      'restaurantes-clusters',
      isDensity && showRestaurants && !heatmapMode
    )
    setLayerVis(
      'restaurantes-cluster-count',
      isDensity && showRestaurants && !heatmapMode
    )
    setLayerVis(
      'restaurantes-point',
      isDensity && showRestaurants && !heatmapMode
    )
    setLayerVis('restaurantes-heat', isDensity && showRestaurants && heatmapMode)

    setLayerVis('mercados-clusters', isDensity && showMarkets && !heatmapMode)
    setLayerVis(
      'mercados-cluster-count',
      isDensity && showMarkets && !heatmapMode
    )
    setLayerVis('mercados-point', isDensity && showMarkets && !heatmapMode)
    setLayerVis('mercados-heat', isDensity && showMarkets && heatmapMode)

    // Existing Caja Trujillo Clients (simulated SQL) layers
    setLayerVis('clients-heat', isClients)
    setLayerVis('clients-point', isClients)

    // Net Opportunity (Businesses - Clients, <= 2h) layers:
    //  1) Emerald bubbles + numbers = Unserved commercial opportunity (Brecha real)
    //  2) Blue circles = Zones ALREADY covered by Caja Trujillo clients (visually subtracted)
    //  3) Optional muted businesses backdrop to compare directly
    setLayerVis('net-gap-heat', isNetGap)
    setLayerVis('net-gap-covered', isNetGap && showCoveredInGap)
    setLayerVis('net-gap-covered-label', isNetGap && showCoveredInGap)
    setLayerVis('net-gap-point', isNetGap)
    setLayerVis('net-gap-label', isNetGap)
    setLayerVis('restaurantes-point', (isDensity && showRestaurants && !heatmapMode) || (isNetGap && showBusinessesInGap))
    setLayerVis('mercados-point', (isDensity && showMarkets && !heatmapMode) || (isNetGap && showBusinessesInGap))

    // 111 Agencies + 2h Coverage policy buffers
    setLayerVis('cobertura-2h-fill', showCoverage2h)
    setLayerVis('cobertura-2h-line', showCoverage2h)
    setLayerVis('agencias-pin', showAgencies && !isNetGap)

    // Administrative boundaries
    setLayerVis('dept-fill', showPolygons && !selectedDept && isDensity)
    setLayerVis('dept-line', showPolygons)
    setLayerVis('dist-fill', showPolygons && Boolean(selectedDept) && isDensity)
    setLayerVis('dist-line', showPolygons && Boolean(selectedDept))
  }

  function buildCoverageBadgeHtml(lon: number, lat: number): string {
    const cov = evaluateAgencyCoverage(lon, lat, agenciesList)
    if (!cov) return ''

    const statusBg = cov.withinPolicy ? '#E6F5F0' : '#FDECEC'
    const statusFg = cov.withinPolicy ? '#0F6E56' : '#B80F12'
    const statusText = cov.withinPolicy
      ? 'Dentro de política (≤ 2h)'
      : 'Fuera de política (> 2h — no atendible)'

    return `
      <div style="margin-top:8px;padding-top:8px;border-top:1px solid #EAE2D9;">
        <div style="font-size:10px;font-weight:700;color:#574B48;text-transform:uppercase;letter-spacing:0.03em;">
          Agencia Caja Trujillo asignada
        </div>
        <div style="font-size:12px;font-weight:700;color:#1C1615;margin-top:2px;">
          ${cov.agencyName}
        </div>
        <div style="font-size:11px;color:#574B48;margin-top:2px;">
          ${cov.distanceKm} km · ~${formatTravelDuration(cov.travelMinutes)} (${cov.mode})
        </div>
        <div style="display:inline-block;margin-top:6px;padding:3px 7px;border-radius:6px;background:${statusBg};color:${statusFg};font-size:11px;font-weight:700;">
          ${statusText}
        </div>
      </div>
    `
  }

  async function selectDepartment(dept: DepartamentoSummary) {
    selectedDept = dept
    searchQuery = ''
    activePopup?.remove()

    if (mapInstance && Array.isArray(dept.bbox) && dept.bbox.length === 4) {
      mapInstance.fitBounds(
        [
          [dept.bbox[0], dept.bbox[1]],
          [dept.bbox[2], dept.bbox[3]]
        ],
        { padding: 48, duration: 750 }
      )
    }

    loadingDistricts = true
    deptDistricts = []
    try {
      const res = await fetch(`${CDN_BASE_URL}/${dept.distritosUrl}`)
      if (!res.ok) throw new Error('No se pudieron cargar los distritos')
      const geojson = await res.json()
      const src = mapInstance?.getSource('distritos') as
        | maplibregl.GeoJSONSource
        | undefined
      src?.setData(geojson)

      deptDistricts = (geojson.features ?? []).map(
        (f: { properties: DistrictFeatureProps }) => f.properties
      )
    } catch {
      deptDistricts = []
    } finally {
      loadingDistricts = false
      syncLayerVisibility()
    }
  }

  function resetToNational() {
    selectedDept = null
    deptDistricts = []
    searchQuery = ''
    activePopup?.remove()

    const src = mapInstance?.getSource('distritos') as
      | maplibregl.GeoJSONSource
      | undefined
    src?.setData({ type: 'FeatureCollection', features: [] })

    mapInstance?.flyTo({
      center: [-75.4, -9.3],
      zoom: 4.8,
      duration: 700
    })
    syncLayerVisibility()
  }

  function focusDistrict(dist: DistrictFeatureProps) {
    if (!mapInstance || !dist.bbox || dist.bbox.length !== 4) return
    mapInstance.fitBounds(
      [
        [dist.bbox[0], dist.bbox[1]],
        [dist.bbox[2], dist.bbox[3]]
      ],
      { padding: 56, duration: 650 }
    )
  }

  function focusPoint(lon: number, lat: number, zoom = 11.5) {
    mapInstance?.flyTo({
      center: [lon, lat],
      zoom,
      duration: 700
    })
  }

  function attachMapInteractions(map: maplibregl.Map) {
    const pointerLayers = [
      'dept-fill',
      'dist-fill',
      'restaurantes-clusters',
      'restaurantes-point',
      'mercados-clusters',
      'mercados-point',
      'agencias-pin',
      'clients-point',
      'net-gap-covered',
      'net-gap-point'
    ]

    for (const layer of pointerLayers) {
      map.on('mouseenter', layer, () => {
        map.getCanvas().style.cursor = 'pointer'
      })
      map.on('mouseleave', layer, () => {
        map.getCanvas().style.cursor = ''
      })
    }

    // Zoom into clusters
    const handleClusterClick = (sourceId: string, layerId: string) => {
      map.on('click', layerId, async (e) => {
        const feature = e.features?.[0]
        if (!feature || feature.geometry.type !== 'Point') return
        const clusterId = feature.properties?.cluster_id
        const src = map.getSource(sourceId) as
          | maplibregl.GeoJSONSource
          | undefined
        if (!src || clusterId === undefined) return
        try {
          const zoom = await src.getClusterExpansionZoom(clusterId)
          map.easeTo({
            center: feature.geometry.coordinates as [number, number],
            zoom: Math.min(zoom + 0.5, 16),
            duration: 450
          })
        } catch {
          // ignore
        }
      })
    }

    handleClusterClick('restaurantes', 'restaurantes-clusters')
    handleClusterClick('mercados', 'mercados-clusters')

    // Official Caja Trujillo Agency popup (with real logo)
    map.on('click', 'agencias-pin', (e) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const p = feature.properties ?? {}
      const fluvial = isFluvialDepartment(String(p.d || ''))
      const policyLabel = fluvial
        ? 'Cobertura Fluvial ≤ 2h (~42 km)'
        : 'Cobertura Terrestre ≤ 2h (~90 km)'
      const mapsLink = p.maps
        ? `<a href="${p.maps}" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:8px;font-size:11px;font-weight:700;color:#B80F12;text-decoration:underline;">Abrir ubicación en Google Maps</a>`
        : ''

      activePopup?.remove()
      activePopup = new maplibregl.Popup({ offset: 18, maxWidth: '280px' })
        .setLngLat(feature.geometry.coordinates as [number, number])
        .setHTML(
          `<div style="font-family:'Work Sans',sans-serif;color:#1C1615;">
            <div style="display:flex;align-items:center;gap:8px;padding-bottom:6px;border-bottom:1px solid #EAE2D9;">
              <img src="/assets/logo-caja-trujillo.png" alt="Caja Trujillo" style="height:18px;width:auto;border-radius:3px;" />
              <span style="font-size:10px;font-weight:700;color:#B80F12;text-transform:uppercase;">Agencia Oficial</span>
            </div>
            <div style="font-size:14px;font-weight:700;margin-top:6px;">${p.n || 'Agencia Caja Trujillo'}</div>
            <div style="font-size:12px;color:#574B48;margin-top:3px;">${p.dir || 'Dirección no registrada'}</div>
            <div style="font-size:11px;color:#574B48;margin-top:2px;">${titleCaseEs(String(p.d || ''))}${p.tel ? ` · Tel. ${p.tel}` : ''}</div>
            <div style="display:inline-block;margin-top:7px;padding:3px 7px;border-radius:6px;background:${fluvial ? '#E6F4F6' : '#E6F5F0'};color:${fluvial ? '#0D5E6B' : '#0F6E56'};font-size:11px;font-weight:700;">
              ${policyLabel}
            </div>
            <div>${mapsLink}</div>
          </div>`
        )
        .addTo(map)
    })

    // Individual restaurant popup with assigned agency & <= 2h coverage
    map.on('click', 'restaurantes-point', (e) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const [lon, lat] = feature.geometry.coordinates as [number, number]
      const p = feature.properties ?? {}
      const typeLabel = RESTAURANT_TYPE_LABELS[String(p.t)] || 'Gastronomía'
      const cuisine = p.k ? ` · ${p.k}` : ''
      activePopup?.remove()
      activePopup = new maplibregl.Popup({ offset: 12, maxWidth: '280px' })
        .setLngLat([lon, lat])
        .setHTML(
          `<div style="font-family:'Work Sans',sans-serif;color:#1C1615;">
            <div style="font-size:11px;font-weight:700;color:#B80F12;text-transform:uppercase;">${typeLabel}${cuisine}</div>
            <div style="font-size:14px;font-weight:700;margin-top:2px;">${p.n || 'Local gastronómico'}</div>
            <div style="font-size:12px;color:#574B48;margin-top:3px;">${titleCaseEs(String(p.d || ''))}</div>
            ${buildCoverageBadgeHtml(lon, lat)}
          </div>`
        )
        .addTo(map)
    })

    // Individual market popup with assigned agency & <= 2h coverage
    map.on('click', 'mercados-point', (e) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const [lon, lat] = feature.geometry.coordinates as [number, number]
      const p = feature.properties ?? {}
      activePopup?.remove()
      activePopup = new maplibregl.Popup({ offset: 12, maxWidth: '280px' })
        .setLngLat([lon, lat])
        .setHTML(
          `<div style="font-family:'Work Sans',sans-serif;color:#1C1615;">
            <div style="font-size:11px;font-weight:700;color:#7A4D00;text-transform:uppercase;">Mercado de abastos</div>
            <div style="font-size:14px;font-weight:700;margin-top:2px;">${p.n || 'Mercado'}</div>
            <div style="font-size:12px;color:#574B48;margin-top:3px;">${p.c ? `${p.c}, ` : ''}${titleCaseEs(String(p.d || ''))}</div>
            ${buildCoverageBadgeHtml(lon, lat)}
          </div>`
        )
        .addTo(map)
    })

    // Existing Caja Trujillo Client popup (simulated SQL)
    map.on('click', 'clients-point', (e) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const p = feature.properties ?? {}
      activePopup?.remove()
      activePopup = new maplibregl.Popup({ offset: 12, maxWidth: '270px' })
        .setLngLat(feature.geometry.coordinates as [number, number])
        .setHTML(
          `<div style="font-family:'Work Sans',sans-serif;color:#1C1615;">
            <div style="font-size:10px;font-weight:700;color:#0F6E56;text-transform:uppercase;">Cliente actual Caja Trujillo (simulado)</div>
            <div style="font-size:13px;font-weight:700;margin-top:3px;">${p.nombre || 'Unidad de negocio'}</div>
            <div style="font-size:11px;color:#574B48;margin-top:3px;">${p.rubro || ''} · Segmento ${p.segmento || 'AA'}</div>
            <div style="font-size:11px;color:#3A302E;margin-top:5px;">
              <strong>Agencia:</strong> ${p.agencia || '—'}<br/>
              <strong>Código SQL:</strong> ${p.codigo || '—'}
            </div>
          </div>`
        )
        .addTo(map)
    })

    // Already Covered Zone popup (Blue circle in Net Gap mode)
    map.on('click', 'net-gap-covered', (e) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const p = feature.properties ?? {}
      activePopup?.remove()
      activePopup = new maplibregl.Popup({ offset: 12, maxWidth: '280px' })
        .setLngLat(feature.geometry.coordinates as [number, number])
        .setHTML(
          `<div style="font-family:'Work Sans',sans-serif;color:#1C1615;">
            <div style="font-size:10px;font-weight:700;color:#1B4D7A;text-transform:uppercase;">Zona ya cubierta por Caja Trujillo (simulado)</div>
            <div style="font-size:14px;font-weight:700;margin-top:2px;">${p.agencia || 'Polo cubierto'}</div>
            <div style="font-size:12px;color:#3A302E;margin-top:6px;">
              Clientes actuales en zona: <strong>${formatNumber(Number(p.clientesActuales))}</strong><br/>
              Negocios mapeados: <strong>${formatNumber(Number(p.negociosTotales))}</strong> (${formatNumber(Number(p.restaurantes))} rest · ${formatNumber(Number(p.mercados))} merc)
            </div>
            <div style="display:inline-block;margin-top:7px;padding:3px 7px;border-radius:6px;background:#E8F1F8;color:#1B4D7A;font-size:11px;font-weight:700;">
              Penetración estimada: ${p.penetracionPct}% (descontada de la brecha)
            </div>
          </div>`
        )
        .addTo(map)
    })

    // Net Opportunity pole popup (Emerald bubble)
    map.on('click', 'net-gap-point', (e) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const p = feature.properties ?? {}
      activePopup?.remove()
      activePopup = new maplibregl.Popup({ offset: 14, maxWidth: '295px' })
        .setLngLat(feature.geometry.coordinates as [number, number])
        .setHTML(
          `<div style="font-family:'Work Sans',sans-serif;color:#1C1615;">
            <div style="font-size:10px;font-weight:700;color:#059669;text-transform:uppercase;">Oportunidad Neta · Brecha sin cubrir (≤ 2h)</div>
            <div style="font-size:15px;font-weight:800;margin-top:2px;">${p.nombreZona || p.agencia} (${titleCaseEs(String(p.departamento || ''))})</div>
            <div style="margin-top:7px;padding:7px 9px;border-radius:8px;background:#ECFDF5;border:1px solid #A7F3D0;font-size:12px;color:#065F46;">
              <div><strong>${formatNumber(Number(p.negociosTotales))}</strong> negocios (${formatNumber(Number(p.restaurantes))} rest · ${formatNumber(Number(p.mercados))} merc)</div>
              <div><strong>− ${formatNumber(Number(p.clientesActuales))}</strong> clientes Caja actuales (penetración ${p.penetracionPct}%)</div>
              <div style="margin-top:4px;padding-top:4px;border-top:1px solid #A7F3D0;font-weight:800;">= +${formatNumber(Number(p.brechaNeta))} negocios potenciales libres</div>
            </div>
            <div style="margin-top:6px;font-size:11px;color:#574B48;">
              Atendible desde <strong>${p.agencia}</strong> (~${formatTravelDuration(Number(p.travelMinutes))}, ${p.modo})
            </div>
          </div>`
        )
        .addTo(map)
    })

    // Department polygon click
    map.on('click', 'dept-fill', (e) => {
      const topHits = map.queryRenderedFeatures(e.point, {
        layers: [
          'agencias-pin',
          'restaurantes-clusters',
          'restaurantes-point',
          'mercados-clusters',
          'mercados-point'
        ]
      })
      if (topHits.length > 0) return
      const props = e.features?.[0]?.properties
      if (!props || !resumen) return
      const match = resumen.departamentos.find((d) => d.ccdd === props.ccdd)
      if (match) {
        void selectDepartment(match)
      }
    })

    // District polygon popup
    map.on('click', 'dist-fill', (e) => {
      const topHits = map.queryRenderedFeatures(e.point, {
        layers: [
          'agencias-pin',
          'restaurantes-clusters',
          'restaurantes-point',
          'mercados-clusters',
          'mercados-point'
        ]
      })
      if (topHits.length > 0) return
      const p = e.features?.[0]?.properties
      if (!p) return
      activePopup?.remove()
      activePopup = new maplibregl.Popup({ offset: 10, maxWidth: '260px' })
        .setLngLat(e.lngLat)
        .setHTML(
          `<div style="font-family:'Work Sans',sans-serif;color:#1C1615;">
            <div style="font-size:11px;font-weight:700;color:#574B48;text-transform:uppercase;">${titleCaseEs(String(p.provincia || ''))}</div>
            <div style="font-size:14px;font-weight:700;margin-top:2px;">${titleCaseEs(String(p.distrito || ''))}</div>
            <div style="font-size:12px;color:#3A302E;margin-top:6px;">
              <strong>${formatNumber(Number(p.mercadosCenama))}</strong> mercados CENAMA<br/>
              <strong>${formatNumber(Number(p.puestosActivos))}</strong> puestos activos
            </div>
            ${buildCoverageBadgeHtml(e.lngLat.lng, e.lngLat.lat)}
          </div>`
        )
        .addTo(map)
    })
  }

  $effect(() => {
    void analysisMode
    void showRestaurants
    void showMarkets
    void showAgencies
    void showCoverage2h
    void showCoveredInGap
    void showBusinessesInGap
    void showPolygons
    void heatmapMode
    void selectedDept
    syncLayerVisibility()
  })

  $effect(() => {
    void onlyWithin2h
    syncFilteredPointSources()
  })

  onMount(() => {
    let alive = true

    const init = async () => {
      loading = true
      loadError = ''
      try {
        const [
          resumenRes,
          deptRes,
          mercadosRes,
          restaurantesRes,
          agenciasRes,
          clientsRes
        ] = await Promise.all([
          fetch(`${CDN_BASE_URL}/data/resumen-nacional.json`),
          fetch(`${CDN_BASE_URL}/geo/departamentos.geojson`),
          fetch(`${CDN_BASE_URL}/points/peru-mercados.geojson`),
          fetch(`${CDN_BASE_URL}/points/peru-restaurantes.geojson`),
          fetch(`${CDN_BASE_URL}/points/peru-agencias-cajatrujillo.geojson`),
          fetch(`${API_BASE_URL}/api/analytics/existing-clients`).catch(
            () => null
          )
        ])

        if (
          !resumenRes.ok ||
          !deptRes.ok ||
          !mercadosRes.ok ||
          !restaurantesRes.ok ||
          !agenciasRes.ok
        ) {
          throw new Error('No se pudieron descargar las capas desde el CDN R2.')
        }

        const [
          resumenData,
          deptGeo,
          mercadosGeo,
          restaurantesGeo,
          agenciasGeo
        ] = (await Promise.all([
          resumenRes.json(),
          deptRes.json(),
          mercadosRes.json(),
          restaurantesRes.json(),
          agenciasRes.json()
        ])) as [
          ResumenNacional,
          GeoJSON.FeatureCollection,
          SimplePointCollection,
          SimplePointCollection,
          AgencyFeatureCollection
        ]

        // Load existing clients from backend SQL endpoint (or fallback anchored to the 111 real agencies)
        // and STRICTLY enforce the <= 2h agency policy so no client ever appears outside real agency coverage.
        let rawExistingClientsGeo: SimplePointCollection
        if (clientsRes && clientsRes.ok) {
          const payload = await clientsRes.json()
          rawExistingClientsGeo =
            payload?.geojson?.features?.length > 0
              ? (payload.geojson as SimplePointCollection)
              : buildFallbackExistingClientsGeoJson(agenciasGeo.features)
        } else {
          rawExistingClientsGeo = buildFallbackExistingClientsGeoJson(
            agenciasGeo.features
          )
        }

        const existingClientsGeo = filterPointsWithin2h(
          rawExistingClientsGeo,
          agenciasGeo.features
        ).filtered

        if (!alive || !mapContainer) return

        resumen = resumenData
        agenciesList = agenciasGeo.features
        existingClientsCount = existingClientsGeo.features.length
        allRestaurantsGeo = restaurantesGeo
        allMarketsGeo = mercadosGeo

        // Pre-compute <= 2h filtered subsets and Net Opportunity (Negocios - Clientes)
        const restCov = filterPointsWithin2h(restaurantesGeo, agenciesList)
        const mercCov = filterPointsWithin2h(mercadosGeo, agenciesList)
        withinRestaurantsGeo = restCov.filtered
        withinMarketsGeo = mercCov.filtered
        withinStats = {
          restWithin: restCov.withinCount,
          restTotal: restCov.total,
          mercWithin: mercCov.withinCount,
          mercTotal: mercCov.total
        }

        const coverageCirclesGeo = buildCoverageCirclesGeoJson(agenciesList)
        const netGapResult = computeNetOpportunity(
          restaurantesGeo.features,
          mercadosGeo.features,
          existingClientsGeo.features,
          agenciesList
        )
        netOpportunity = netGapResult

        const agencyPinImage = await buildCajaAgencyPinImageData(
          '/assets/logo-caja-trujillo.png'
        )
        if (!alive || !mapContainer) return

        maplibregl.setWorkerUrl('/assets/maplibre-gl-worker.mjs')
        const map = new maplibregl.Map({
          container: mapContainer,
          style: createCartoLightStyle(true),
          center: [-75.4, -9.3],
          zoom: 4.8,
          minZoom: 4,
          maxZoom: 17
        })
        map.addControl(
          new maplibregl.NavigationControl({ showCompass: false }),
          'bottom-right'
        )
        mapInstance = map

        let layersReady = false
        const setupLayers = () => {
          if (!alive || layersReady) return
          layersReady = true
          try {
            if (!map.hasImage('caja-agency-pin')) {
              map.addImage('caja-agency-pin', agencyPinImage, {
                pixelRatio: 2
              })
            }

            map.addSource('departamentos', {
              type: 'geojson',
              data: deptGeo
            })
            map.addSource('distritos', {
              type: 'geojson',
              data: { type: 'FeatureCollection', features: [] }
            })
            map.addSource('cobertura-2h', {
              type: 'geojson',
              data: coverageCirclesGeo
            })
            map.addSource('agencias', {
              type: 'geojson',
              data: agenciasGeo
            })
            map.addSource('existing-clients', {
              type: 'geojson',
              data: existingClientsGeo
            })
            map.addSource('net-gap', {
              type: 'geojson',
              data: netGapResult.geojson
            })
            map.addSource('net-gap-covered-src', {
              type: 'geojson',
              data: netGapResult.coveredGeojson
            })
            map.addSource('restaurantes', {
              type: 'geojson',
              data: restaurantesGeo,
              cluster: true,
              clusterMaxZoom: 13,
              clusterRadius: 48
            })
            map.addSource('restaurantes-raw', {
              type: 'geojson',
              data: restaurantesGeo
            })
            map.addSource('mercados', {
              type: 'geojson',
              data: mercadosGeo,
              cluster: true,
              clusterMaxZoom: 12,
              clusterRadius: 42
            })
            map.addSource('mercados-raw', {
              type: 'geojson',
              data: mercadosGeo
            })

            // Choropleth polygons
            map.addLayer({
              id: 'dept-fill',
              type: 'fill',
              source: 'departamentos',
              paint: {
                'fill-color': [
                  'interpolate',
                  ['linear'],
                  ['get', 'restaurantesOsm'],
                  0,
                  '#F7F2EB',
                  150,
                  '#FBE4C8',
                  600,
                  '#F8C6A2',
                  1500,
                  '#E9827B',
                  5000,
                  '#D91416'
                ],
                'fill-opacity': 0.28
              }
            })
            map.addLayer({
              id: 'dept-line',
              type: 'line',
              source: 'departamentos',
              paint: {
                'line-color': '#8A7E78',
                'line-width': 1
              }
            })

            map.addLayer({
              id: 'dist-fill',
              type: 'fill',
              source: 'distritos',
              layout: { visibility: 'none' },
              paint: {
                'fill-color': [
                  'interpolate',
                  ['linear'],
                  ['get', 'puestosActivos'],
                  0,
                  '#FAF8F5',
                  200,
                  '#FEF3D1',
                  1500,
                  '#F7B828',
                  5000,
                  '#D91416'
                ],
                'fill-opacity': 0.34
              }
            })
            map.addLayer({
              id: 'dist-line',
              type: 'line',
              source: 'distritos',
              layout: { visibility: 'none' },
              paint: {
                'line-color': '#574B48',
                'line-width': 1
              }
            })

            // 2-hour policy coverage circles (ultra-clean low opacity so overlapping cities never turn opaque)
            map.addLayer({
              id: 'cobertura-2h-fill',
              type: 'fill',
              source: 'cobertura-2h',
              paint: {
                'fill-color': [
                  'match',
                  ['get', 'modo'],
                  'Fluvial',
                  '#0D7D8C',
                  '#0F6E56'
                ],
                'fill-opacity': 0.03
              }
            })
            map.addLayer({
              id: 'cobertura-2h-line',
              type: 'line',
              source: 'cobertura-2h',
              paint: {
                'line-color': [
                  'match',
                  ['get', 'modo'],
                  'Fluvial',
                  '#0D7D8C',
                  '#0F6E56'
                ],
                'line-width': 1,
                'line-dasharray': [3, 3],
                'line-opacity': 0.42
              }
            })

            // Density heatmaps (hidden unless heatmapMode)
            map.addLayer({
              id: 'restaurantes-heat',
              type: 'heatmap',
              source: 'restaurantes-raw',
              layout: { visibility: 'none' },
              paint: {
                'heatmap-intensity': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  4,
                  0.7,
                  12,
                  2.2
                ],
                'heatmap-radius': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  4,
                  16,
                  12,
                  28
                ],
                'heatmap-opacity': 0.78,
                'heatmap-color': [
                  'interpolate',
                  ['linear'],
                  ['heatmap-density'],
                  0,
                  'rgba(217,20,22,0)',
                  0.2,
                  'rgba(247,184,40,0.45)',
                  0.5,
                  'rgba(235,94,40,0.72)',
                  0.85,
                  'rgba(217,20,22,0.9)',
                  1,
                  '#8B0A0D'
                ]
              }
            })

            map.addLayer({
              id: 'mercados-heat',
              type: 'heatmap',
              source: 'mercados-raw',
              layout: { visibility: 'none' },
              paint: {
                'heatmap-intensity': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  4,
                  0.8,
                  12,
                  2
                ],
                'heatmap-radius': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  4,
                  18,
                  12,
                  30
                ],
                'heatmap-opacity': 0.72,
                'heatmap-color': [
                  'interpolate',
                  ['linear'],
                  ['heatmap-density'],
                  0,
                  'rgba(15,110,86,0)',
                  0.3,
                  'rgba(247,184,40,0.55)',
                  0.7,
                  'rgba(180,105,14,0.82)',
                  1,
                  '#7A4D00'
                ]
              }
            })

            // Mode 2: Existing Caja Trujillo Clients (simulated SQL)
            map.addLayer({
              id: 'clients-heat',
              type: 'heatmap',
              source: 'existing-clients',
              layout: { visibility: 'none' },
              paint: {
                'heatmap-intensity': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  4,
                  1.1,
                  12,
                  2.4
                ],
                'heatmap-radius': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  4,
                  20,
                  12,
                  30
                ],
                'heatmap-opacity': 0.78,
                'heatmap-color': [
                  'interpolate',
                  ['linear'],
                  ['heatmap-density'],
                  0,
                  'rgba(27,77,122,0)',
                  0.25,
                  'rgba(56,139,194,0.5)',
                  0.6,
                  'rgba(27,77,122,0.8)',
                  1,
                  '#102C4A'
                ]
              }
            })
            map.addLayer({
              id: 'clients-point',
              type: 'circle',
              source: 'existing-clients',
              layout: { visibility: 'none' },
              paint: {
                'circle-color': '#1B4D7A',
                'circle-radius': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  4,
                  3,
                  11,
                  5.5
                ],
                'circle-stroke-color': '#FFFFFF',
                'circle-stroke-width': 1.2,
                'circle-opacity': 0.9
              }
            })

            // Mode 3: Net Opportunity (Crystal-clear contrast: Blue = Already Covered, Emerald = Real Net Gap <= 2h)
            map.addLayer({
              id: 'net-gap-heat',
              type: 'heatmap',
              source: 'net-gap',
              layout: { visibility: 'none' },
              paint: {
                'heatmap-weight': ['get', 'weight'],
                'heatmap-intensity': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  4,
                  0.7,
                  12,
                  1.5
                ],
                'heatmap-radius': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  4,
                  24,
                  12,
                  40
                ],
                'heatmap-opacity': 0.42,
                'heatmap-color': [
                  'interpolate',
                  ['linear'],
                  ['heatmap-density'],
                  0,
                  'rgba(5,150,105,0)',
                  0.35,
                  'rgba(16,185,129,0.42)',
                  0.75,
                  'rgba(5,150,105,0.72)',
                  1,
                  '#047857'
                ]
              }
            })
            map.addLayer({
              id: 'net-gap-covered',
              type: 'circle',
              source: 'net-gap-covered-src',
              layout: { visibility: 'none' },
              paint: {
                'circle-color': '#1B4D7A',
                'circle-radius': [
                  'interpolate',
                  ['linear'],
                  ['get', 'clientesActuales'],
                  3,
                  10,
                  15,
                  15,
                  50,
                  21
                ],
                'circle-stroke-color': '#FFFFFF',
                'circle-stroke-width': 2,
                'circle-opacity': 0.86
              }
            })
            map.addLayer({
              id: 'net-gap-covered-label',
              type: 'symbol',
              source: 'net-gap-covered-src',
              layout: {
                visibility: 'none',
                'text-field': ['get', 'label'],
                'text-font': ['Noto Sans Bold'],
                'text-size': 9.5,
                'text-allow-overlap': false
              },
              paint: {
                'text-color': '#FFFFFF'
              }
            })
            map.addLayer({
              id: 'net-gap-point',
              type: 'circle',
              source: 'net-gap',
              layout: { visibility: 'none' },
              paint: {
                'circle-color': '#059669',
                'circle-radius': [
                  'interpolate',
                  ['linear'],
                  ['get', 'brechaNeta'],
                  10,
                  12,
                  80,
                  18,
                  300,
                  24,
                  1000,
                  30
                ],
                'circle-stroke-color': '#FFFFFF',
                'circle-stroke-width': 2.2,
                'circle-opacity': 0.94
              }
            })
            map.addLayer({
              id: 'net-gap-label',
              type: 'symbol',
              source: 'net-gap',
              layout: {
                visibility: 'none',
                'text-field': ['get', 'label'],
                'text-font': ['Noto Sans Bold'],
                'text-size': 10.5,
                'text-allow-overlap': true
              },
              paint: {
                'text-color': '#FFFFFF'
              }
            })

            // Restaurants clusters (Caja Trujillo red)
            map.addLayer({
              id: 'restaurantes-clusters',
              type: 'circle',
              source: 'restaurantes',
              filter: ['has', 'point_count'],
              paint: {
                'circle-color': '#D91416',
                'circle-stroke-color': '#FFFFFF',
                'circle-stroke-width': 2,
                'circle-radius': [
                  'step',
                  ['get', 'point_count'],
                  14,
                  40,
                  18,
                  250,
                  23,
                  1000,
                  28
                ],
                'circle-opacity': 0.92
              }
            })
            map.addLayer({
              id: 'restaurantes-cluster-count',
              type: 'symbol',
              source: 'restaurantes',
              filter: ['has', 'point_count'],
              layout: {
                'text-field': ['get', 'point_count_abbreviated'],
                'text-font': ['Noto Sans Bold'],
                'text-size': 11
              },
              paint: {
                'text-color': '#FFFFFF'
              }
            })
            map.addLayer({
              id: 'restaurantes-point',
              type: 'circle',
              source: 'restaurantes',
              filter: ['!', ['has', 'point_count']],
              paint: {
                'circle-color': '#D91416',
                'circle-radius': 4.5,
                'circle-stroke-color': '#FFFFFF',
                'circle-stroke-width': 1.2
              }
            })

            // Markets clusters (Brand Gold)
            map.addLayer({
              id: 'mercados-clusters',
              type: 'circle',
              source: 'mercados',
              filter: ['has', 'point_count'],
              paint: {
                'circle-color': '#F7B828',
                'circle-stroke-color': '#1C1615',
                'circle-stroke-width': 1.5,
                'circle-radius': [
                  'step',
                  ['get', 'point_count'],
                  12,
                  25,
                  16,
                  120,
                  20
                ],
                'circle-opacity': 0.95
              }
            })
            map.addLayer({
              id: 'mercados-cluster-count',
              type: 'symbol',
              source: 'mercados',
              filter: ['has', 'point_count'],
              layout: {
                'text-field': ['get', 'point_count_abbreviated'],
                'text-font': ['Noto Sans Bold'],
                'text-size': 11
              },
              paint: {
                'text-color': '#1C1615'
              }
            })
            map.addLayer({
              id: 'mercados-point',
              type: 'circle',
              source: 'mercados',
              filter: ['!', ['has', 'point_count']],
              paint: {
                'circle-color': '#F7B828',
                'circle-radius': 5,
                'circle-stroke-color': '#1C1615',
                'circle-stroke-width': 1.5
              }
            })

            // 111 Official Caja Trujillo Agencies (Custom real logo pin on top)
            map.addLayer({
              id: 'agencias-pin',
              type: 'symbol',
              source: 'agencias',
              layout: {
                'icon-image': 'caja-agency-pin',
                'icon-size': [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  4,
                  0.62,
                  9,
                  0.88,
                  13,
                  1.05
                ],
                'icon-anchor': 'bottom',
                'icon-allow-overlap': true
              }
            })

            attachMapInteractions(map)
            syncLayerVisibility()
          } finally {
            loading = false
          }
        }

        map.on('style.load', setupLayers)
        map.on('load', setupLayers)
        if (map.isStyleLoaded()) {
          setupLayers()
        }
      } catch (err) {
        loadError =
          err instanceof Error
            ? err.message
            : 'Error cargando capas geoespaciales.'
        loading = false
      }
    }

    void init()

    return () => {
      alive = false
      activePopup?.remove()
      mapInstance?.remove()
      mapInstance = null
    }
  })
</script>

<div class="flex flex-col lg:h-[calc(100dvh-108px)] lg:flex-row">
  <!-- Main Geospatial Map Area -->
  <div class="relative min-h-[540px] flex-1 bg-[#EAE6E0] lg:min-h-0">
    <!-- Top Floating Controls Stack -->
    <div
      class="absolute top-3 left-3 z-10 flex max-w-[calc(100%-24px)] flex-col items-start gap-2"
    >
      <!-- Row 1: 3-Mode Analysis Switcher (Negocios / Clientes / Oportunidad Neta) -->
      <div
        class="flex flex-wrap items-center gap-1 rounded-[12px] border border-line bg-surface/95 p-1 shadow-[0_6px_18px_rgba(28,22,21,0.1)] backdrop-blur-sm"
      >
        {#if selectedDept}
          <button
            type="button"
            onclick={resetToNational}
            class="inline-flex items-center gap-1.5 rounded-[8px] bg-ink px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-ink-2"
          >
            <ArrowLeft class="h-3.5 w-3.5" />
            <span>Todo el Perú</span>
          </button>
        {/if}

        {#each [
          { id: 'density' as const, label: 'Densidad total de negocios' },
          { id: 'clients' as const, label: 'Clientes Caja (simulado)' },
          { id: 'net_gap' as const, label: 'Oportunidad Neta (Brecha)' }
        ] as mode}
          <button
            type="button"
            onclick={() => (analysisMode = mode.id)}
            class={[
              'rounded-[8px] px-2.5 py-1.5 text-xs font-bold transition-colors',
              analysisMode === mode.id
                ? mode.id === 'net_gap'
                  ? 'bg-ok text-white'
                  : mode.id === 'clients'
                    ? 'bg-[#1B4D7A] text-white'
                    : 'bg-brand-red-cta text-white'
                : 'text-ink-2 hover:bg-surface-warm hover:text-ink'
            ]}
          >
            {mode.label}
          </button>
        {/each}
      </div>

      <!-- Row 2: Layer & Policy Filter Pills -->
      <div
        class="flex flex-wrap items-center gap-1.5 rounded-[12px] border border-line bg-surface/95 p-1.5 shadow-[0_4px_14px_rgba(28,22,21,0.08)] backdrop-blur-sm"
      >
        {#if analysisMode !== 'net_gap'}
          <button
            type="button"
            onclick={() => (showAgencies = !showAgencies)}
            class={[
              'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-bold transition-colors',
              showAgencies
                ? 'border-brand-red-cta bg-brand-red-soft text-brand-red-deep'
                : 'border-line bg-surface text-muted hover:text-ink'
            ]}
          >
            <Building2 class="h-3.5 w-3.5" />
            <span>Agencias ({agenciesList.length || 111})</span>
          </button>
        {/if}

        <button
          type="button"
          onclick={() => (showCoverage2h = !showCoverage2h)}
          class={[
            'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-bold transition-colors',
            showCoverage2h
              ? 'border-ok bg-ok-soft text-ok'
              : 'border-line bg-surface text-muted hover:text-ink'
          ]}
        >
          <Radar class="h-3.5 w-3.5" />
          <span>Límite 2h</span>
        </button>

        {#if analysisMode === 'net_gap'}
          <button
            type="button"
            onclick={() => (showCoveredInGap = !showCoveredInGap)}
            class={[
              'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-bold transition-colors',
              showCoveredInGap
                ? 'border-[#1B4D7A] bg-[#E8F1F8] text-[#1B4D7A]'
                : 'border-line bg-surface text-muted hover:text-ink'
            ]}
          >
            <span>Ya cubierto por Caja (azul)</span>
          </button>

          <button
            type="button"
            onclick={() => (showBusinessesInGap = !showBusinessesInGap)}
            class={[
              'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-bold transition-colors',
              showBusinessesInGap
                ? 'border-brand-red-cta bg-brand-red-soft text-brand-red-deep'
                : 'border-line bg-surface text-muted hover:text-ink'
            ]}
          >
            <Utensils class="h-3.5 w-3.5" />
            <span>Ver comercios base</span>
          </button>
        {/if}

        {#if analysisMode === 'density'}
          <button
            type="button"
            onclick={() => (onlyWithin2h = !onlyWithin2h)}
            class={[
              'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-bold transition-colors',
              onlyWithin2h
                ? 'border-ok bg-ok text-white'
                : 'border-line bg-surface text-ink hover:border-ok'
            ]}
          >
            <ShieldCheck class="h-3.5 w-3.5" />
            <span>Solo cobertura ≤ 2h</span>
          </button>

          <button
            type="button"
            onclick={() => (showRestaurants = !showRestaurants)}
            class={[
              'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-bold transition-colors',
              showRestaurants
                ? 'border-brand-red-cta bg-brand-red-soft text-brand-red-deep'
                : 'border-line bg-surface text-muted hover:text-ink'
            ]}
          >
            <Utensils class="h-3.5 w-3.5" />
            <span>Restaurantes</span>
          </button>

          <button
            type="button"
            onclick={() => (showMarkets = !showMarkets)}
            class={[
              'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-bold transition-colors',
              showMarkets
                ? 'border-brand-gold bg-gold-soft text-gold-deep'
                : 'border-line bg-surface text-muted hover:text-ink'
            ]}
          >
            <Store class="h-3.5 w-3.5" />
            <span>Mercados</span>
          </button>

          <button
            type="button"
            onclick={() => (heatmapMode = !heatmapMode)}
            class={[
              'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-bold transition-colors',
              heatmapMode
                ? 'border-ink bg-ink text-white'
                : 'border-line bg-surface text-muted hover:text-ink'
            ]}
          >
            <Flame class="h-3.5 w-3.5" />
            <span>Mapa de calor</span>
          </button>
        {/if}

        <button
          type="button"
          onclick={() => (showPolygons = !showPolygons)}
          class={[
            'inline-flex items-center gap-1.5 rounded-[8px] border px-2.5 py-1.5 text-xs font-bold transition-colors',
            showPolygons
              ? 'border-line bg-surface-warm text-ink'
              : 'border-line bg-surface text-muted hover:text-ink'
          ]}
        >
          <Layers class="h-3.5 w-3.5" />
          <span>Límites</span>
        </button>
      </div>
    </div>

    <!-- Map Legend (bottom-left) -->
    <div
      class="pointer-events-none absolute bottom-3 left-3 z-10 flex max-w-[calc(100%-64px)] flex-wrap items-center gap-x-3.5 gap-y-1.5 rounded-[10px] border border-line bg-surface/95 px-3 py-2 text-[11px] font-semibold text-ink shadow-sm"
    >
      {#if showAgencies && analysisMode !== 'net_gap'}
        <span class="inline-flex items-center gap-1.5">
          <img
            src="/assets/logo-caja-trujillo.png"
            alt=""
            class="h-3.5 w-auto rounded-[2px]"
          />
          Agencias Caja Trujillo (111)
        </span>
      {/if}
      {#if showCoverage2h}
        <span class="inline-flex items-center gap-1.5">
          <span
            class="h-2.5 w-2.5 rounded-full border border-dashed border-ok bg-ok/20"
          ></span>
          Terrestre ≤ 2h (~90 km)
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span
            class="h-2.5 w-2.5 rounded-full border border-dashed border-[#0D7D8C] bg-[#0D7D8C]/20"
          ></span>
          Fluvial ≤ 2h (~42 km)
        </span>
      {/if}
      {#if analysisMode === 'density'}
        <span class="inline-flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-full bg-brand-red-cta"></span>
          Restaurantes
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span
            class="h-2.5 w-2.5 rounded-full border border-ink bg-brand-gold"
          ></span>
          Mercados
        </span>
      {:else if analysisMode === 'clients'}
        <span class="inline-flex items-center gap-1.5">
          <span class="h-2.5 w-2.5 rounded-full bg-[#1B4D7A]"></span>
          Clientes actuales Caja Trujillo (simulado SQL)
        </span>
      {:else}
        <span class="inline-flex items-center gap-1.5">
          <span class="h-3 w-3 rounded-full border-2 border-white bg-[#059669] shadow-xs"></span>
          Brecha / Oportunidad real (hay negocios, faltan clientes Caja ≤ 2h)
        </span>
        {#if showCoveredInGap}
          <span class="inline-flex items-center gap-1.5">
            <span class="h-3 w-3 rounded-full border-2 border-white bg-[#1B4D7A] shadow-xs"></span>
            Ya cubierto por Caja Trujillo (descontado)
          </span>
        {/if}
      {/if}
    </div>

    {#if loading}
      <div
        class="absolute inset-0 z-20 flex flex-col items-center justify-center bg-canvas/85 backdrop-blur-[2px]"
      >
        <div
          class="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand-red-cta"
        ></div>
        <p class="mt-3 text-xs font-semibold text-ink">
          Cargando 111 agencias, cobertura ≤ 2h y 18,811 comercios del Perú...
        </p>
      </div>
    {/if}

    {#if loadError}
      <div
        class="absolute inset-0 z-20 flex items-center justify-center bg-canvas p-6"
      >
        <div
          class="max-w-sm rounded-[14px] border border-warn/30 bg-warn-soft p-5 text-center"
        >
          <p class="m-0 text-sm font-bold text-warn">{loadError}</p>
        </div>
      </div>
    {/if}

    <div bind:this={mapContainer} class="h-full w-full min-h-[540px]"></div>
  </div>

  <!-- Right Power BI Inspector Sidebar -->
  <aside
    class="flex w-full flex-col border-t border-line bg-surface lg:w-[400px] lg:border-t-0 lg:border-l xl:w-[420px]"
  >
    <!-- Header & KPI Strip -->
    <div class="border-b border-line p-4 sm:p-5">
      <div class="flex items-start justify-between gap-2">
        <div>
          <h1 class="m-0 font-display text-lg font-extrabold text-ink">
            {#if analysisMode === 'net_gap'}
              Oportunidad Neta (≤ 2h)
            {:else if analysisMode === 'clients'}
              Cartera Actual (Simulado)
            {:else if selectedDept}
              {titleCaseEs(selectedDept.departamento)}
            {:else}
              Perú · Exploración Nacional
            {/if}
          </h1>
          <p class="mt-0.5 mb-0 text-xs text-muted">
            {#if analysisMode === 'net_gap'}
              Negocios totales menos clientes actuales, dentro del radio de 2h
            {:else if analysisMode === 'clients'}
              Unidades de negocio de clientes Caja Trujillo (SQL simulado)
            {:else if selectedDept}
              Distritos CENAMA y cobertura de agencias en la región
            {:else}
              Política de atención ≤ 2h (terrestre y fluvial) sobre 111 agencias
            {/if}
          </p>
        </div>
        {#if selectedDept}
          <button
            type="button"
            onclick={resetToNational}
            class="shrink-0 rounded-md border border-line px-2 py-1 text-[11px] font-bold text-ink hover:border-ink"
          >
            Ver país
          </button>
        {/if}
      </div>

      <!-- 2x2 Tabular KPI Grid -->
      <div class="mt-4 grid grid-cols-2 gap-2.5">
        <div class="rounded-[10px] border border-line-soft bg-canvas p-3">
          <span class="block text-[11px] font-semibold text-muted">
            {onlyWithin2h ? 'Restaurantes ≤ 2h' : 'Restaurantes mapeados'}
          </span>
          <span
            class="mt-0.5 block font-display text-xl font-extrabold text-brand-red-deep tabular-nums"
          >
            {formatNumber(
              selectedDept
                ? selectedDept.restaurantesOsm
                : onlyWithin2h
                  ? withinStats.restWithin
                  : resumen?.totales.restaurantesOsm
            )}
          </span>
        </div>

        <div class="rounded-[10px] border border-line-soft bg-canvas p-3">
          <span class="block text-[11px] font-semibold text-muted">
            {onlyWithin2h ? 'Mercados ≤ 2h' : 'Mercados CENAMA'}
          </span>
          <span
            class="mt-0.5 block font-display text-xl font-extrabold text-ink tabular-nums"
          >
            {formatNumber(
              selectedDept
                ? selectedDept.mercadosCenama
                : onlyWithin2h
                  ? withinStats.mercWithin
                  : resumen?.totales.mercadosCenama
            )}
          </span>
        </div>

        <div class="rounded-[10px] border border-line-soft bg-canvas p-3">
          <span class="block text-[11px] font-semibold text-muted">
            Agencias / Cobertura ≤ 2h
          </span>
          <span
            class="mt-0.5 block font-display text-lg font-extrabold text-ok tabular-nums"
          >
            {agenciesList.length || 111}
            <span class="text-xs font-bold text-muted">({coveragePct}%)</span>
          </span>
        </div>

        <div class="rounded-[10px] border border-line-soft bg-canvas p-3">
          <span class="block text-[11px] font-semibold text-muted">
            Clientes Caja (simulado)
          </span>
          <span
            class="mt-0.5 block font-display text-lg font-extrabold text-[#1B4D7A] tabular-nums"
          >
            {formatNumber(existingClientsCount)}
          </span>
        </div>
      </div>

      <!-- Search Filter -->
      {#if analysisMode !== 'net_gap'}
        <div class="relative mt-4">
          <Search
            class="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            bind:value={searchQuery}
            placeholder={selectedDept
              ? 'Filtrar distrito o provincia...'
              : 'Buscar departamento del Perú...'}
            class="h-9 w-full rounded-[8px] border border-line bg-surface pr-3 pl-8 text-xs text-ink outline-none placeholder:text-muted focus:border-brand-red-cta"
          />
        </div>
      {/if}
    </div>

    <!-- Scrollable Ranking Table -->
    <div class="flex-1 overflow-y-auto p-3 sm:p-4">
      {#if analysisMode === 'net_gap' && netOpportunity}
        <!-- Crystal-clear subtraction equation summary -->
        <div class="mb-3 rounded-[10px] border border-line bg-canvas p-3 text-xs">
          <div class="font-bold text-ink">Cálculo de brecha (dentro de ≤ 2h)</div>
          <div class="mt-2 space-y-1 text-[11px] tabular-nums">
            <div class="flex justify-between">
              <span class="text-muted">Negocios dentro de cobertura ≤ 2h</span>
              <strong class="text-ink">{formatNumber(netOpportunity.totals.negociosEnCobertura)}</strong>
            </div>
            <div class="flex justify-between">
              <span class="text-[#1B4D7A] font-semibold">− Zonas ya cubiertas (azul)</span>
              <strong class="text-[#1B4D7A]">{netOpportunity.totals.polosCubiertos} polos ({formatNumber(netOpportunity.totals.clientesActuales)} cli)</strong>
            </div>
            <div class="flex justify-between border-t border-line-soft pt-1 font-bold text-[#059669]">
              <span>= Polos con oportunidad real (verde)</span>
              <span>{netOpportunity.totals.polosOportunidad} polos (+{formatNumber(netOpportunity.totals.negociosSinCubrir)})</span>
            </div>
          </div>
        </div>

        <div
          class="mb-2 flex items-center justify-between px-1 text-[11px] font-bold tracking-wide text-muted uppercase"
        >
          <span>Polos de mayor brecha ({netOpportunity.topZones.length})</span>
          <span>Sin cubrir</span>
        </div>

        <div class="space-y-1.5">
          {#each netOpportunity.topZones as zone (zone.key)}
            {@const pct = Math.max(
              6,
              Math.round((zone.brechaNeta / maxNetGapScore) * 100)
            )}
            <button
              type="button"
              onclick={() => focusPoint(zone.lon, zone.lat, 12.2)}
              class="w-full rounded-[8px] border border-transparent px-2.5 py-2 text-left transition-colors hover:border-line hover:bg-canvas"
            >
              <div class="flex items-baseline justify-between gap-2">
                <span class="truncate text-xs font-bold text-ink">
                  {zone.nombreZona} · {titleCaseEs(zone.departamento)}
                </span>
                <span
                  class="shrink-0 text-xs font-extrabold text-[#059669] tabular-nums"
                >
                  +{formatNumber(zone.brechaNeta)}
                </span>
              </div>
              <div
                class="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted tabular-nums"
              >
                <span class="truncate">
                  {zone.negociosTotales} negocios · {zone.clientesActuales} cli Caja ({zone.penetracionPct}%)
                </span>
                <span class="shrink-0">
                  ~{formatTravelDuration(zone.travelMinutes)}
                </span>
              </div>
              <div
                class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-warm"
              >
                <div
                  class="h-full rounded-full bg-[#059669]"
                  style={`width: ${pct}%`}
                ></div>
              </div>
            </button>
          {/each}
        </div>
      {:else if selectedDept}
        <div
          class="mb-2 flex items-center justify-between px-1 text-[11px] font-bold tracking-wide text-muted uppercase"
        >
          <span>Distritos ({filteredDistricts.length})</span>
          <span>Puestos activos</span>
        </div>

        {#if loadingDistricts}
          <div class="space-y-2">
            {#each Array(6) as _}
              <div
                class="h-12 animate-pulse rounded-[8px] bg-surface-warm"
              ></div>
            {/each}
          </div>
        {:else if filteredDistricts.length === 0}
          <p class="px-1 py-4 text-xs text-muted">
            No se encontraron distritos para esa búsqueda.
          </p>
        {:else}
          <div class="space-y-1">
            {#each filteredDistricts as dist (dist.ubigeo)}
              {@const pct = Math.max(
                4,
                Math.round((dist.puestosActivos / maxDistrictPuestos) * 100)
              )}
              <button
                type="button"
                onclick={() => focusDistrict(dist)}
                class="w-full rounded-[8px] border border-transparent px-2.5 py-2 text-left transition-colors hover:border-line hover:bg-canvas"
              >
                <div class="flex items-baseline justify-between gap-2">
                  <span class="truncate text-xs font-bold text-ink">
                    {titleCaseEs(dist.distrito)}
                  </span>
                  <span
                    class="shrink-0 text-xs font-bold text-ink tabular-nums"
                  >
                    {formatNumber(dist.puestosActivos)}
                  </span>
                </div>
                <div
                  class="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted"
                >
                  <span>{titleCaseEs(dist.provincia)}</span>
                  <span class="tabular-nums">
                    {dist.mercadosCenama} mercados
                  </span>
                </div>
                <div
                  class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-warm"
                >
                  <div
                    class="h-full rounded-full bg-brand-gold"
                    style={`width: ${pct}%`}
                  ></div>
                </div>
              </button>
            {/each}
          </div>
        {/if}
      {:else}
        <div
          class="mb-2 flex items-center justify-between px-1 text-[11px] font-bold tracking-wide text-muted uppercase"
        >
          <span>Departamentos ({filteredDepartamentos.length})</span>
          <span>Rest. / Merc.</span>
        </div>

        <div class="space-y-1">
          {#each filteredDepartamentos as dept (dept.ccdd)}
            {@const total = dept.restaurantesOsm + dept.mercadosCenama}
            {@const pct = Math.max(4, Math.round((total / maxDeptMetric) * 100))}
            {@const fluvial = isFluvialDepartment(dept.departamento)}
            <button
              type="button"
              onclick={() => void selectDepartment(dept)}
              class="w-full rounded-[8px] border border-transparent px-2.5 py-2 text-left transition-colors hover:border-line hover:bg-canvas"
            >
              <div class="flex items-baseline justify-between gap-2">
                <span class="flex items-center gap-1.5 truncate text-xs font-bold text-ink">
                  <span class="truncate">{titleCaseEs(dept.departamento)}</span>
                  {#if fluvial}
                    <span
                      class="shrink-0 rounded bg-[#E6F4F6] px-1.5 py-0.5 text-[9px] font-bold text-[#0D5E6B]"
                    >
                      Fluvial
                    </span>
                  {/if}
                </span>
                <span class="shrink-0 text-xs font-bold text-ink tabular-nums">
                  {formatNumber(dept.restaurantesOsm)}
                  <span class="font-normal text-muted">/</span>
                  <span class="text-gold-deep">
                    {formatNumber(dept.mercadosCenama)}
                  </span>
                </span>
              </div>
              <div
                class="mt-1 flex items-center justify-between text-[11px] text-muted tabular-nums"
              >
                <span>{formatNumber(dept.puestosActivos)} puestos activos</span>
              </div>
              <div
                class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-warm"
              >
                <div
                  class="h-full rounded-full bg-brand-red-cta"
                  style={`width: ${pct}%`}
                ></div>
              </div>
            </button>
          {/each}
        </div>
      {/if}
    </div>

    <div
      class="border-t border-line bg-canvas px-4 py-2.5 text-[11px] text-muted"
    >
      Fuentes: 111 Agencias Caja Trujillo, CENAMA, OSM Perú y SQL clientes
      (simulado)
    </div>
  </aside>
</div>
