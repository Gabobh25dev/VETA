<script lang="ts">
  import {
    evaluateAgencyCoverage,
    formatTravelDuration,
    type AgencyFeature,
    type AgencyFeatureCollection
  } from '@/lib/coverageGeo'
  import {
    API_BASE_URL,
    CDN_BASE_URL,
    createCartoLightStyle,
    formatNumber,
    formatShortDate,
    titleCaseEs,
    type AnalyticsOverview
  } from '@/lib/vetaApi'
  import { RefreshCw } from 'lucide-svelte'
  import * as maplibregl from 'maplibre-gl'
  import 'maplibre-gl/dist/maplibre-gl.css'
  import { onMount } from 'svelte'

  let days = $state<number>(30)
  let selectedDept = $state<string>('')
  let selectedTipo = $state<string>('')

  let overview = $state<AnalyticsOverview | null>(null)
  let liveCount = $state<number | null>(null)
  let liveHotspotsOnline = $state<number>(0)
  let availableDepartments = $state<string[]>([])
  let loading = $state(true)
  let errorMsg = $state('')
  let hoveredDayIdx = $state<number | null>(null)

  let mapContainer = $state<HTMLDivElement | null>(null)
  let mapInstance: maplibregl.Map | null = null
  let mapReady = $state(false)
  let activePopup: maplibregl.Popup | null = null
  let agencies = $state<AgencyFeature[]>([])

  const SEGMENT_ORDER = ['AAA', 'AA', 'A', 'B', 'C', 'SIN_HISTORIAL']
  const SEGMENT_COLORS: Record<string, string> = {
    AAA: '#0F6E56',
    AA: '#1D8A6E',
    A: '#5BA992',
    B: '#F7B828',
    C: '#D97706',
    SIN_HISTORIAL: '#A89F9A'
  }

  const maxDailySessions = $derived(
    overview && overview.porDia.length > 0
      ? Math.max(1, ...overview.porDia.map((d) => d.sesiones))
      : 1
  )

  const totalRiskCount = $derived.by(() => {
    if (!overview) return 1
    const sum = Object.values(overview.porSegmentoRiesgo).reduce(
      (acc, val) => acc + (val || 0),
      0
    )
    return Math.max(1, sum)
  })

  const hoveredDay = $derived(
    overview && hoveredDayIdx !== null
      ? overview.porDia[hoveredDayIdx] ?? null
      : null
  )

  function formatMinutes(min: number) {
    const h = Math.floor(min / 60)
    const m = min % 60
    if (h === 0) return `${m} min`
    return m === 0 ? `${h} h` : `${h} h ${m} min`
  }

  function syncHeatmapSource() {
    if (!mapInstance || !mapReady || !overview) return
    const src = mapInstance.getSource('veta-hotspots') as
      | maplibregl.GeoJSONSource
      | undefined
    src?.setData(overview.heatmap)

    const feats = overview.heatmap.features
    if (feats.length > 0) {
      const bounds = new maplibregl.LngLatBounds()
      for (const f of feats) {
        bounds.extend(f.geometry.coordinates)
      }
      mapInstance.fitBounds(bounds, {
        padding: 48,
        maxZoom: 12,
        duration: 500
      })
    }
  }

  async function fetchLivePresence() {
    try {
      const params = new URLSearchParams()
      if (selectedDept) params.set('departamento', selectedDept)
      if (selectedTipo) params.set('tipo', selectedTipo)
      const qs = params.toString()
      const res = await fetch(
        `${API_BASE_URL}/api/analytics/live-presence${qs ? `?${qs}` : ''}`
      )
      if (!res.ok) return
      const data = (await res.json()) as {
        totalConectadosAhora?: number
        hotspotsOnline?: number
      }
      if (typeof data.totalConectadosAhora === 'number') {
        liveCount = data.totalConectadosAhora
      }
      if (typeof data.hotspotsOnline === 'number') {
        liveHotspotsOnline = data.hotspotsOnline
      }
    } catch {
      // Silencioso en polling para no interrumpir la vista
    }
  }

  async function fetchOverview() {
    loading = true
    errorMsg = ''
    try {
      const params = new URLSearchParams({ days: String(days) })
      if (selectedDept) params.set('departamento', selectedDept)
      if (selectedTipo) params.set('tipo', selectedTipo)

      const res = await fetch(
        `${API_BASE_URL}/api/analytics/overview?${params.toString()}`
      )
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = (await res.json()) as AnalyticsOverview
      overview = data
      liveCount = data.kpis.usuariosConectadosAhora

      if (availableDepartments.length === 0 && data.porDepartamento.length > 0) {
        availableDepartments = data.porDepartamento.map((d) => d.departamento)
      }
      syncHeatmapSource()
    } catch {
      errorMsg =
        'No se pudo obtener la analítica histórica desde el backend VETA.'
    } finally {
      loading = false
    }
  }

  $effect(() => {
    void days
    void selectedDept
    void selectedTipo
    void fetchOverview()
  })

  onMount(() => {
    let alive = true
    void fetch(`${CDN_BASE_URL}/points/peru-agencias-cajatrujillo.geojson`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: AgencyFeatureCollection | null) => {
        if (alive && data?.features) agencies = data.features
      })
      .catch(() => {})

    if (mapContainer) {
      maplibregl.setWorkerUrl('/assets/maplibre-gl-worker.mjs')
      const map = new maplibregl.Map({
        container: mapContainer,
        style: createCartoLightStyle(false),
        center: [-76.8, -9.2],
        zoom: 5.2
      })
      map.addControl(
        new maplibregl.NavigationControl({ showCompass: false }),
        'bottom-right'
      )
      mapInstance = map

      let initialized = false
      const setupHotspotsMap = () => {
        if (!alive || initialized) return
        initialized = true
        map.addSource('veta-hotspots', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] }
        })

        map.addLayer({
          id: 'veta-heat',
          type: 'heatmap',
          source: 'veta-hotspots',
          paint: {
            'heatmap-weight': [
              'interpolate',
              ['linear'],
              ['get', 'sesiones'],
              0,
              0.2,
              80,
              1
            ],
            'heatmap-radius': 34,
            'heatmap-opacity': 0.55,
            'heatmap-color': [
              'interpolate',
              ['linear'],
              ['heatmap-density'],
              0,
              'rgba(217,20,22,0)',
              0.3,
              'rgba(247,184,40,0.55)',
              0.7,
              'rgba(217,20,22,0.8)',
              1,
              '#8B0A0D'
            ]
          }
        })

        map.addLayer({
          id: 'veta-points',
          type: 'circle',
          source: 'veta-hotspots',
          paint: {
            'circle-color': [
              'match',
              ['get', 'tipo'],
              'RESTAURANTE',
              '#D91416',
              '#F7B828'
            ],
            'circle-stroke-color': '#1C1615',
            'circle-stroke-width': 1.5,
            'circle-radius': [
              'interpolate',
              ['linear'],
              ['get', 'sesiones'],
              1,
              6,
              30,
              11,
              80,
              16
            ]
          }
        })

        map.on('mouseenter', 'veta-points', () => {
          map.getCanvas().style.cursor = 'pointer'
        })
        map.on('mouseleave', 'veta-points', () => {
          map.getCanvas().style.cursor = ''
        })
        map.on('click', 'veta-points', (e) => {
          const f = e.features?.[0]
          if (!f || f.geometry.type !== 'Point') return
          const [lon, lat] = f.geometry.coordinates as [number, number]
          const p = f.properties ?? {}
          const cov = evaluateAgencyCoverage(lon, lat, agencies)
          const covHtml = cov
            ? `<div style="margin-top:7px;padding-top:7px;border-top:1px solid #EAE2D9;font-size:11px;">
                <div style="font-weight:700;color:#1C1615;">Agencia: ${cov.agencyName}</div>
                <div style="color:#574B48;">${cov.distanceKm} km · ~${formatTravelDuration(cov.travelMinutes)} (${cov.mode})</div>
                <div style="display:inline-block;margin-top:4px;padding:2px 6px;border-radius:5px;background:${cov.withinPolicy ? '#E6F5F0' : '#FDECEC'};color:${cov.withinPolicy ? '#0F6E56' : '#B80F12'};font-weight:700;">
                  ${cov.withinPolicy ? 'Dentro de política (≤ 2h)' : 'Fuera de política (> 2h)'}
                </div>
              </div>`
            : ''
          activePopup?.remove()
          activePopup = new maplibregl.Popup({ offset: 12, maxWidth: '275px' })
            .setLngLat([lon, lat])
            .setHTML(
              `<div style="font-family:'Work Sans',sans-serif;color:#1C1615;">
                <div style="font-size:11px;font-weight:700;color:#B80F12;">${p.tipo} · ${titleCaseEs(String(p.departamento || ''))}</div>
                <div style="font-size:13px;font-weight:700;margin-top:2px;">${p.nombre || p.codigo}</div>
                <div style="font-size:12px;color:#3A302E;margin-top:6px;">
                  Sesiones: <strong>${p.sesiones}</strong> · Consent.: <strong>${p.tasaConsentimientoPct}%</strong><br/>
                  Recurrencia: <strong>${p.tasaRecurrenciaPct}%</strong>
                </div>
                ${covHtml}
              </div>`
            )
            .addTo(map)
        })

        mapReady = true
        syncHeatmapSource()
      }

      map.on('style.load', setupHotspotsMap)
      map.on('load', setupHotspotsMap)
      if (map.isStyleLoaded()) {
        setupHotspotsMap()
      }
    }

    const liveTimer = window.setInterval(() => {
      if (alive) void fetchLivePresence()
    }, 4000)
    void fetchLivePresence()

    return () => {
      alive = false
      window.clearInterval(liveTimer)
      activePopup?.remove()
      mapInstance?.remove()
      mapInstance = null
    }
  })
