<script lang="ts">
  import {
    API_BASE_URL,
    formatRelativeTime,
    formatSoles,
    titleCaseEs,
    type PartnerApplicationItem,
    type PartnerStatsResponse,
    type PartnerStatus,
    type WifiSessionItem
  } from '@/lib/vetaApi'
  import {
    Check,
    Pause,
    Play,
    RefreshCw,
    ShieldOff,
    X
  } from 'lucide-svelte'
  import { onMount } from 'svelte'

  type WifiSubTab = 'recent' | 'leads'

  let wifiTab = $state<WifiSubTab>('recent')
  let onlyRecurrentLeads = $state(false)
  let partnerFilter = $state<'ALL' | PartnerStatus>('ALL')

  let recentSessions = $state<WifiSessionItem[]>([])
  let leads = $state<WifiSessionItem[]>([])
  let partners = $state<PartnerApplicationItem[]>([])
  let partnerStats = $state<PartnerStatsResponse | null>(null)

  let isPolling = $state(true)
  let loading = $state(true)
  let lastSyncLabel = $state('—')
  let errorMsg = $state('')

  let revokingId = $state<string | null>(null)
  let updatingPartnerId = $state<string | null>(null)

  const filteredPartners = $derived(
    partnerFilter === 'ALL'
      ? partners
      : partners.filter((p) => p.estado === partnerFilter)
  )

  const activeWifiList = $derived(
    wifiTab === 'recent' ? recentSessions : leads
  )

  async function fetchLiveAll(silent = false) {
    if (!silent) loading = true
    errorMsg = ''
    try {
      const leadsParams = new URLSearchParams({ limit: '50' })
      if (onlyRecurrentLeads) leadsParams.set('soloRecurrentes', 'true')

      const [recentRes, leadsRes, partnersRes, statsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/wifi-sessions/recent?limit=30`),
        fetch(`${API_BASE_URL}/api/wifi-sessions/leads?${leadsParams.toString()}`),
        fetch(`${API_BASE_URL}/api/partner-applications`),
        fetch(`${API_BASE_URL}/api/partner-applications/stats`)
      ])

      if (recentRes.ok) recentSessions = await recentRes.json()
      if (leadsRes.ok) leads = await leadsRes.json()
      if (partnersRes.ok) partners = await partnersRes.json()
      if (statsRes.ok) partnerStats = await statsRes.json()

      const now = new Date()
      lastSyncLabel = now.toLocaleTimeString('es-PE', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
    } catch {
      errorMsg = 'Error al sincronizar el feed en vivo con la API.'
    } finally {
      loading = false
    }
  }

  async function handleRevokeConsent(session: WifiSessionItem) {
    revokingId = session.id
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/wifi-sessions/${session.id}/revoke`,
        { method: 'PATCH' }
      )
      if (res.ok) {
        await fetchLiveAll(true)
      }
    } finally {
      revokingId = null
    }
  }

  async function handlePartnerStatus(id: string, estado: PartnerStatus) {
    updatingPartnerId = id
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/partner-applications/${id}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ estado })
        }
      )
      if (res.ok) {
        await fetchLiveAll(true)
      }
    } finally {
      updatingPartnerId = null
    }
  }

  $effect(() => {
    void onlyRecurrentLeads
    void fetchLiveAll(true)
  })

  onMount(() => {
    void fetchLiveAll(false)
    const timer = setInterval(() => {
      if (isPolling) {
        void fetchLiveAll(true)
      }
    }, 5000)

    return () => clearInterval(timer)
  })
</script>

