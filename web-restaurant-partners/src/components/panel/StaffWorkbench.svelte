<script lang="ts">
  import { API_BASE_URL } from '@/lib/vetaApi'
  import {
    ArrowLeft,
    BarChart3,
    Eye,
    EyeOff,
    LogOut,
    Map,
    Radio
  } from 'lucide-svelte'
  import { onMount } from 'svelte'
  import AnalyticsSheet from './AnalyticsSheet.svelte'
  import ExplorationSheet from './ExplorationSheet.svelte'
  import LiveOperationsSheet from './LiveOperationsSheet.svelte'

  type SheetId = 'exploracion' | 'analitica' | 'envivo'

  const AUTH_STORAGE_KEY = 'veta_staff_authenticated'
  const DEFAULT_PASSWORD = 'admin'

  let isAuthenticated = $state(false)
  let hydrated = $state(false)
  let passwordInput = $state('')
  let showPassword = $state(false)
  let authError = $state('')

  let activeSheet = $state<SheetId>('exploracion')
  let apiHealthy = $state<boolean | null>(null)

  async function checkApiHealth() {
    try {
      const res = await fetch(`${API_BASE_URL}/api/health`)
      apiHealthy = res.ok
    } catch {
      apiHealthy = false
    }
  }

  onMount(() => {
    try {
      isAuthenticated = sessionStorage.getItem(AUTH_STORAGE_KEY) === '1'
    } catch {
      isAuthenticated = false
    }
    hydrated = true
    void checkApiHealth()
  })

  function handleLogin(event: SubmitEvent) {
    event.preventDefault()
    authError = ''
    if (passwordInput.trim() === DEFAULT_PASSWORD) {
      isAuthenticated = true
      passwordInput = ''
      try {
        sessionStorage.setItem(AUTH_STORAGE_KEY, '1')
      } catch {
        // ignore storage restrictions
      }
      void checkApiHealth()
      return
    }
    authError = 'Contraseña incorrecta. Para pruebas utiliza "admin".'
  }

  function handleLogout() {
    isAuthenticated = false
    passwordInput = ''
    try {
      sessionStorage.removeItem(AUTH_STORAGE_KEY)
    } catch {
      // ignore
    }
  }

  const sheets: Array<{
    id: SheetId
    label: string
    shortLabel: string
    subtitle: string
    icon: typeof Map
  }> = [
    {
      id: 'exploracion',
      label: '1. Exploración Nacional',
      shortLabel: 'Exploración',
      subtitle: 'Cúmulos de restaurantes y mercados',
      icon: Map
    },
    {
      id: 'analitica',
      label: '2. Analítica VETA',
      shortLabel: 'Analítica',
      subtitle: 'Historial propio de la solución',
      icon: BarChart3
    },
    {
      id: 'envivo',
      label: '3. Operación en Vivo',
      shortLabel: 'En vivo',
      subtitle: 'Conexiones Wi-Fi y restaurantes',
      icon: Radio
    }
  ]
</script>