</script>

<div class="mx-auto max-w-[1440px] space-y-5 p-4 sm:p-6">
  <!-- Top Power BI Slicer Bar -->
  <div
    class="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line bg-surface px-4 py-3"
  >
    <div class="flex flex-wrap items-center gap-3">
      <div class="flex items-center gap-1 rounded-[8px] bg-surface-warm p-1">
        {#each [7, 15, 30, 90] as d}
          <button
            type="button"
            onclick={() => (days = d)}
            class={[
              'rounded-[6px] px-2.5 py-1 text-xs font-bold transition-colors tabular-nums',
              days === d
                ? 'bg-ink text-white'
                : 'text-muted hover:text-ink'
            ]}
          >
            {d}d
          </button>
        {/each}
      </div>

      <select
        aria-label="Filtrar por departamento"
        bind:value={selectedDept}
        class="h-8 rounded-[8px] border border-line bg-surface px-2.5 text-xs font-semibold text-ink outline-none focus:border-brand-red-cta"
      >
        <option value="">Todos los departamentos</option>
        {#each availableDepartments as dept}
          <option value={dept}>{titleCaseEs(dept)}</option>
        {/each}
      </select>

      <div class="flex items-center gap-1 rounded-[8px] border border-line bg-surface p-0.5">
        {#each [
          { val: '', label: 'Todos' },
          { val: 'MERCADO', label: 'Mercados' },
          { val: 'RESTAURANTE', label: 'Restaurantes' }
        ] as opt}
          <button
            type="button"
            onclick={() => (selectedTipo = opt.val)}
            class={[
              'rounded-[6px] px-2.5 py-1 text-xs font-semibold transition-colors',
              selectedTipo === opt.val
                ? 'bg-brand-red-cta text-white'
                : 'text-muted hover:text-ink'
            ]}
          >
            {opt.label}
          </button>
        {/each}
      </div>
    </div>

    <button
      type="button"
      onclick={() => void fetchOverview()}
      disabled={loading}
      class="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-line bg-surface px-3 text-xs font-bold text-ink transition-colors hover:border-ink disabled:opacity-50"
    >
      <RefreshCw class={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
      <span>Actualizar</span>
    </button>
  </div>

  {#if errorMsg}
    <div
      role="alert"
      class="rounded-[12px] border border-warn/30 bg-warn-soft p-4 text-sm font-semibold text-warn"
    >
      {errorMsg}
    </div>
  {/if}

  <!-- KPI Row: indicadores operativos y comerciales del programa VETA -->
  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <div class="rounded-[12px] border border-line bg-surface p-4">
      <span class="block text-xs font-semibold text-muted">
        Usuarios conectados ahora
      </span>
      <p class="mt-1.5 mb-0 font-display text-3xl font-extrabold text-ink tabular-nums">
        {liveCount != null
          ? formatNumber(liveCount)
          : overview?.kpis.usuariosConectadosAhora != null
            ? formatNumber(overview.kpis.usuariosConectadosAhora)
            : '—'}
      </p>
      <p
        class={[
          'mt-1 mb-0 text-[11px] font-semibold tabular-nums',
          liveHotspotsOnline > 0 ? 'text-ok' : 'text-muted'
        ]}
      >
        {liveCount != null || overview
          ? liveHotspotsOnline > 0
            ? `En vivo · ${liveHotspotsOnline} hotspot activo`
            : 'En vivo · sin hotspots activos'
          : 'Cargando...'}
      </p>
    </div>

    <div class="rounded-[12px] border border-line bg-surface p-4">
      <span class="block text-xs font-semibold text-muted">
        Usuarios que no son clientes
      </span>
      <p class="mt-1.5 mb-0 font-display text-3xl font-extrabold text-ink tabular-nums">
        {overview?.kpis.porcentajeNoClientesPct != null ? `${overview.kpis.porcentajeNoClientesPct}%` : '—'}
      </p>
      <p class="mt-1 mb-0 text-[11px] text-muted tabular-nums">
        {overview?.kpis.usuariosNoClientes != null
          ? `${formatNumber(overview.kpis.usuariosNoClientes)} de ${formatNumber(overview.kpis.usuariosConConsentimiento)} sin productos vigentes`
          : 'Cargando...'}
      </p>
    </div>

    <div class="rounded-[12px] border border-line bg-surface p-4">
      <span class="block text-xs font-semibold text-muted">
        Tiempo promedio de permanencia
      </span>
      <p class="mt-1.5 mb-0 font-display text-3xl font-extrabold text-ink tabular-nums">
        {overview?.kpis.dwellTimePromedioMin != null ? formatMinutes(overview.kpis.dwellTimePromedioMin) : '—'}
      </p>
      <p class="mt-1 mb-0 text-[11px] text-muted tabular-nums">
        {overview ? 'Por usuario único al día' : 'Cargando...'}
      </p>
    </div>

    <div class="rounded-[12px] border border-line bg-surface p-4">
      <span class="block text-xs font-semibold text-muted">
        Con consentimiento
      </span>
      <p class="mt-1.5 mb-0 font-display text-3xl font-extrabold text-brand-red-deep tabular-nums">
        {overview
          ? formatNumber(overview.kpis.usuariosConConsentimiento)
          : '—'}
      </p>
      <p class="mt-1 mb-0 text-[11px] text-muted tabular-nums">
        {overview
          ? `${overview.kpis.tasaConsentimientoPct}% opt-in Ley N° 29733`
          : 'Cargando...'}
      </p>
    </div>
  </div>

  <!-- Row 2: Daily Trend Chart + Commercial Opportunity Segments -->
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
    <!-- Daily Sessions vs Consents Bar Chart -->
    <section
      class="rounded-[12px] border border-line bg-surface p-5 lg:col-span-7"
    >
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 class="m-0 font-display text-base font-extrabold text-ink">
            Evolución diaria de captación VETA
          </h2>
          <p class="mt-0.5 mb-0 text-xs text-muted">
            Sesiones totales vs. consentimientos explícitos generados por la
            solución
          </p>
        </div>
        <div class="flex items-center gap-4 text-[11px] font-semibold text-muted">
          <span class="inline-flex items-center gap-1.5">
            <span class="h-2.5 w-2.5 rounded-xs bg-[#D8CFC6]"></span>
            Sesiones
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="h-2.5 w-2.5 rounded-xs bg-brand-red-cta"></span>
            Consentimientos
          </span>
        </div>
      </div>

      <!-- Hover readout bar -->
      <div class="mt-3 flex h-6 items-center justify-between text-xs text-muted">
        {#if hoveredDay}
          <span class="font-bold text-ink">
            {formatShortDate(hoveredDay.fecha)}
          </span>
          <span class="tabular-nums">
            <strong class="text-ink">{hoveredDay.sesiones}</strong> sesiones ·
            <strong class="text-brand-red-deep">{hoveredDay.consentimientos}</strong>
            consentimientos ·
            <strong class="text-ok">{hoveredDay.nuevosUsuarios}</strong> nuevos
          </span>
        {:else}
          <span>Pasa el cursor sobre cualquier día para ver el detalle.</span>
        {/if}
      </div>

      {#if overview && overview.porDia.length > 0}
        <div class="mt-2 h-[210px] w-full">
          <svg
            viewBox={`0 0 ${Math.max(overview.porDia.length * 22, 320)} 180`}
            class="h-full w-full overflow-visible"
            role="img"
            aria-label="Gráfico de sesiones y consentimientos por día"
          >
            <!-- Horizontal guide lines -->
            {#each [0, 0.25, 0.5, 0.75, 1] as step}
              {@const y = 152 - step * 136}
              <line
                x1="0"
                y1={y}
                x2={Math.max(overview.porDia.length * 22, 320)}
                y2={y}
                stroke="#EFEAE4"
                stroke-width="1"
              />
            {/each}

            {#each overview.porDia as day, i}
              {@const colW =
                Math.max(overview.porDia.length * 22, 320) /
                overview.porDia.length}
              {@const barW = Math.max(6, Math.min(16, colW * 0.65))}
              {@const x = i * colW + (colW - barW) / 2}
              {@const hSes = Math.max(2, (day.sesiones / maxDailySessions) * 136)}
              {@const hCon = Math.max(
                0,
                (day.consentimientos / maxDailySessions) * 136
              )}
              <g
                onmouseenter={() => (hoveredDayIdx = i)}
                onmouseleave={() => (hoveredDayIdx = null)}
                class="cursor-pointer"
              >
                <rect
                  x={i * colW}
                  y="10"
                  width={colW}
                  height="150"
                  fill={hoveredDayIdx === i ? 'rgba(28,22,21,0.04)' : 'transparent'}
                />
                <rect
                  {x}
                  y={152 - hSes}
                  width={barW}
                  height={hSes}
                  rx="2"
                  fill="#D8CFC6"
                />
                <rect
                  {x}
                  y={152 - hCon}
                  width={barW}
                  height={hCon}
                  rx="2"
                  fill="#D91416"
                />
                {#if i === 0 || i === overview.porDia.length - 1 || i % Math.max(1, Math.ceil(overview.porDia.length / 6)) === 0}
                  <text
                    x={x + barW / 2}
                    y="170"
                    text-anchor="middle"
                    fill="#574B48"
                    font-size="9.5"
                    font-family="Work Sans, sans-serif"
                  >
                    {formatShortDate(day.fecha)}
                  </text>
                {/if}
              </g>
            {/each}
          </svg>
        </div>
      {:else if loading}
        <div class="mt-4 h-[210px] animate-pulse rounded-[10px] bg-surface-warm"></div>
      {:else}
        <p class="py-16 text-center text-xs text-muted">
          Sin sesiones registradas para los filtros seleccionados.
        </p>
      {/if}
    </section>

    <!-- Prioridad de Oportunidad Comercial (Ley 29733 compliant labeling) -->
    <section
      class="flex flex-col justify-between rounded-[12px] border border-line bg-surface p-5 lg:col-span-5"
    >
      <div>
        <h2 class="m-0 font-display text-base font-extrabold text-ink">
          Prioridad de oportunidad comercial
        </h2>
        <p class="mt-0.5 mb-0 text-xs text-muted">
          Cruce interno solo sobre usuarios con consentimiento activo (no
          representa aprobación automática).
        </p>

        <div class="mt-5 space-y-3">
          {#each SEGMENT_ORDER as seg}
            {@const count = overview?.porSegmentoRiesgo?.[seg] ?? 0}
            {@const pct = Math.round((count / totalRiskCount) * 100)}
            <div>
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-ink">
                  {seg === 'SIN_HISTORIAL' ? 'Sin historial SBS' : `Segmento ${seg}`}
                </span>
                <span class="font-semibold text-muted tabular-nums">
                  <strong class="text-ink">{formatNumber(count)}</strong> ({pct}%)
                </span>
              </div>
              <div class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-warm">
                <div
                  class="h-full rounded-full transition-all duration-300"
                  style={`width: ${Math.max(count > 0 ? 3 : 0, pct)}%; background-color: ${SEGMENT_COLORS[seg] || '#574B48'}`}
                ></div>
              </div>
            </div>
          {/each}
        </div>
      </div>

      <div class="mt-5 border-t border-line-soft pt-3.5 text-[11px] text-muted">
        Datos internos simulados con fines de demostración para Inteligencia de
        Negocios de Caja Trujillo.
      </div>
    </section>
  </div>

  <!-- Row 3: Hotspot Heatmap + Top Hotspots Table -->
  <div class="grid grid-cols-1 gap-4 lg:grid-cols-12">
    <section
      class="overflow-hidden rounded-[12px] border border-line bg-surface lg:col-span-5"
    >
      <div class="border-b border-line px-4 py-3">
        <h2 class="m-0 font-display text-base font-extrabold text-ink">
          Mapa de calor de hotspots VETA
        </h2>
        <p class="mt-0.5 mb-0 text-xs text-muted">
          Puntos activos desplegados (dorado: mercados · rojo: restaurantes)
        </p>
      </div>
      <div bind:this={mapContainer} class="h-[340px] w-full bg-[#EAE6E0]"></div>
    </section>

    <section
      class="overflow-hidden rounded-[12px] border border-line bg-surface lg:col-span-7"
    >
      <div class="border-b border-line px-5 py-3">
        <h2 class="m-0 font-display text-base font-extrabold text-ink">
          Rendimiento por punto de acceso (Top Hotspots)
        </h2>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full border-collapse text-left text-xs">
          <thead>
            <tr class="border-b border-line bg-canvas text-[11px] font-bold text-muted uppercase">
              <th class="px-4 py-2.5">Hotspot / Zona</th>
              <th class="px-3 py-2.5">Agencia / ≤ 2h</th>
              <th class="px-3 py-2.5">Canal</th>
              <th class="px-3 py-2.5 text-right">Sesiones</th>
              <th class="px-3 py-2.5 text-right">Consent.</th>
              <th class="px-3 py-2.5 text-right">Recurr.</th>
              <th class="px-4 py-2.5 text-right">App</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line-soft">
            {#if overview && overview.topHotspots.length > 0}
              {#each overview.topHotspots as hs (hs.codigo)}
                {@const cov = evaluateAgencyCoverage(hs.lon, hs.lat, agencies)}
                <tr class="hover:bg-canvas/70">
                  <td class="px-4 py-2.5">
                    <span class="block font-bold text-ink">{hs.nombre}</span>
                    <span class="text-[11px] text-muted">
                      {titleCaseEs(hs.distrito)}, {titleCaseEs(hs.departamento)}
                    </span>
                  </td>
                  <td class="px-3 py-2.5">
                    {#if cov}
                      <span class="block text-[11px] font-bold text-ink">
                        {cov.agencyName}
                      </span>
                      <span
                        class={[
                          'inline-block rounded px-1.5 py-0.5 text-[10px] font-bold',
                          cov.withinPolicy
                            ? 'bg-ok-soft text-ok'
                            : 'bg-warn-soft text-warn'
                        ]}
                      >
                        {cov.withinPolicy
                          ? `≤ 2h (${cov.mode})`
                          : '> 2h fuera'}
                      </span>
                    {:else}
                      <span class="text-[11px] text-muted">—</span>
                    {/if}
                  </td>
                  <td class="px-3 py-2.5">
                    <span
                      class={[
                        'inline-block rounded-md px-2 py-0.5 text-[10px] font-bold',
                        hs.tipo === 'RESTAURANTE'
                          ? 'bg-brand-red-soft text-brand-red-deep'
                          : 'bg-gold-soft text-gold-deep'
                      ]}
                    >
                      {hs.tipo === 'RESTAURANTE' ? 'Restaurante' : 'Mercado'}
                    </span>
                  </td>
                  <td class="px-3 py-2.5 text-right font-bold text-ink tabular-nums">
                    {formatNumber(hs.sesiones)}
                  </td>
                  <td class="px-3 py-2.5 text-right font-semibold text-brand-red-deep tabular-nums">
                    {hs.tasaConsentimientoPct}%
                  </td>
                  <td class="px-3 py-2.5 text-right font-semibold text-ok tabular-nums">
                    {hs.tasaRecurrenciaPct}%
                  </td>
                  <td class="px-4 py-2.5 text-right font-semibold text-ink tabular-nums">
                    {hs.appRegistrados}
                  </td>
                </tr>
              {/each}
            {:else}
              <tr>
                <td colspan="7" class="px-4 py-8 text-center text-muted">
                  {loading
                    ? 'Cargando hotspots...'
                    : 'No hay hotspots para los filtros elegidos.'}
                </td>
              </tr>
            {/if}
          </tbody>
        </table>
      </div>
    </section>
  </div>
</div>
