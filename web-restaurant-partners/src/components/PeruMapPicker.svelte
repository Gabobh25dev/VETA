<script lang="ts">
  import { PERU_REGIONS } from '@/constants/partners'
  import { CheckCircle2, LocateFixed, MapPin, Navigation, Search } from 'lucide-svelte'
  import { onMount } from 'svelte'

  interface Props {
    selectedRegion: string
    onLocationPicked: (payload: {
      lat: number
      lng: number
      suggestedAddress?: string
      suggestedDistrict?: string
      suggestedRegion?: string
    }) => void
  }

  let { selectedRegion, onLocationPicked }: Props = $props()

  let mapContainer = $state<HTMLDivElement | null>(null)
  let pinLat = $state<number | null>(null)
  let pinLng = $state<number | null>(null)
  let lookupStatus = $state('')
  let lookupSuccess = $state(false)
  let geoError = $state('')
  let isLocating = $state(false)
  let searchQuery = $state('')
  let isSearching = $state(false)

  let leafletLib: typeof import('leaflet') | null = null
  let mapInstance: import('leaflet').Map | null = null
  let markerInstance: import('leaflet').Marker | null = null
  let lastProgrammaticRegion = ''

  function normalizeText(value: string): string {
    return value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
  }

  function matchPeruRegion(
    candidates: Array<string | undefined>,
    lat: number,
    lng: number
  ): string {
    const joined = normalizeText(candidates.filter(Boolean).join(' '))
    for (const r of PERU_REGIONS) {
      if (r.name === 'Otra región del Perú') continue
      const rn = normalizeText(r.name)
      const cap = normalizeText(r.capital)
      if (joined.includes(rn) || joined.includes(cap)) {
        return r.name
      }
    }
    // Geographic fallback to closest Peruvian region capital
    const realRegions = PERU_REGIONS.filter(
      (r) => r.name !== 'Otra región del Perú'
    )
    let best = realRegions[0]
    let minDist = Infinity
    for (const r of realRegions) {
      const dist = Math.hypot(r.lat - lat, r.lng - lng)
      if (dist < minDist) {
        minDist = dist
        best = r
      }
    }
    return minDist > 2.2 ? 'Otra región del Perú' : best.name
  }

  function createPinIcon(L: typeof import('leaflet')) {
    return L.divIcon({
      className: 'ct-map-pin',
      html: `<div style="width:36px;height:36px;border-radius:999px 999px 999px 0;transform:rotate(-45deg);background:#D91416;border:3px solid #1C1615;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 18px rgba(28,22,21,0.35);"><div style="width:10px;height:10px;border-radius:999px;background:#F7B828;transform:rotate(45deg);"></div></div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 36]
    })
  }

  async function reverseGeocode(lat: number, lng: number) {
    lookupSuccess = false
    lookupStatus = 'Obteniendo región, distrito y dirección del puntero...'
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1&zoom=18&accept-language=es`,
        { headers: { Accept: 'application/json' } }
      )
      if (!res.ok) throw new Error('reverse failed')
      const data = await res.json()
      const addr = data?.address ?? {}

      const suggestedRegion = matchPeruRegion(
        [addr.state, addr.region, addr.province, addr.county, addr.city],
        lat,
        lng
      )

      const rawDistrict =
        addr.city_district ||
        addr.suburb ||
        addr.municipality ||
        addr.town ||
        addr.village ||
        addr.city ||
        addr.county ||
        ''

      const cleanDistrict = rawDistrict
        .replace(/^Distrito de\s+/i, '')
        .replace(/^Provincia de\s+/i, '')
        .trim()

      const streetPart = [
        addr.road || addr.pedestrian || addr.residential || addr.amenity,
        addr.house_number
      ]
        .filter(Boolean)
        .join(' ')
      const neighbourhood = addr.neighbourhood || addr.quarter || ''
      let suggestedAddress = [streetPart, neighbourhood]
        .filter(Boolean)
        .join(', ')

      if (!suggestedAddress && typeof data?.display_name === 'string') {
        suggestedAddress = data.display_name
          .split(',')
          .slice(0, 2)
          .map((s: string) => s.trim())
          .filter(Boolean)
          .join(', ')
      }

      lastProgrammaticRegion = suggestedRegion
      lookupSuccess = true
      lookupStatus = suggestedAddress
        ? `Datos completados: ${suggestedAddress}${cleanDistrict ? ` (${cleanDistrict}, ${suggestedRegion})` : ''}`
        : `Ubicado en ${cleanDistrict || suggestedRegion}. Puedes afinar tu dirección abajo.`

      onLocationPicked({
        lat,
        lng,
        suggestedAddress: suggestedAddress || undefined,
        suggestedDistrict: cleanDistrict || undefined,
        suggestedRegion
      })
    } catch {
      const fallbackRegion = matchPeruRegion([], lat, lng)
      lastProgrammaticRegion = fallbackRegion
      lookupSuccess = true
      lookupStatus = `Puntero marcado en ${fallbackRegion}. Completa tu calle y número abajo.`
      onLocationPicked({
        lat,
        lng,
        suggestedRegion: fallbackRegion
      })
    }
  }

  function placePin(lat: number, lng: number, shouldGeocode = true) {
    if (!leafletLib || !mapInstance) return
    pinLat = lat
    pinLng = lng

    if (!markerInstance) {
      markerInstance = leafletLib
        .marker([lat, lng], {
          draggable: true,
          icon: createPinIcon(leafletLib)
        })
        .addTo(mapInstance)

      markerInstance.on('dragend', () => {
        if (!markerInstance) return
        const pos = markerInstance.getLatLng()
        placePin(pos.lat, pos.lng, true)
      })
    } else {
      markerInstance.setLatLng([lat, lng])
    }

    if (shouldGeocode) {
      void reverseGeocode(lat, lng)
    }
  }

  async function handleSearchPlace() {
    const q = searchQuery.trim()
    if (!q || !mapInstance) return
    geoError = ''
    isSearching = true
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(`${q}, Peru`)}&limit=1&accept-language=es`,
        { headers: { Accept: 'application/json' } }
      )
      if (!res.ok) throw new Error('search failed')
      const results = await res.json()
      if (!Array.isArray(results) || results.length === 0) {
        geoError = 'No encontramos ese lugar en Perú. Prueba con tu calle o distrito.'
        return
      }
      const lat = Number(results[0].lat)
      const lng = Number(results[0].lon)
      mapInstance.flyTo([lat, lng], 16, { duration: 0.7 })
      placePin(lat, lng, true)
    } catch {
      geoError = 'No se pudo buscar ahora. Haz clic directo en el mapa.'
    } finally {
      isSearching = false
    }
  }

  function handleUseMyLocation() {
    geoError = ''
    if (!navigator.geolocation) {
      geoError = 'Tu navegador no permite geolocalización. Haz clic en el mapa.'
      return
    }
    isLocating = true
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        isLocating = false
        const { latitude, longitude } = pos.coords
        mapInstance?.flyTo([latitude, longitude], 16, { duration: 0.7 })
        placePin(latitude, longitude, true)
      },
      () => {
        isLocating = false
        geoError =
          'No pudimos acceder a tu GPS. Toca directamente en el mapa para ubicar tu local.'
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  onMount(() => {
    let mounted = true
    ;(async () => {
      const L = await import('leaflet')
      if (!mounted || !mapContainer) return
      leafletLib = L

      const initial =
        PERU_REGIONS.find((r) => r.name === selectedRegion) ?? {
          lat: -9.8,
          lng: -76.0,
          zoom: 5
        }

      mapInstance = L.map(mapContainer, {
        center: [initial.lat, initial.lng],
        zoom: initial.zoom,
        scrollWheelZoom: false
      })

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19
      }).addTo(mapInstance)

      mapInstance.on('click', (e: import('leaflet').LeafletMouseEvent) => {
        placePin(e.latlng.lat, e.latlng.lng, true)
      })
    })()

    return () => {
      mounted = false
      mapInstance?.remove()
      mapInstance = null
      markerInstance = null
    }
  })

  $effect(() => {
    if (!mapInstance || !selectedRegion) return
    // Do not recenter if the region update just came from placing/dragging the pin
    if (selectedRegion === lastProgrammaticRegion) {
      lastProgrammaticRegion = ''
      return
    }
    const found = PERU_REGIONS.find((r) => r.name === selectedRegion)
    if (found) {
      mapInstance.flyTo([found.lat, found.lng], found.zoom, { duration: 0.65 })
    }
  })
</script>

<div class="rounded-[14px] border border-line bg-canvas p-4">
  <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
    <div class="flex items-center gap-2 text-sm font-bold text-ink">
      <MapPin class="h-4 w-4 text-brand-red-deep" strokeWidth={2.3} />
      <span>Coloca el puntero en tu local para autocompletar los datos</span>
    </div>
    <button
      type="button"
      onclick={handleUseMyLocation}
      disabled={isLocating}
      class="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink transition-colors hover:border-ink disabled:opacity-60"
    >
      <LocateFixed class="h-3.5 w-3.5 text-brand-red-deep" strokeWidth={2.2} />
      <span>{isLocating ? 'Ubicando...' : 'Usar mi GPS'}</span>
    </button>
  </div>

  <!-- Search bar inside map -->
  <div class="mb-3 flex gap-2">
    <div class="relative flex-1">
      <Search
        class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
      />
      <input
        type="text"
        placeholder="Buscar calle, avenida o distrito en Perú (ej. Av. Larco, Miraflores)"
        bind:value={searchQuery}
        onkeydown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            void handleSearchPlace()
          }
        }}
        class="h-10 w-full rounded-[10px] border border-line bg-surface pr-3 pl-10 text-sm text-ink outline-none placeholder:text-muted focus:border-brand-red-cta"
      />
    </div>
    <button
      type="button"
      onclick={handleSearchPlace}
      disabled={isSearching || !searchQuery.trim()}
      class="inline-flex h-10 items-center justify-center rounded-[10px] bg-ink px-4 text-xs font-bold text-white transition-colors hover:bg-ink-2 disabled:opacity-50"
    >
      {isSearching ? 'Buscando...' : 'Buscar'}
    </button>
  </div>

  <div
    bind:this={mapContainer}
    class="h-[270px] w-full overflow-hidden rounded-[10px] border border-line bg-surface-warm sm:h-[300px]"
    aria-label="Mapa interactivo del Perú para marcar la ubicación del restaurante"
  ></div>

  <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
    <p
      class={[
        'm-0 flex items-center gap-1.5 font-medium',
        lookupSuccess ? 'text-ok' : 'text-muted'
      ]}
    >
      {#if lookupSuccess}
        <CheckCircle2 class="h-4 w-4 flex-none text-ok" strokeWidth={2.2} />
      {:else}
        <Navigation class="h-3.5 w-3.5 flex-none text-brand-red-deep" />
      {/if}
      <span>
        {#if lookupStatus}
          {lookupStatus}
        {:else}
          Haz clic en el mapa o arrastra el puntero: llenaremos región, distrito
          y dirección automáticamente.
        {/if}
      </span>
    </p>
    {#if pinLat !== null && pinLng !== null}
      <span class="font-semibold text-ink-2 tabular-nums">
        {pinLat.toFixed(4)}, {pinLng.toFixed(4)}
      </span>
    {/if}
  </div>

  {#if geoError}
    <p class="mt-2 mb-0 text-xs font-semibold text-warn">{geoError}</p>
  {/if}
</div>
