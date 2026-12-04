<script lang="ts">
  import { ArrowRight, Percent, Router, Wifi } from 'lucide-svelte'

  let hasInternet = $state<boolean>(true)
  let monthlyBill = $state<number>(120)
  let installCost = $state<number>(150)

  const monthlySupport = $derived(Math.round(monthlyBill * 0.7))
  const ownerMonthlyPays = $derived(monthlyBill - monthlySupport)
  const installSupport = $derived(hasInternet ? 0 : Math.round(installCost * 0.7))
  const ownerInstallPays = $derived(hasInternet ? 0 : installCost - installSupport)
  const annualSavings = $derived(monthlySupport * 12 + installSupport)
</script>

<div class="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
  <!-- Left: Controls -->
  <div class="lg:col-span-6">
    <h2
      class="m-0 font-display text-3xl leading-[1.08] font-extrabold text-ink sm:text-5xl"
    >
      Caja Trujillo cubre el 70% de tu recibo mensual
    </h2>

    <p class="mt-4 mb-0 max-w-[50ch] text-base leading-relaxed text-muted sm:text-lg">
      Ajusta el monto de tu plan actual o del servicio que vas a contratar y
      calcula cuánto menos paga tu restaurante al año.
    </p>

    <!-- Situation switch -->
    <div
      class="mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
      role="tablist"
      aria-label="Situación de internet en tu restaurante"
    >
      <button
        type="button"
        role="tab"
        aria-selected={hasInternet}
        onclick={() => (hasInternet = true)}
        class={[
          'flex items-center justify-center gap-2.5 rounded-[12px] border-[1.5px] px-4 py-3.5 text-sm font-bold transition-colors',
          hasInternet
            ? 'border-ink bg-ink text-white'
            : 'border-line bg-surface text-ink hover:border-ink/50'
        ]}
      >
        <Wifi class="h-4 w-4" strokeWidth={2.3} />
        <span>Ya tengo internet</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={!hasInternet}
        onclick={() => (hasInternet = false)}
        class={[
          'flex items-center justify-center gap-2.5 rounded-[12px] border-[1.5px] px-4 py-3.5 text-sm font-bold transition-colors',
          !hasInternet
            ? 'border-ink bg-ink text-white'
            : 'border-line bg-surface text-ink hover:border-ink/50'
        ]}
      >
        <Router class="h-4 w-4" strokeWidth={2.3} />
        <span>Aún no tengo internet</span>
      </button>
    </div>

    <!-- Monthly bill slider -->
    <div class="mt-7 space-y-6">
      <div>
        <div class="flex items-baseline justify-between gap-4">
          <label for="monthlyBill" class="text-sm font-bold text-ink">
            {hasInternet
              ? '¿Cuánto pagas al mes por tu internet?'
              : 'Plan mensual que planeas contratar'}
          </label>
          <span
            class="shrink-0 whitespace-nowrap font-display text-2xl font-extrabold text-ink tabular-nums"
          >
            S/ {monthlyBill}
            <span class="text-sm font-semibold text-muted">/mes</span>
          </span>
        </div>

        <input
          id="monthlyBill"
          type="range"
          min="60"
          max="300"
          step="10"
          bind:value={monthlyBill}
          class="ct-range mt-3 w-full"
        />

        <div class="mt-1.5 flex justify-between text-xs font-medium text-muted tabular-nums">
          <span>S/ 60</span>
          <span>S/ 180</span>
          <span>S/ 300</span>
        </div>
      </div>

      {#if !hasInternet}
        <div class="border-t border-line pt-5">
          <div class="flex items-baseline justify-between gap-4">
            <label for="installCost" class="text-sm font-bold text-ink">
              Costo estimado de instalación inicial del operador
            </label>
            <span
              class="shrink-0 whitespace-nowrap font-display text-xl font-extrabold text-ink tabular-nums"
            >
              S/ {installCost}
            </span>
          </div>

          <input
            id="installCost"
            type="range"
            min="80"
            max="260"
            step="10"
            bind:value={installCost}
            class="ct-range mt-3 w-full"
          />

          <div class="mt-1.5 flex justify-between text-xs font-medium text-muted tabular-nums">
            <span>S/ 80</span>
            <span>S/ 170</span>
            <span>S/ 260</span>
          </div>
        </div>
      {/if}
    </div>
  </div>

  <!-- Right: Live breakdown card (ZERO AI-slop icon square!) -->
  <div class="lg:col-span-6">
    <div
      class="overflow-hidden rounded-[16px] bg-surface shadow-[0_24px_54px_rgba(28,22,21,0.12)]"
    >
      <div class="bg-ink px-6 py-7 text-white sm:px-8 sm:py-8">
        <div class="flex items-center justify-between gap-3">
          <span class="text-sm font-semibold text-white/85">
            Con el programa de alianza solo pagas
          </span>
          <span
            class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-brand-gold px-3 py-1 text-xs font-extrabold text-ink"
          >
            <Percent class="h-3.5 w-3.5" strokeWidth={2.6} />
            70% cubierto
          </span>
        </div>

        <div class="mt-3 flex items-baseline gap-2">
          <span
            class="font-display text-5xl leading-none font-extrabold text-white tabular-nums sm:text-6xl"
          >
            S/ {ownerMonthlyPays}
          </span>
          <span class="text-base font-medium text-white/75">/ mes</span>
        </div>

        <!-- Visual 70 / 30 split bar -->
        <div class="mt-6">
          <div class="flex h-3.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              class="h-full bg-brand-red-cta transition-all duration-300"
              style="width: 70%"
            ></div>
            <div class="h-full bg-brand-gold" style="width: 30%"></div>
          </div>
          <div class="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs font-semibold">
            <span class="text-white">
              Caja Trujillo cubre S/ {monthlySupport}/mes (70%)
            </span>
            <span class="text-brand-gold">Tu local S/ {ownerMonthlyPays} (30%)</span>
          </div>
        </div>
      </div>

      <div class="space-y-5 p-6 sm:p-8">
        {#if !hasInternet}
          <div class="border-b border-line-soft pb-5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="m-0 text-xs font-bold tracking-wide text-muted uppercase">
                Instalación inicial (pago único)
              </p>
              <span
                class="rounded-full bg-ok-soft px-2.5 py-0.5 text-[11px] font-bold text-ok"
              >
                70% cubierto
              </span>
            </div>

            <div class="mt-3 grid grid-cols-2 gap-3">
              <div class="rounded-[10px] bg-canvas px-3.5 py-3">
                <span class="block text-xs font-medium text-muted">
                  Tú solo pagas
                </span>
                <span
                  class="mt-0.5 block font-display text-xl font-extrabold text-ink tabular-nums"
                >
                  S/ {ownerInstallPays}
                </span>
              </div>
              <div class="rounded-[10px] bg-ok-soft/75 px-3.5 py-3">
                <span class="block text-xs font-medium text-ok">
                  Caja Trujillo cubre
                </span>
                <span
                  class="mt-0.5 block font-display text-xl font-extrabold text-ok tabular-nums"
                >
                  S/ {installSupport}
                </span>
              </div>
            </div>

            <a
              href="https://www.claro.com.pe/empresas/"
              target="_blank"
              rel="noopener noreferrer"
              class="group mt-3.5 flex items-center gap-3 rounded-[10px] border border-brand-red-cta/25 bg-brand-red-soft/55 px-3.5 py-2.5 text-ink-2 no-underline transition-colors hover:border-brand-red-cta hover:bg-brand-red-soft"
            >
              <img
                src="/assets/logo-claro.svg"
                alt="Claro"
                width="28"
                height="28"
                class="h-7 w-7 flex-none rounded-full"
              />
              <span class="block flex-1 text-xs leading-snug">
                <strong class="font-bold text-brand-red-deep">Convenio Claro:</strong>
                si contratas tu alta nueva con Claro mediante el programa,
                obtienes <strong class="font-bold text-ink">10% de descuento adicional en total</strong>.
                <span class="ml-1 font-bold text-brand-red-deep underline">Ver Claro</span>
              </span>
            </a>
          </div>
        {/if}

        <div
          class="flex flex-col gap-2 border-b border-line-soft pb-5 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <p class="m-0 text-xs font-bold tracking-wide text-muted uppercase">
              Ahorro estimado el primer año
            </p>
            <p
              class="mt-1 mb-0 font-display text-3xl leading-none font-extrabold text-ok tabular-nums"
            >
              S/ {annualSavings.toLocaleString('es-PE')}
            </p>
          </div>
          <span class="text-xs text-muted sm:text-right">
            Abono directo en tu cuenta Caja Trujillo
          </span>
        </div>

        <a
          href="/afiliacion"
          class="group inline-flex w-full items-center justify-center gap-2.5 rounded-[12px] bg-brand-red-cta px-6 py-4 text-base font-bold text-white no-underline transition-colors hover:bg-brand-red-pressed"
        >
          <span>Solicitar este beneficio para mi local</span>
          <ArrowRight
            class="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
            strokeWidth={2.4}
          />
        </a>
      </div>
    </div>
  </div>
</div>
