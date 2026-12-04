<script lang="ts">
  import {
    CDN_BASE_URL,
    createCartoLightStyle,
    formatNumber,
    titleCaseEs,
    type DepartamentoSummary,
    type ResumenNacional
  } from '@/lib/vetaApi'
  import {
    ArrowLeft,
    Flame,
    Layers,
    Search,
    Store,
    Utensils
  } from 'lucide-svelte'
  import * as maplibregl from 'maplibre-gl'
  import 'maplibre-gl/dist/maplibre-gl.css'
  import { onMount } from 'svelte'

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

  let showRestaurants = $state(true)
  let showMarkets = $state(true)
  let showPolygons = $state(true)
  let heatmapMode = $state(false)

  const RESTAURANT_TYPE_LABELS: Record<string, string> = {
    r: 'Restaurante',
    f: 'Comida rápida',
    c: 'Cafetería',
    p: 'Patio de comidas'
  }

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

  function setLayerVis(layerId: string, visible: boolean) {
    if (!mapInstance || !mapInstance.getLayer(layerId)) return
    mapInstance.setLayoutProperty(
      layerId,
      'visibility',
      visible ? 'visible' : 'none'
    )
  }

  function syncLayerVisibility() {
    if (!mapInstance) return
    setLayerVis('restaurantes-clusters', showRestaurants && !heatmapMode)
    setLayerVis('restaurantes-cluster-count', showRestaurants && !heatmapMode)
    setLayerVis('restaurantes-point', showRestaurants && !heatmapMode)
    setLayerVis('restaurantes-heat', showRestaurants && heatmapMode)

    setLayerVis('mercados-clusters', showMarkets && !heatmapMode)
    setLayerVis('mercados-cluster-count', showMarkets && !heatmapMode)
    setLayerVis('mercados-point', showMarkets && !heatmapMode)
    setLayerVis('mercados-heat', showMarkets && heatmapMode)

    setLayerVis('dept-fill', showPolygons && !selectedDept)
    setLayerVis('dept-line', showPolygons)
    setLayerVis('dist-fill', showPolygons && Boolean(selectedDept))
    setLayerVis('dist-line', showPolygons && Boolean(selectedDept))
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

  function attachMapInteractions(map: maplibregl.Map) {
    const pointerLayers = [
      'dept-fill',
      'dist-fill',
      'restaurantes-clusters',
      'restaurantes-point',
      'mercados-clusters',
      'mercados-point'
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
    const handleClusterClick = (
      sourceId: string,
      layerId: string
    ) => {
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

    // Individual restaurant popup
    map.on('click', 'restaurantes-point', (e) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const p = feature.properties ?? {}
      const typeLabel = RESTAURANT_TYPE_LABELS[p.t] || 'Gastronomía'
      const cuisine = p.k ? ` · ${p.k}` : ''
      activePopup?.remove()
      activePopup = new maplibregl.Popup({ offset: 12, maxWidth: '260px' })
        .setLngLat(feature.geometry.coordinates as [number, number])
        .setHTML(
          `<div style="font-family:'Work Sans',sans-serif;color:#1C1615;">
            <div style="font-size:11px;font-weight:700;color:#B80F12;text-transform:uppercase;">${typeLabel}${cuisine}</div>
            <div style="font-size:14px;font-weight:700;margin-top:2px;">${p.n || 'Local gastronómico'}</div>
            <div style="font-size:12px;color:#574B48;margin-top:3px;">${titleCaseEs(p.d || '')}</div>
          </div>`
        )
        .addTo(map)
    })

    // Individual market popup
    map.on('click', 'mercados-point', (e) => {
      const feature = e.features?.[0]
      if (!feature || feature.geometry.type !== 'Point') return
      const p = feature.properties ?? {}
      activePopup?.remove()
      activePopup = new maplibregl.Popup({ offset: 12, maxWidth: '260px' })
        .setLngLat(feature.geometry.coordinates as [number, number])
        .setHTML(
          `<div style="font-family:'Work Sans',sans-serif;color:#1C1615;">
            <div style="font-size:11px;font-weight:700;color:#7A4D00;text-transform:uppercase;">Mercado de abastos</div>
            <div style="font-size:14px;font-weight:700;margin-top:2px;">${p.n || 'Mercado'}</div>
            <div style="font-size:12px;color:#574B48;margin-top:3px;">${p.c ? `${p.c}, ` : ''}${titleCaseEs(p.d || '')}</div>
          </div>`
        )
        .addTo(map)
    })

    // Department polygon click (only when not clicking a point/cluster above)
    map.on('click', 'dept-fill', (e) => {
      const topHits = map.queryRenderedFeatures(e.point, {
        layers: [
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
      activePopup = new maplibregl.Popup({ offset: 10, maxWidth: '250px' })
        .setLngLat(e.lngLat)
        .setHTML(
          `<div style="font-family:'Work Sans',sans-serif;color:#1C1615;">
            <div style="font-size:11px;font-weight:700;color:#574B48;text-transform:uppercase;">${titleCaseEs(p.provincia || '')}</div>
            <div style="font-size:14px;font-weight:700;margin-top:2px;">${titleCaseEs(p.distrito || '')}</div>
            <div style="font-size:12px;color:#3A302E;margin-top:6px;">
              <strong>${formatNumber(Number(p.mercadosCenama))}</strong> mercados CENAMA<br/>
              <strong>${formatNumber(Number(p.puestosActivos))}</strong> puestos activos
            </div>
          </div>`
        )
        .addTo(map)
    })
  }

  $effect(() => {
    // Re-sync visibility whenever any toggle changes
    void showRestaurants
    void showMarkets
    void showPolygons
    void heatmapMode
    void selectedDept
    syncLayerVisibility()
  })

  onMount(() => {
    let alive = true

    const init = async () => {
      loading = true
      loadError = ''
      try {
        const [resumenRes, deptRes, mercadosRes, restaurantesRes] =
          await Promise.all([
            fetch(`${CDN_BASE_URL}/data/resumen-nacional.json`),
            fetch(`${CDN_BASE_URL}/geo/departamentos.geojson`),
            fetch(`${CDN_BASE_URL}/points/peru-mercados.geojson`),
            fetch(`${CDN_BASE_URL}/points/peru-restaurantes.geojson`)
          ])

        if (
          !resumenRes.ok ||
          !deptRes.ok ||
          !mercadosRes.ok ||
          !restaurantesRes.ok
        ) {
          throw new Error('No se pudieron descargar las capas desde el CDN R2.')
        }

        const [resumenData, deptGeo, mercadosGeo, restaurantesGeo] =
          await Promise.all([
            resumenRes.json(),
            deptRes.json(),
            mercadosRes.json(),
            restaurantesRes.json()
          ])

        if (!alive || !mapContainer) return
        resumen = resumenData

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

          map.addSource('departamentos', {
            type: 'geojson',
            data: deptGeo
          })
          map.addSource('distritos', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: [] }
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
              'fill-opacity': 0.34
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
              'fill-opacity': 0.38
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

          // Heatmap layers (hidden by default)
          map.addLayer({
            id: 'restaurantes-heat',
            type: 'heatmap',
            source: 'restaurantes-raw',
            layout: { visibility: 'none' },
            paint: {
              'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 4, 0.7, 12, 2.2],
              'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 4, 16, 12, 28],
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
              'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 4, 0.8, 12, 2],
              'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 4, 18, 12, 30],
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
  <div class="relative min-h-[500px] flex-1 bg-[#EAE6E0] lg:min-h-0">
    <!-- Floating Map Layer Toolbar -->
    <div
      class="absolute top-3 left-3 z-10 flex max-w-[calc(100%-24px)] flex-wrap items-center gap-1.5 rounded-[12px] border border-line bg-surface/95 p-1.5 shadow-[0_6px_18px_rgba(28,22,21,0.1)] backdrop-blur-sm"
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

    <!-- Map Legend (bottom-left) -->
    <div
      class="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-3 rounded-[10px] border border-line bg-surface/95 px-3 py-2 text-[11px] font-semibold text-ink shadow-sm"
    >
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-full bg-brand-red-cta"></span>
        Restaurantes (OSM)
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span
          class="h-2.5 w-2.5 rounded-full border border-ink bg-brand-gold"
        ></span>
        Mercados (CENAMA / OSM)
      </span>
    </div>

    {#if loading}
      <div
        class="absolute inset-0 z-20 flex flex-col items-center justify-center bg-canvas/85 backdrop-blur-[2px]"
      >
        <div class="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand-red-cta"></div>
        <p class="mt-3 text-xs font-semibold text-ink">
          Cargando 18,811 puntos y 25 departamentos del Perú...
        </p>
      </div>
    {/if}

    {#if loadError}
      <div
        class="absolute inset-0 z-20 flex items-center justify-center bg-canvas p-6"
      >
        <div class="max-w-sm rounded-[14px] border border-warn/30 bg-warn-soft p-5 text-center">
          <p class="m-0 text-sm font-bold text-warn">{loadError}</p>
        </div>
      </div>
    {/if}

    <div bind:this={mapContainer} class="h-full w-full min-h-[500px]"></div>
  </div>

  <!-- Right Power BI Inspector Sidebar -->
  <aside
    class="flex w-full flex-col border-t border-line bg-surface lg:w-[390px] lg:border-t-0 lg:border-l xl:w-[410px]"
  >
    <!-- Header & KPI Strip -->
    <div class="border-b border-line p-4 sm:p-5">
      <div class="flex items-start justify-between gap-2">
        <div>
          <h1 class="m-0 font-display text-lg font-extrabold text-ink">
            {selectedDept
              ? titleCaseEs(selectedDept.departamento)
              : 'Perú · Exploración Nacional'}
          </h1>
          <p class="mt-0.5 mb-0 text-xs text-muted">
            {selectedDept
              ? 'Distritos CENAMA y negocios mapeados en la región'
              : 'Haz clic en un departamento para explorar sus distritos'}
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
            Restaurantes mapeados
          </span>
          <span
            class="mt-0.5 block font-display text-xl font-extrabold text-brand-red-deep tabular-nums"
          >
            {formatNumber(
              selectedDept
                ? selectedDept.restaurantesOsm
                : resumen?.totales.restaurantesOsm
            )}
          </span>
        </div>

        <div class="rounded-[10px] border border-line-soft bg-canvas p-3">
          <span class="block text-[11px] font-semibold text-muted">
            Mercados CENAMA
          </span>
          <span
            class="mt-0.5 block font-display text-xl font-extrabold text-ink tabular-nums"
          >
            {formatNumber(
              selectedDept
                ? selectedDept.mercadosCenama
                : resumen?.totales.mercadosCenama
            )}
          </span>
        </div>

        <div class="rounded-[10px] border border-line-soft bg-canvas p-3">
          <span class="block text-[11px] font-semibold text-muted">
            Puestos activos
          </span>
          <span
            class="mt-0.5 block font-display text-lg font-extrabold text-ink tabular-nums"
          >
            {formatNumber(
              selectedDept
                ? selectedDept.puestosActivos
                : resumen?.totales.puestosActivos
            )}
          </span>
        </div>

        <div class="rounded-[10px] border border-line-soft bg-canvas p-3">
          <span class="block text-[11px] font-semibold text-muted">
            Mercados en mapa
          </span>
          <span
            class="mt-0.5 block font-display text-lg font-extrabold text-gold-deep tabular-nums"
          >
            {formatNumber(
              selectedDept
                ? selectedDept.mercadosOsm
                : resumen?.totales.mercadosOsm
            )}
          </span>
        </div>
      </div>

      <!-- Search Filter -->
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
    </div>

    <!-- Scrollable Ranking Table -->
    <div class="flex-1 overflow-y-auto p-3 sm:p-4">
      {#if selectedDept}
        <div class="mb-2 flex items-center justify-between px-1 text-[11px] font-bold tracking-wide text-muted uppercase">
          <span>Distritos ({filteredDistricts.length})</span>
          <span>Puestos activos</span>
        </div>

        {#if loadingDistricts}
          <div class="space-y-2">
            {#each Array(6) as _}
              <div class="h-12 animate-pulse rounded-[8px] bg-surface-warm"></div>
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
                  <span class="shrink-0 text-xs font-bold text-ink tabular-nums">
                    {formatNumber(dist.puestosActivos)}
                  </span>
                </div>
                <div class="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted">
                  <span>{titleCaseEs(dist.provincia)}</span>
                  <span class="tabular-nums">
                    {dist.mercadosCenama} mercados
                  </span>
                </div>
                <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-warm">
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
        <div class="mb-2 flex items-center justify-between px-1 text-[11px] font-bold tracking-wide text-muted uppercase">
          <span>Departamentos ({filteredDepartamentos.length})</span>
          <span>Rest. / Merc.</span>
        </div>

        <div class="space-y-1">
          {#each filteredDepartamentos as dept (dept.ccdd)}
            {@const total = dept.restaurantesOsm + dept.mercadosCenama}
            {@const pct = Math.max(4, Math.round((total / maxDeptMetric) * 100))}
            <button
              type="button"
              onclick={() => void selectDepartment(dept)}
              class="w-full rounded-[8px] border border-transparent px-2.5 py-2 text-left transition-colors hover:border-line hover:bg-canvas"
            >
              <div class="flex items-baseline justify-between gap-2">
                <span class="truncate text-xs font-bold text-ink">
                  {titleCaseEs(dept.departamento)}
                </span>
                <span class="shrink-0 text-xs font-bold text-ink tabular-nums">
                  {formatNumber(dept.restaurantesOsm)}
                  <span class="font-normal text-muted">/</span>
                  <span class="text-gold-deep">
                    {formatNumber(dept.mercadosCenama)}
                  </span>
                </span>
              </div>
              <div class="mt-1 flex items-center justify-between text-[11px] text-muted tabular-nums">
                <span>{formatNumber(dept.puestosActivos)} puestos activos</span>
              </div>
              <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-warm">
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

    <div class="border-t border-line bg-canvas px-4 py-2.5 text-[11px] text-muted">
      Fuentes: CENAMA (INEI / PRODUCE) y OpenStreetMap Perú · CDN R2
    </div>
  </aside>
</div>
