<script lang="ts">
  import {
    PRIVACY_POLICY_URL,
    TERMS_SECTIONS,
    TERMS_SUBTITLE
  } from '@/constants/terms'

  interface Props {
    open: boolean
    hasRead: boolean
    maxPct: number
    marketing: boolean
    onClose: () => void
    onAccept: () => void
    onProgressChange: (pct: number, reachedEnd: boolean) => void
  }

  let {
    open,
    hasRead,
    maxPct,
    marketing = $bindable(false),
    onClose,
    onAccept,
    onProgressChange
  }: Props = $props()

  let bodyEl: HTMLDivElement | undefined = $state()

  function checkRead() {
    if (!bodyEl) return
    const maxScroll = bodyEl.scrollHeight - bodyEl.clientHeight
    const pct =
      maxScroll > 0
        ? Math.min(100, Math.round((bodyEl.scrollTop / maxScroll) * 100))
        : 100
    const atEnd = maxScroll <= 0 || bodyEl.scrollTop >= maxScroll - 8
    onProgressChange(atEnd ? 100 : pct, atEnd)
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      onClose()
    }
  }

  $effect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const timer = window.setTimeout(() => {
      bodyEl?.focus({ preventScroll: true })
      checkRead()
    }, 60)

    window.addEventListener('keydown', handleKeydown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.clearTimeout(timer)
      window.removeEventListener('keydown', handleKeydown)
    }
  })

  export function resetScroll() {
    if (bodyEl) {
      bodyEl.scrollTop = 0
    }
  }
</script>

<!-- Backdrop -->
<div
  class={[
    'fixed inset-0 z-40 bg-black transition-opacity duration-300 ease-out',
    open ? 'pointer-events-auto opacity-45' : 'pointer-events-none opacity-0'
  ]}
  aria-hidden="true"
  onclick={onClose}
></div>

<!-- Responsive Modal Wrapper: Bottom Sheet on mobile, Centered Dialog on desktop -->
<div
  class={[
    'fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6',
    open ? 'pointer-events-auto' : 'pointer-events-none'
  ]}
>
  <section
    class={[
      'flex h-[88dvh] max-h-[760px] w-full flex-col rounded-t-[28px] bg-white shadow-2xl transition-all duration-[360ms] ease-[cubic-bezier(.32,.72,0,1)] sm:h-auto sm:max-h-[85vh] sm:max-w-[540px] sm:rounded-[28px]',
      open
        ? 'translate-y-0 opacity-100 sm:scale-100'
        : 'translate-y-full opacity-0 sm:translate-y-4 sm:scale-95'
    ]}
    role="dialog"
    aria-modal="true"
    aria-labelledby="sheetTitle"
    aria-hidden={!open}
  >
    <div class="flex-none px-6 pt-2.5 pb-3 sm:pt-5">
      <span
        class="mx-auto mb-3.5 block h-[5px] w-10 rounded-[3px] bg-[#D4D4D9] sm:hidden"
        aria-hidden="true"
      ></span>

      <div class="flex items-center justify-between gap-3">
        <h2 id="sheetTitle" class="m-0 text-xl font-bold text-ink">
          Términos y Condiciones
        </h2>
        <button
          type="button"
          class="flex h-11 w-11 flex-none items-center justify-center rounded-full border-0 bg-[#F4F4F5] transition-colors hover:bg-[#E7E7EA]"
          aria-label="Cerrar"
          onclick={onClose}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#1D1D1F"
            stroke-width="2.4"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <div
        class="mt-2.5 h-1 overflow-hidden rounded-sm bg-line-soft"
        role="progressbar"
        aria-label="Avance de lectura"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={maxPct}
      >
        <div
          class="h-full bg-brand-red transition-[width] duration-120 ease-linear"
          style={`width: ${maxPct}%`}
        ></div>
      </div>
    </div>

    <div
      bind:this={bodyEl}
      class="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line-soft px-6 pb-6 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-red-soft"
      tabindex={0}
      onscroll={checkRead}
    >
      <p class="mt-4 mb-2 text-[15px] font-semibold text-ink">
        {TERMS_SUBTITLE}
      </p>

      {#each TERMS_SECTIONS as section (section.title)}
        <h3 class="mt-6 mb-2 text-base font-bold text-ink">{section.title}</h3>
        {#if section.paragraphs}
          {#each section.paragraphs as paragraph}
            <p class="m-0 mb-2 text-[15px] text-[#3A3A3F]">{paragraph}</p>
          {/each}
        {/if}
        {#if section.bullets}
          <ul class="m-0 mb-2 list-disc pl-5">
            {#each section.bullets as bullet}
              <li class="m-0 mb-1.5 text-[15px] text-[#3A3A3F]">{bullet}</li>
            {/each}
          </ul>
        {/if}
        {#if section.afterBullets}
          <p class="m-0 mb-2 text-[15px] text-[#3A3A3F]">
            {section.afterBullets}
          </p>
        {/if}
      {/each}

      <p class="mt-4 mb-2 text-[14px] text-[#3A3A3F]">
        Consulta el detalle completo en nuestra
        <a
          href={PRIVACY_POLICY_URL}
          target="_blank"
          rel="noopener noreferrer"
          class="font-semibold text-brand-red-text underline underline-offset-3"
        >
          Política de Privacidad de Caja Trujillo
        </a>.
      </p>
    </div>

    <div
      class="flex-none border-t border-line-soft px-6 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))] sm:pb-6"
    >
      <p class="m-0 mb-3 text-[13px] text-muted">
        Al aceptar, autorizas a Caja Trujillo a validar tu identidad en RENIEC y
        a consultar la Central de Riesgos de la SBS y las centrales privadas
        para tu pre-evaluación.
      </p>

      <label class="mb-3.5 flex cursor-pointer items-center gap-3">
        <input
          id="marketing"
          type="checkbox"
          class="ct-checkbox"
          bind:checked={marketing}
        />
        <span class="text-sm text-ink-2">
          Quiero recibir ofertas y promociones de Caja Trujillo (opcional)
        </span>
      </label>

      <button
        type="button"
        disabled={!hasRead}
        onclick={onAccept}
        class="h-[54px] w-full rounded-[14px] border-0 bg-brand-red text-[17px] font-bold text-white transition-all duration-150 ease-out active:scale-[0.97] active:bg-brand-red-pressed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-red-soft disabled:cursor-not-allowed disabled:bg-line-soft disabled:font-semibold disabled:text-[#6B6B72] disabled:active:scale-100"
      >
        {hasRead ? 'Aceptar' : 'Lee hasta el final para aceptar'}
      </button>
    </div>
  </section>
</div>
