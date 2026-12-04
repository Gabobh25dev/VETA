<script lang="ts">
  import {
    CreditCard,
    Globe,
    Lock,
    Router,
    ShieldCheck,
    Smartphone,
    Wifi
  } from 'lucide-svelte'

  let activeLane = $state<'ambas' | 'privada' | 'clientes'>('ambas')
</script>

<div>
  <!-- Interactive lane focus pills (clean, zero status dots!) -->
  <div
    class="flex flex-wrap items-center gap-2"
    role="tablist"
    aria-label="Explorar carriles de red"
  >
    <button
      type="button"
      role="tab"
      aria-selected={activeLane === 'ambas'}
      onclick={() => (activeLane = 'ambas')}
      class={[
        'rounded-full px-4 py-2 text-sm font-bold transition-colors',
        activeLane === 'ambas'
          ? 'bg-ink text-white'
          : 'border border-line bg-surface text-ink hover:border-ink'
      ]}
    >
      Ver arquitectura completa
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={activeLane === 'privada'}
      onclick={() => (activeLane = 'privada')}
      class={[
        'rounded-full px-4 py-2 text-sm font-bold transition-colors',
        activeLane === 'privada'
          ? 'bg-ink text-white'
          : 'border border-line bg-surface text-ink hover:border-ink'
      ]}
    >
      Tu red privada (POS)
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={activeLane === 'clientes'}
      onclick={() => (activeLane = 'clientes')}
      class={[
        'rounded-full px-4 py-2 text-sm font-bold transition-colors',
        activeLane === 'clientes'
          ? 'bg-brand-red-cta text-white'
          : 'border border-line bg-surface text-ink hover:border-brand-red-cta'
      ]}
    >
      Red de clientes
    </button>
  </div>

  <!-- Spacious 3-Column Visual Topology -->
  <div class="mt-8 grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
    <!-- Node 1: Your existing ISP -->
    <div class="rounded-[16px] border border-line bg-surface p-6 lg:col-span-3">
      <span
        class="inline-flex h-12 w-12 items-center justify-center rounded-[12px] bg-surface-warm text-ink"
        aria-hidden="true"
      >
        <Globe class="h-6 w-6" strokeWidth={2} />
      </span>
      <h3 class="mt-4 mb-0 font-display text-xl font-extrabold text-ink">
        Tu operador actual
      </h3>
      <p class="mt-2 mb-0 text-sm leading-relaxed text-muted">
        Sigues con Claro, Movistar, Win o Entel. Caja Trujillo no opera ni
        reemplaza tu internet: cubre el 70% de tu recibo.
      </p>
    </div>

    <!-- Animated connector 1 (desktop horizontal + mobile vertical) -->
    <div class="flex items-center justify-center py-1 lg:col-span-1 lg:py-0" aria-hidden="true">
      <svg width="24" height="36" viewBox="0 0 24 36" fill="none" class="lg:hidden">
        <path
          d="M12 2V32"
          stroke="#1C1615"
          stroke-width="2"
          stroke-dasharray="5 5"
          class="flow-dash"
        />
        <path
          d="M6 26L12 32L18 26"
          stroke="#1C1615"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <svg width="48" height="24" viewBox="0 0 48 24" fill="none" class="hidden lg:block">
        <path
          d="M2 12H44"
          stroke="#1C1615"
          stroke-width="2"
          stroke-dasharray="5 5"
          class="flow-dash"
        />
        <path
          d="M38 6L44 12L38 18"
          stroke="#1C1615"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </div>

    <!-- Node 2: Dedicated Caja Trujillo Modem -->
    <div class="rounded-[16px] bg-ink p-6 text-white lg:col-span-3">
      <span
        class="inline-flex h-12 w-12 items-center justify-center rounded-[12px] bg-brand-gold text-ink"
        aria-hidden="true"
      >
        <Router class="h-6 w-6" strokeWidth={2.2} />
      </span>
      <h3 class="mt-4 mb-0 font-display text-xl font-extrabold text-white">
        Nuevo módem aliado
      </h3>
      <p class="mt-2 mb-0 text-sm leading-relaxed text-white/80">
        Se conecta a tu línea actual y separa físicamente el tráfico en dos
        redes independientes.
      </p>
    </div>

    <!-- Animated split connector 2 (desktop horizontal + mobile vertical) -->
    <div class="flex items-center justify-center py-1 lg:col-span-1 lg:py-0" aria-hidden="true">
      <svg width="120" height="36" viewBox="0 0 120 36" fill="none" class="lg:hidden">
        <path
          d="M60 2 C60 18, 28 18, 28 34"
          stroke={activeLane === 'clientes' ? '#DFD8D1' : '#1C1615'}
          stroke-width="2.2"
          stroke-dasharray="5 5"
          class="flow-dash"
        />
        <path
          d="M60 2 C60 18, 92 18, 92 34"
          stroke={activeLane === 'privada' ? '#DFD8D1' : '#D91416'}
          stroke-width="2.2"
          stroke-dasharray="5 5"
          class="flow-dash"
        />
      </svg>
      <svg width="48" height="120" viewBox="0 0 48 120" fill="none" class="hidden lg:block">
        <path
          d="M2 60 C22 60, 22 24, 44 24"
          stroke={activeLane === 'clientes' ? '#DFD8D1' : '#1C1615'}
          stroke-width="2.2"
          stroke-dasharray="5 5"
          class="flow-dash"
        />
        <path
          d="M2 60 C22 60, 22 96, 44 96"
          stroke={activeLane === 'privada' ? '#DFD8D1' : '#D91416'}
          stroke-width="2.2"
          stroke-dasharray="5 5"
          class="flow-dash"
        />
      </svg>
    </div>

    <!-- Node 3: Two isolated outputs -->
    <div class="space-y-4 lg:col-span-4">
      <div
        class={[
          'rounded-[16px] border-[1.5px] p-5 transition-all duration-200',
          activeLane === 'clientes'
            ? 'border-line bg-surface-warm/60 opacity-55'
            : 'border-ink bg-surface'
        ]}
      >
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span
              class="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-warm text-ink"
              aria-hidden="true"
            >
              <CreditCard class="h-4 w-4" strokeWidth={2.2} />
            </span>
            <h4 class="m-0 font-display text-lg font-extrabold text-ink">
              Tu Red Privada (POS)
            </h4>
          </div>
          <Lock class="h-4 w-4 text-ok" strokeWidth={2.3} aria-hidden="true" />
        </div>
        <p class="mt-2.5 mb-0 text-sm leading-relaxed text-muted">
          Tu clave nunca se comparte. Equipos POS, facturación y delivery
          operan aislados y seguros.
        </p>
      </div>

      <div
        class={[
          'rounded-[16px] border-[1.5px] p-5 transition-all duration-200',
          activeLane === 'privada'
            ? 'border-line bg-surface-warm/60 opacity-55'
            : 'border-brand-red-cta bg-brand-red-soft'
        ]}
      >
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span
              class="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-red-cta text-white"
              aria-hidden="true"
            >
              <Wifi class="h-4 w-4" strokeWidth={2.2} />
            </span>
            <h4 class="m-0 font-display text-lg font-extrabold text-ink">
              Caja Trujillo Gratis
            </h4>
          </div>
          <Smartphone
            class="h-4 w-4 text-brand-red-deep"
            strokeWidth={2.2}
            aria-hidden="true"
          />
        </div>
        <p class="mt-2.5 mb-0 text-sm leading-relaxed text-ink-2">
          Señal abierta para tus comensales con portal cautivo y consentimiento
          transparente bajo Ley N° 29733.
        </p>
      </div>
    </div>
  </div>

  <!-- Honest compliance footer note -->
  <div class="mt-6 flex items-center gap-2.5 text-sm font-medium text-muted">
    <ShieldCheck class="h-4 w-4 flex-none text-ok" strokeWidth={2.2} />
    <span>
      Las dos redes nunca se cruzan: ningún cliente conectado al Wi-Fi gratuito
      puede ver tus dispositivos ni saturar tus cobros.
    </span>
  </div>
</div>