<div class="mx-auto max-w-[1440px] space-y-5 p-4 sm:p-6">
  <!-- Live Control Ribbon -->
  <div
    class="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line bg-surface px-4 py-3"
  >
    <div class="flex flex-wrap items-center gap-3">
      <span
        class={[
          'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-bold',
          isPolling
            ? 'bg-ok-soft text-ok'
            : 'bg-surface-warm text-muted'
        ]}
      >
        {isPolling ? 'Actualización en vivo (5s)' : 'Actualización en pausa'}
      </span>
      <span class="text-xs text-muted tabular-nums">
        Última lectura: <strong class="text-ink">{lastSyncLabel}</strong>
      </span>
    </div>

    <div class="flex items-center gap-2">
      <button
        type="button"
        onclick={() => (isPolling = !isPolling)}
        class="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-line bg-surface px-3 text-xs font-bold text-ink transition-colors hover:border-ink"
      >
        {#if isPolling}
          <Pause class="h-3.5 w-3.5" />
          <span>Pausar</span>
        {:else}
          <Play class="h-3.5 w-3.5" />
          <span>Reanudar</span>
        {/if}
      </button>

      <button
        type="button"
        onclick={() => void fetchLiveAll(false)}
        disabled={loading}
        class="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-brand-red-cta px-3 text-xs font-bold text-white transition-colors hover:bg-brand-red-pressed disabled:opacity-60"
      >
        <RefreshCw class={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        <span>Refrescar</span>
      </button>
    </div>
  </div>

  {#if errorMsg}
    <div
      role="alert"
      class="rounded-[12px] border border-warn/30 bg-warn-soft p-3.5 text-xs font-semibold text-warn"
    >
      {errorMsg}
    </div>
  {/if}

  <!-- 2-Column Live Operations Split -->
  <div class="grid grid-cols-1 gap-5 lg:grid-cols-12">
    <!-- LEFT (7 cols): Captive Portal Wi-Fi Sessions & Qualified Leads -->
    <section
      class="flex flex-col overflow-hidden rounded-[12px] border border-line bg-surface lg:col-span-7"
    >
      <div
        class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5"
      >
        <div>
          <h2 class="m-0 font-display text-base font-extrabold text-ink">
            Portal Cautivo Wi-Fi · Conexiones y Prospectos
          </h2>
          <p class="mt-0.5 mb-0 text-xs text-muted">
            Ley N° 29733 · Solo ubicación del punto de acceso (ANPD), fecha/hora
            auditable y revocatoria en 1 clic
          </p>
        </div>

        <div class="flex items-center gap-1 rounded-[8px] bg-surface-warm p-1">
          <button
            type="button"
            onclick={() => (wifiTab = 'recent')}
            class={[
              'rounded-[6px] px-2.5 py-1 text-xs font-bold transition-colors',
              wifiTab === 'recent'
                ? 'bg-ink text-white'
                : 'text-muted hover:text-ink'
            ]}
          >
            Recientes ({recentSessions.length})
          </button>
          <button
            type="button"
            onclick={() => (wifiTab = 'leads')}
            class={[
              'rounded-[6px] px-2.5 py-1 text-xs font-bold transition-colors',
              wifiTab === 'leads'
                ? 'bg-brand-red-cta text-white'
                : 'text-muted hover:text-ink'
            ]}
          >
            Prospectos ({leads.length})
          </button>
        </div>
      </div>

      {#if wifiTab === 'leads'}
        <div
          class="flex items-center justify-between border-b border-line-soft bg-canvas px-4 py-2 text-xs"
        >
          <label class="inline-flex cursor-pointer items-center gap-2 font-semibold text-ink">
            <input
              type="checkbox"
              bind:checked={onlyRecurrentLeads}
              class="h-4 w-4 accent-brand-red-cta"
            />
            <span>Mostrar solo usuarios recurrentes (jornadas largas)</span>
          </label>
          <span class="text-[11px] text-muted">
            Ordenados por margen estimado
          </span>
        </div>
      {/if}

      <div class="max-h-[640px] divide-y divide-line-soft overflow-y-auto">
        {#if activeWifiList.length === 0}
          <div class="p-10 text-center text-xs text-muted">
            {loading
              ? 'Sincronizando registros Wi-Fi...'
              : 'No hay conexiones registradas en esta vista aún.'}
          </div>
        {:else}
          {#each activeWifiList as item (item.id)}
            {@const hasConsent =
              wifiTab === 'leads'
                ? true
                : Boolean(
                    item.consentimientoFinesAdicionales &&
                      !item.revocacionSolicitada
                  )}
            {@const placeName =
              item.hotspot?.nombre ||
              item.zona?.hotspot ||
              'Punto de acceso Caja Trujillo'}
            {@const placeDistrict =
              item.hotspot?.distrito || item.zona?.distrito || ''}
            {@const itemTimestamp = item.createdAt || item.ultimaConexion || ''}
            <div
              class="flex flex-col gap-2.5 px-4 py-3.5 transition-colors hover:bg-canvas/60 sm:flex-row sm:items-center sm:justify-between"
            >
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-sm font-bold text-ink">{item.nombre}</span>
                  <span class="rounded bg-surface-warm px-1.5 py-0.5 text-[11px] font-semibold text-ink-2 tabular-nums">
                    DNI {item.dni}
                  </span>
                  {#if item.esRecurrente}
                    <span class="rounded bg-gold-soft px-1.5 py-0.5 text-[10px] font-bold text-gold-deep">
                      Recurrente
                    </span>
                  {/if}
                  {#if item.appCajaTrujilloRegistrado}
                    <span class="rounded bg-ok-soft px-1.5 py-0.5 text-[10px] font-bold text-ok">
                      App Caja
                    </span>
                  {/if}
                </div>

                <p class="mt-1 mb-0 truncate text-xs text-muted">
                  {placeName}{#if placeDistrict} · {titleCaseEs(placeDistrict)}{/if}
                  · <span class="tabular-nums">{formatRelativeTime(itemTimestamp)}</span>
                </p>

                <!-- Compliance Status Row -->
                <div class="mt-1.5 flex flex-wrap items-center gap-2">
                  {#if hasConsent}
                    <span class="inline-flex items-center rounded-md bg-ok-soft px-2 py-0.5 text-[11px] font-bold text-ok">
                      Prioridad comercial: {item.segmentoRiesgoInterno || 'Evaluado'}
                    </span>
                    {#if item.margenEstimadoSoles !== null}
                      <span class="text-xs font-bold text-ink tabular-nums">
                        {formatSoles(item.margenEstimadoSoles)}
                      </span>
                    {/if}
                  {:else}
                    <span class="inline-flex items-center rounded-md border border-line bg-surface-warm px-2 py-0.5 text-[11px] font-semibold text-muted">
                      Sin consentimiento — sin cruce RCC
                    </span>
                  {/if}
                </div>
              </div>

              {#if hasConsent}
                <button
                  type="button"
                  disabled={revokingId === item.id}
                  onclick={() => void handleRevokeConsent(item)}
                  class="inline-flex shrink-0 items-center gap-1.5 self-start rounded-[8px] border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-muted transition-colors hover:border-warn hover:bg-warn-soft hover:text-warn disabled:opacity-50 sm:self-center"
                >
                  <ShieldOff class="h-3.5 w-3.5" />
                  <span>
                    {revokingId === item.id ? 'Revocando...' : 'Revocar'}
                  </span>
                </button>
              {/if}
            </div>
          {/each}
        {/if}
      </div>
    </section>

    <!-- RIGHT (5 cols): B2B Restaurant Partner Applications -->
    <section
      class="flex flex-col overflow-hidden rounded-[12px] border border-line bg-surface lg:col-span-5"
    >
      <div class="border-b border-line px-4 py-3.5">
        <h2 class="m-0 font-display text-base font-extrabold text-ink">
          Restaurantes Aliados B2B
        </h2>
        <p class="mt-0.5 mb-0 text-xs text-muted">
          Postulaciones en vivo desde la página de afiliación
        </p>

        <!-- Mini Stats Bar -->
        {#if partnerStats}
          <div class="mt-3 grid grid-cols-4 gap-2 text-center">
            <div class="rounded-[8px] bg-canvas py-1.5">
              <span class="block text-[10px] font-semibold text-muted">Total</span>
              <span class="font-display text-base font-extrabold text-ink tabular-nums">
                {partnerStats.total}
              </span>
            </div>
            <div class="rounded-[8px] bg-gold-soft/75 py-1.5">
              <span class="block text-[10px] font-semibold text-gold-deep">Pend.</span>
              <span class="font-display text-base font-extrabold text-gold-deep tabular-nums">
                {partnerStats.porEstado?.PENDIENTE ?? 0}
              </span>
            </div>
            <div class="rounded-[8px] bg-ok-soft py-1.5">
              <span class="block text-[10px] font-semibold text-ok">Aprob.</span>
              <span class="font-display text-base font-extrabold text-ok tabular-nums">
                {partnerStats.porEstado?.APROBADO ?? 0}
              </span>
            </div>
            <div class="rounded-[8px] bg-canvas py-1.5">
              <span class="block text-[10px] font-semibold text-muted">Con red</span>
              <span class="font-display text-base font-extrabold text-ink tabular-nums">
                {partnerStats.conInternetPropio}
              </span>
            </div>
          </div>
        {/if}

        <!-- Status Filter Pills -->
        <div class="mt-3 flex flex-wrap gap-1">
          {#each [
            { id: 'ALL' as const, label: 'Todos' },
            { id: 'PENDIENTE' as const, label: 'Pendientes' },
            { id: 'APROBADO' as const, label: 'Aprobados' },
            { id: 'RECHAZADO' as const, label: 'Rechazados' }
          ] as tab}
            <button
              type="button"
              onclick={() => (partnerFilter = tab.id)}
              class={[
                'rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors',
                partnerFilter === tab.id
                  ? 'bg-ink text-white'
                  : 'bg-surface-warm text-muted hover:text-ink'
              ]}
            >
              {tab.label}
            </button>
          {/each}
        </div>
      </div>

      <div class="max-h-[590px] divide-y divide-line-soft overflow-y-auto">
        {#if filteredPartners.length === 0}
          <div class="p-10 text-center text-xs text-muted">
            {loading
              ? 'Cargando solicitudes B2B...'
              : 'No hay restaurantes en este estado todavía.'}
          </div>
        {:else}
          {#each filteredPartners as p (p.id)}
            <div class="space-y-2.5 p-4 hover:bg-canvas/60">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-sm font-bold text-ink">
                      {p.nombreComercial}
                    </span>
                    <span class="rounded bg-surface-warm px-1.5 py-0.5 text-[10px] font-bold text-muted tabular-nums">
                      {p.codigoSolicitud}
                    </span>
                  </div>
                  <p class="mt-0.5 mb-0 text-xs text-muted">
                    {p.rubro} · {p.tipoDocumento} {p.numeroDocumento}
                  </p>
                </div>

                <span
                  class={[
                    'shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold',
                    p.estado === 'APROBADO'
                      ? 'bg-ok-soft text-ok'
                      : p.estado === 'RECHAZADO'
                        ? 'bg-warn-soft text-warn'
                        : 'bg-gold-soft text-gold-deep'
                  ]}
                >
                  {p.estado}
                </span>
              </div>

              <div class="space-y-0.5 text-xs text-ink-2">
                <p class="m-0">
                  <strong>Ubicación:</strong> {p.direccion}, {p.distrito}
                </p>
                <p class="m-0 tabular-nums">
                  <strong>Titular:</strong> {p.nombreTitular} · +51 {p.telefono}
                </p>
                <p class="m-0 text-[11px] text-muted">
                  Aforo {p.aforoEstimado} ·
                  {p.tieneInternetPropio
                    ? 'Ya tiene internet (apoyo 70% mensual)'
                    : 'Sin internet (apoyo 70% instalación + mensual)'}
                </p>
                {#if p.interesConvenioClaro}
                  <div class="mt-1 inline-flex items-center gap-1.5 rounded-md border border-brand-red-cta/25 bg-brand-red-soft/60 px-2 py-0.5 text-[11px] font-bold text-brand-red-deep">
                    <img
                      src="/assets/logo-claro.svg"
                      alt="Claro"
                      class="h-3.5 w-3.5 rounded-full"
                    />
                    <span>Interés en Convenio Claro (+10% desc. total)</span>
                  </div>
                {/if}
              </div>

              <div class="flex items-center justify-between gap-2 pt-1">
                <span class="text-[11px] text-muted tabular-nums">
                  {formatRelativeTime(p.fechaRegistro)}
                </span>

                <div class="flex items-center gap-1.5">
                  {#if p.estado !== 'APROBADO'}
                    <button
                      type="button"
                      disabled={updatingPartnerId === p.id}
                      onclick={() => void handlePartnerStatus(p.id, 'APROBADO')}
                      class="inline-flex items-center gap-1 rounded-[7px] bg-ok px-2.5 py-1 text-[11px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      <Check class="h-3 w-3" strokeWidth={2.6} />
                      <span>Aprobar</span>
                    </button>
                  {/if}
                  {#if p.estado !== 'RECHAZADO'}
                    <button
                      type="button"
                      disabled={updatingPartnerId === p.id}
                      onclick={() => void handlePartnerStatus(p.id, 'RECHAZADO')}
                      class="inline-flex items-center gap-1 rounded-[7px] border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-muted transition-colors hover:border-warn hover:text-warn disabled:opacity-50"
                    >
                      <X class="h-3 w-3" strokeWidth={2.4} />
                      <span>Rechazar</span>
                    </button>
                  {/if}
                </div>
              </div>
            </div>
          {/each}
        {/if}
      </div>
    </section>
  </div>
</div>