{#if !hydrated}
  <div class="flex min-h-dvh items-center justify-center bg-canvas">
    <div class="h-8 w-36 animate-pulse rounded-lg bg-line"></div>
  </div>
{:else if !isAuthenticated}
  <!-- Password Gate for Caja Trujillo Staff -->
  <div class="flex min-h-dvh flex-col bg-canvas">
    <header class="border-b border-line bg-surface">
      <div
        class="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5 sm:px-8"
      >
        <a
          href="/"
          class="inline-flex items-center gap-2 text-sm font-semibold text-ink no-underline transition-colors hover:text-brand-red-deep"
        >
          <ArrowLeft class="h-4 w-4" strokeWidth={2.2} />
          <span>Volver a la web</span>
        </a>
        <span
          class="inline-flex items-center rounded-[8px] bg-brand-red-cta px-2.5 py-1"
        >
          <img
            src="/assets/logo-caja-trujillo.png"
            alt="Caja Trujillo"
            width="96"
            height="34"
            class="block h-5 w-auto"
          />
        </span>
      </div>
    </header>

    <main class="flex flex-1 items-center justify-center px-5 py-12">
      <div
        class="w-full max-w-md rounded-[16px] border border-line bg-surface p-7 sm:p-8"
      >
        <div>
          <h1 class="m-0 font-display text-2xl font-extrabold text-ink">
            Acceso Colaboradores
          </h1>
          <p class="mt-1 mb-0 text-xs font-semibold text-brand-red-deep">
            Panel interno VETA · Caja Trujillo
          </p>
        </div>

        <p class="mt-5 mb-0 text-sm leading-relaxed text-muted">
          Ingresa la clave interna para consultar la exploración nacional,
          analítica histórica de VETA y registros en tiempo real.
        </p>

        <form class="mt-6 space-y-4" onsubmit={handleLogin} novalidate>
          <div>
            <label
              for="staffPassword"
              class="mb-1.5 block text-sm font-bold text-ink"
            >
              Contraseña de acceso
            </label>
            <div class="relative">
              <input
                id="staffPassword"
                name="staffPassword"
                type={showPassword ? 'text' : 'password'}
                autocomplete="current-password"
                placeholder="Ingresa tu contraseña"
                bind:value={passwordInput}
                aria-invalid={authError ? 'true' : 'false'}
                class="h-11 w-full rounded-[10px] border border-line bg-surface pr-11 pl-3.5 text-sm text-ink outline-none transition-colors placeholder:text-muted focus:border-brand-red-cta aria-[invalid=true]:border-warn"
              />
              <button
                type="button"
                onclick={() => (showPassword = !showPassword)}
                aria-label={showPassword
                  ? 'Ocultar contraseña'
                  : 'Mostrar contraseña'}
                class="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted hover:bg-surface-warm hover:text-ink"
              >
                {#if showPassword}
                  <EyeOff class="h-4 w-4" />
                {:else}
                  <Eye class="h-4 w-4" />
                {/if}
              </button>
            </div>
            {#if authError}
              <p role="alert" class="mt-1.5 mb-0 text-xs font-semibold text-warn">
                {authError}
              </p>
            {/if}
          </div>

          <button
            type="submit"
            class="h-11 w-full rounded-[10px] bg-brand-red-cta text-sm font-bold text-white transition-colors hover:bg-brand-red-pressed"
          >
            Ingresar al panel
          </button>
        </form>

        <div
          class="mt-5 flex items-center justify-between border-t border-line-soft pt-4 text-xs text-muted"
        >
          <span>Entorno de demostración</span>
          <span class="font-semibold text-ink">
            Clave por defecto: <code class="rounded bg-surface-warm px-1.5 py-0.5 font-mono text-ink">admin</code>
          </span>
        </div>
      </div>
    </main>
  </div>
{:else}
  <!-- Excel / Power BI Top-Sheet Workbook Shell -->
  <div class="flex min-h-dvh flex-col bg-canvas">
    <!-- Top Institutional Bar -->
    <header class="border-b border-line bg-surface">
      <div
        class="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6"
      >
        <div class="flex items-center gap-3">
          <span
            class="inline-flex items-center rounded-[8px] bg-brand-red-cta px-2.5 py-1"
          >
            <img
              src="/assets/logo-caja-trujillo.png"
              alt="Caja Trujillo"
              width="92"
              height="32"
              class="block h-5 w-auto"
            />
          </span>
          <div class="border-l border-line pl-3">
            <p class="m-0 text-sm leading-tight font-bold text-ink">
              VETA · Inteligencia Comercial
            </p>
            <p class="m-0 hidden text-[11px] text-muted sm:block">
              Panel de Analítica y Operación · Caja Trujillo
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 sm:gap-3">
          <span
            class={[
              'hidden items-center rounded-md border px-2.5 py-1 text-[11px] font-semibold sm:inline-flex',
              apiHealthy === true
                ? 'border-ok/25 bg-ok-soft text-ok'
                : apiHealthy === false
                  ? 'border-warn/30 bg-warn-soft text-warn'
                  : 'border-line bg-surface-warm text-muted'
            ]}
          >
            {apiHealthy === true
              ? 'API conectada'
              : apiHealthy === false
                ? 'API sin respuesta'
                : 'Verificando API...'}
          </span>

          <a
            href="/"
            class="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink no-underline transition-colors hover:border-ink"
          >
            <ArrowLeft class="h-3.5 w-3.5" />
            <span class="hidden sm:inline">Sitio público</span>
          </a>

          <button
            type="button"
            onclick={handleLogout}
            class="inline-flex items-center gap-1.5 rounded-[8px] border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-ink hover:text-ink"
          >
            <LogOut class="h-3.5 w-3.5" />
            <span>Salir</span>
          </button>
        </div>
      </div>

      <!-- Top Workbook Sheet Tabs (Excel / Power BI style anchored on top) -->
      <div
        class="flex items-end gap-1 overflow-x-auto bg-[#ECE7E0] px-3 pt-2 sm:px-6"
        role="tablist"
        aria-label="Hojas del panel VETA"
      >
        {#each sheets as sheet (sheet.id)}
          {@const Icon = sheet.icon}
          {@const isActive = activeSheet === sheet.id}
          <button
            type="button"
            role="tab"
            aria-selected={isActive}
            onclick={() => (activeSheet = sheet.id)}
            class={[
              'group relative flex shrink-0 items-center gap-2 rounded-t-[10px] border-x border-t px-4 py-2.5 text-left transition-colors',
              isActive
                ? '-mb-px border-line border-t-[3px] border-t-brand-red-cta bg-canvas text-ink'
                : 'border-transparent bg-transparent text-muted hover:bg-surface/60 hover:text-ink'
            ]}
          >
            <Icon
              class={[
                'h-4 w-4 flex-none',
                isActive ? 'text-brand-red-deep' : 'text-muted group-hover:text-ink'
              ]}
              strokeWidth={2.2}
            />
            <div>
              <span class="block text-xs font-bold sm:text-[13px]">
                <span class="sm:hidden">{sheet.shortLabel}</span>
                <span class="hidden sm:inline">{sheet.label}</span>
              </span>
              <span class="hidden text-[11px] font-normal text-muted lg:block">
                {sheet.subtitle}
              </span>
            </div>
          </button>
        {/each}
      </div>
    </header>

    <!-- Active Sheet Workspace -->
    <main class="flex-1">
      {#if activeSheet === 'exploracion'}
        <ExplorationSheet />
      {:else if activeSheet === 'analitica'}
        <AnalyticsSheet />
      {:else}
        <LiveOperationsSheet />
      {/if}
    </main>
  </div>
{/if}
