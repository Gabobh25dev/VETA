<script lang="ts">
  import { ArrowRight } from 'lucide-svelte'
  import { onMount } from 'svelte'

  let scrolled = $state(false)

  onMount(() => {
    const onScroll = () => {
      scrolled = window.scrollY > 40
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  })
</script>

<header
  class={[
    'fixed inset-x-0 top-0 z-40 transition-all duration-200',
    scrolled
      ? 'border-b border-line bg-surface/95 backdrop-blur-md shadow-[0_4px_20px_rgba(28,22,21,0.06)]'
      : 'bg-transparent'
  ]}
>
  <nav
    class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8"
    aria-label="Navegación principal"
  >
    <a href="/" class="inline-flex items-center gap-3 no-underline">
      {#if scrolled}
        <span
          class="inline-flex items-center rounded-[10px] bg-brand-red-cta px-3 py-1.5"
        >
          <img
            src="/assets/logo-caja-trujillo.png"
            alt="Caja Trujillo"
            width="112"
            height="39"
            class="block h-6 w-auto"
          />
        </span>
        <span class="hidden text-xs font-bold tracking-wide text-ink sm:inline">
          Restaurantes Aliados
        </span>
      {:else}
        <img
          src="/assets/logo-caja-trujillo.png"
          alt="Caja Trujillo"
          width="136"
          height="47"
          class="block h-9 w-auto sm:h-10"
        />
        <span
          class="hidden border-l border-white/35 pl-3 text-xs font-bold tracking-wide text-white sm:inline"
        >
          Restaurantes Aliados
        </span>
      {/if}
    </a>

    <div class="flex items-center gap-6">
      <div
        class={[
          'hidden items-center gap-7 text-sm font-semibold md:flex',
          scrolled ? 'text-ink' : 'text-white'
        ]}
      >
        <a
          href="#apoyo"
          class="no-underline transition-opacity hover:opacity-75"
        >
          Apoyo 70%
        </a>
        <a
          href="#como-funciona"
          class="no-underline transition-opacity hover:opacity-75"
        >
          Cómo funciona
        </a>
        <a
          href="#pasos"
          class="no-underline transition-opacity hover:opacity-75"
        >
          Pasos
        </a>
        <a
          href="#beneficios"
          class="no-underline transition-opacity hover:opacity-75"
        >
          Beneficios
        </a>
        <a
          href="#preguntas"
          class="no-underline transition-opacity hover:opacity-75"
        >
          Preguntas
        </a>
      </div>

      <div class="flex items-center gap-3">
        <a
          href="/afiliacion"
          class={[
            'inline-flex items-center gap-2 rounded-[10px] px-4 py-2.5 text-sm font-bold no-underline transition-colors',
            scrolled
              ? 'bg-brand-red-cta text-white hover:bg-brand-red-pressed'
              : 'bg-white text-brand-red-deep hover:bg-canvas'
          ]}
        >
          <span>Afiliar mi local</span>
          <ArrowRight class="h-4 w-4" strokeWidth={2.4} />
        </a>

        <a
          href="/acceso"
          class={[
            'inline-flex items-center rounded-[10px] px-3 py-2.5 text-xs font-semibold no-underline transition-colors',
            scrolled
              ? 'text-muted hover:bg-surface-warm hover:text-ink'
              : 'text-white/85 hover:bg-white/10 hover:text-white'
          ]}
        >
          Acceso
        </a>
      </div>
    </div>
  </nav>
</header>
