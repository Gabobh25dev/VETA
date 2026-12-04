<script lang="ts">
  import { TRUJILLO_DISTRICTS_META } from '@/constants/partners'
  import { LocateFixed, MapPin, Navigation } from 'lucide-svelte'
  import { onMount } from 'svelte'

  interface Props {
    selectedDistrict: string
    onLocationPicked: (payload: {
      lat: number
      lng: number
      suggestedAddress?: string
      suggestedDistrict?: string
    }) => void
  }

  let { selectedDistrict, onLocationPicked }: Props = $props()

  let mapContainer = $state<HTMLDivElement | null>(null)
  let pinLat = $state<number | null>(null)
  let pinLng = $state<number | null>(null)
  let lookupStatus = $state('')
  let geoError = $state('')
  let isLocating = $state(false)

  let leafletLib: typeof import('leaflet') | null = null
  let mapInstance: import('leaflet').Map | null = null
  let markerInstance: import('leaflet').Marker | null = null

  function findClosestDistrict(lat: number, lng: number): string {
    const candidates = TRUJILLO_DISTRICTS_META.filter(
      (d) => d.name !== 'Otro distrito de La Libertad'
    )
    let best = candidates[0]
    let minDist = Infinity
    for (const d of candidates) {
      const dist = Math.hypot(d.lat - lat, d.lng - lng)
      if (dist < minDist) {
        minDist = dist
        best = d
      }
    }
    return minDist > 0.18 ? 'Otro distrito de La Libertad' : best.name
  }

  function createPinIcon(L: typeof import('leaflet')) {
    return L.divIcon({
      className: 'ct-map-pin',
      html: `<div style="width:34px;height:34px;border-radius:999px 999px 999px 0;transform:rotate(-45deg);background:#D91416;border:3px solid #1C1615;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 18px rgba(28,22,21,0.35);"><div style="width:10px;height:10px;border-radius:999px;background:#F7B828;transform:rotate(45deg);"></div></div>`,
      iconSize: [34, 34],
      iconAnchor: [17, 34]
    })
  }

  async function reverseGeocode(lat: number, lng: number) {
    lookupStatus = 'Buscando dirección aproximada...'
    const fallbackDistrict = findClosestDistrict(lat, lng)
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=es`,
        { headers: { Accept: 'application/json' } }
      )
      if (!res.ok) throw new Error('reverse failed')
      const data = await res.json()
      const addr = data?.address ?? {}
      const road = [addr.road, addr.house_number].filter(Boolean).join(' ')
      const area = addr.neighbourhood || addr.suburb || addr.quarter || ''
      const suggestedAddress = [road, area].filter(Boolean).join(', ')
      lookupStatus = suggestedAddress
        ? `Punto marcado cerca de ${suggestedAddress}`
        : `Coordenadas marcadas en ${fallbackDistrict}`
      onLocationPicked({
        lat,
        lng,
        suggestedAddress: suggestedAddress || undefined,
        suggestedDistrict: fallbackDistrict
      })
    } catch {
      lookupStatus = `Punto marcado en ${fallbackDistrict}. Puedes ajustar tu dirección exacta abajo.`
      onLocationPicked({
        lat,
        lng,
        suggestedDistrict: fallbackDistrict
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
        TRUJILLO_DISTRICTS_META.find((d) => d.name === selectedDistrict) ??
        TRUJILLO_DISTRICTS_META[0]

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
    if (!mapInstance || !selectedDistrict) return
    const found = TRUJILLO_DISTRICTS_META.find(
      (d) => d.name === selectedDistrict
    )
    if (found) {
      mapInstance.flyTo([found.lat, found.lng], found.zoom, { duration: 0.6 })
    }
  })
</script>

<div class="rounded-[14px] border border-line bg-canvas p-3.5">
  <div class="mb-2.5 flex flex-wrap items-center justify-between gap-2">
    <div class="flex items-center gap-2 text-sm font-bold text-ink">
      <MapPin class="h-4 w-4 text-brand-red-deep" strokeWidth={2.3} />
      <span>Ubica tu restaurante en el mapa de Trujillo</span>
    </div>
    <button
      type="button"
      onclick={handleUseMyLocation}
      disabled={isLocating}
      class="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink transition-colors hover:border-ink disabled:opacity-60"
    >
      <LocateFixed class="h-3.5 w-3.5 text-brand-red-deep" strokeWidth={2.2} />
      <span>{isLocating ? 'Ubicando...' : 'Usar mi ubicación'}</span>
    </button>
  </div>

  <div
    bind:this={mapContainer}
    class="h-[250px] w-full overflow-hidden rounded-[10px] border border-line bg-surface-warm sm:h-[280px]"
    aria-label="Mapa interactivo de Trujillo para marcar la ubicación del restaurante"
  ></div>

  <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
    <p class="m-0 flex items-center gap-1.5 text-muted">
      <Navigation class="h-3.5 w-3.5 flex-none text-brand-red-deep" />
      <span>
        {#if lookupStatus}
          {lookupStatus}
        {:else}
          Haz clic en el mapa o arrastra el pin para completar tu dirección
          automáticamente.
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
