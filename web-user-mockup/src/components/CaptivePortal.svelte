<script lang="ts">
  import TermsModal from '@/components/TermsModal.svelte'

  import { ARCO_EMAIL, PRIVACY_POLICY_URL } from '@/constants/terms'

  interface PortalPayload {
    dni: string
    fechaNacimiento: string
    terminos: boolean
    publicidad: boolean
    fecha: string
  }

  let dni = $state('')
  let birthDate = $state('')
  let verifiedFirstName = $state('')
  let termsAccepted = $state(false)
  let marketingOptIn = $state(false)

  let isSheetOpen = $state(false)
  let hasReadTerms = $state(false)
  let maxPct = $state(0)
  let attempted = $state(false)
  let isConnected = $state(false)

  let dniInputEl: HTMLInputElement | undefined = $state()
  let birthInputEl: HTMLInputElement | undefined = $state()
  let modalRef: TermsModal | undefined = $state()
  let lastFocusedEl: HTMLElement | null = null

  const maxAdultDate = (() => {
    const d = new Date()
    d.setFullYear(d.getFullYear() - 18)
    return d.toISOString().slice(0, 10)
  })()

  function parseBirthDateToIso(value: string): string | null {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim())
    if (!m) return null
    const day = Number(m[1])
    const month = Number(m[2])
    const year = Number(m[3])
    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1910) return null
    const probe = new Date(year, month - 1, day)
    if (
      probe.getFullYear() !== year ||
      probe.getMonth() !== month - 1 ||
      probe.getDate() !== day
    ) {
      return null
    }
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    return iso <= maxAdultDate ? iso : null
  }

  function handleBirthDateInput(event: Event) {
    const target = event.currentTarget as HTMLInputElement
    const digits = target.value.replace(/\D/g, '').slice(0, 8)
    let formatted = digits
    if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
    } else if (digits.length > 2) {
      formatted = `${digits.slice(0, 2)}/${digits.slice(2)}`
    }
    birthDate = formatted
    if (target.value !== formatted) {
      target.value = formatted
    }
  }

  const dniOk = $derived(/^\d{8}$/.test(dni))
  const birthDateIso = $derived(parseBirthDateToIso(birthDate))
  const birthDateOk = $derived(birthDateIso !== null)

  const showDniError = $derived(attempted && !dniOk)
  const showBirthDateError = $derived(attempted && !birthDateOk)
  const showTermsError = $derived(
    attempted && dniOk && birthDateOk && !termsAccepted && !isSheetOpen
  )

  const firstName = $derived(verifiedFirstName || 'bienvenido')
  const heroTitle = $derived(isConnected ? 'Ya tienes Wi-Fi' : 'Bienvenido')

  function handleDniInput(event: Event) {
    const target = event.currentTarget as HTMLInputElement
    const clean = target.value.replace(/\D/g, '').slice(0, 8)
    dni = clean
    if (target.value !== clean) {
      target.value = clean
    }
  }

  function openSheet() {
    lastFocusedEl =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    isSheetOpen = true
  }

  function closeSheet() {
    isSheetOpen = false
    lastFocusedEl?.focus({ preventScroll: true })
  }

  function handleProgressChange(pct: number, reachedEnd: boolean) {
    maxPct = Math.max(maxPct, pct)
    if (reachedEnd && !hasReadTerms) {
      hasReadTerms = true
    }
  }

  function handleTermsCheckboxClick(event: MouseEvent) {
    if (termsAccepted) {
      termsAccepted = false
      return
    }

    if (hasReadTerms) {
      termsAccepted = true
      return
    }

    event.preventDefault()
    openSheet()
  }

  function handleAcceptTerms() {
    if (!hasReadTerms) return
    termsAccepted = true
    closeSheet()
  }

  let isSubmitting = $state(false)
  let serverError = $state('')

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    attempted = true

    if (!dniOk || !birthDateOk) {
      if (!dniOk) {
        dniInputEl?.focus()
      } else {
        birthInputEl?.focus()
      }
      return
    }

    if (!termsAccepted) {
      openSheet()
      return
    }

    const payload: PortalPayload = {
      dni,
      fechaNacimiento: birthDateIso!,
      terminos: true,
      publicidad: marketingOptIn,
      fecha: new Date().toISOString()
    }

    isSubmitting = true
    serverError = ''
    try {
      const res = await fetch('/api/authorize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const result = await res.json().catch(() => ({}))
      if (!res.ok || !result.ok) {
        serverError =
          result.error || 'No pudimos validar tus datos. Inténtalo otra vez.'
        return
      }
      if (result.primerNombre) {
        verifiedFirstName = result.primerNombre
      }
    } catch (err) {
      // Sin portal-server (pnpm dev): se mantiene el modo demo.
      console.warn('No se pudo contactar /api/authorize (modo standalone):', err)
    } finally {
      isSubmitting = false
    }

    isConnected = true
  }

  const PLAY_STORE_WEB_URL =
    'https://play.google.com/store/apps/details?id=com.appcajatrujillo'

  function handleNavigate() {
    window.location.href = 'https://www.google.com'
  }

  async function handleResetDemo() {
    try {
      await fetch('/api/revoke', { method: 'POST' })
    } catch {
      // Modo standalone sin portal cautivo
    }
    dni = ''
    birthDate = ''
    verifiedFirstName = ''
    termsAccepted = false
    marketingOptIn = false
    hasReadTerms = false
    maxPct = 0
    attempted = false
    isConnected = false
    modalRef?.resetScroll()
  }
</script>

<div class="flex min-h-dvh flex-col bg-brand-red sm:bg-surface">
  <!-- Branded Red Hero -->
  <header
    class="relative flex flex-none flex-col items-center overflow-hidden bg-brand-red px-6 pt-[calc(44px+env(safe-area-inset-top))] pb-14 text-center sm:pt-12 sm:pb-24"
  >
    <svg
      class="pointer-events-none absolute -top-4 left-1/2 -ml-[220px]"
      width="440"
      height="360"
      viewBox="0 0 393 360"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="196"
        cy="150"
        r="90"
        stroke="#fff"
        stroke-opacity=".14"
        stroke-width="2"
      />
      <circle
        cx="196"
        cy="150"
        r="150"
        stroke="#fff"
        stroke-opacity=".11"
        stroke-width="2"
      />
      <circle
        cx="196"
        cy="150"
        r="210"
        stroke="#fff"
        stroke-opacity=".08"
        stroke-width="2"
      />
      <circle
        cx="196"
        cy="150"
        r="270"
        stroke="#fff"
        stroke-opacity=".05"
        stroke-width="2"
      />
    </svg>

    <img
      class="relative block"
      src="/assets/logo-caja-trujillo.png"
      alt="Caja Trujillo"
      width="190"
      height="75"
    />
    <h1 class="relative mt-5 mb-0 text-[32px] font-bold text-white sm:text-4xl">
      {heroTitle}
    </h1>
  </header>

  <!-- Main Content Card (Mobile: full-bleed sheet; Desktop: centered card) -->
  <div
    class="relative z-10 -mt-6 flex flex-1 flex-col sm:mx-auto sm:-mt-14 sm:w-full sm:max-w-[460px] sm:flex-none sm:px-4 sm:pb-12"
  >
    {#if !isConnected}
      <main
        class="flex flex-1 flex-col rounded-t-[32px] bg-white px-7 pt-7 pb-[calc(24px+env(safe-area-inset-bottom))] sm:rounded-[28px] sm:px-8 sm:pt-8 sm:pb-7 sm:shadow-[0_14px_36px_rgba(29,29,31,0.08)]"
      >
        <form class="flex flex-col" onsubmit={handleSubmit} novalidate>
          <p class="m-0 mb-1.5 text-center text-base text-ink-2">
            Ingresa tus datos para usar el Wi-Fi gratis.
          </p>

          <div class="mt-4">
            <label for="dni" class="mb-1.5 block text-sm font-semibold text-ink">
              DNI
            </label>
            <input
              bind:this={dniInputEl}
              id="dni"
              name="dni"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              maxlength={8}
              placeholder="8 dígitos"
              value={dni}
              oninput={handleDniInput}
              aria-describedby="dniError"
              aria-invalid={showDniError ? 'true' : 'false'}
              class="h-[52px] w-full rounded-xl border border-line bg-white px-4 text-[17px] text-ink outline-none transition-all duration-150 ease-out placeholder:text-[#76767D] focus:border-brand-red focus:ring-3 focus:ring-brand-red-soft aria-[invalid=true]:border-warn"
            />
            {#if showDniError}
              <p
                id="dniError"
                class="mt-1.5 mb-0 text-[13px] font-medium text-warn"
              >
                Ingresa un DNI de 8 dígitos.
              </p>
            {/if}
          </div>

          <div class="mt-4">
            <label
              for="birthDate"
              class="mb-1.5 block text-sm font-semibold text-ink"
            >
              Fecha de nacimiento
            </label>
            <input
              bind:this={birthInputEl}
              id="birthDate"
              name="birthDate"
              type="text"
              inputmode="numeric"
              autocomplete="bday"
              maxlength={10}
              placeholder="DD/MM/AAAA (ej. 15/05/1990)"
              value={birthDate}
              oninput={handleBirthDateInput}
              aria-describedby="birthDateError"
              aria-invalid={showBirthDateError ? 'true' : 'false'}
              class="h-[52px] w-full rounded-xl border border-line bg-white px-4 text-[17px] text-ink outline-none transition-all duration-150 ease-out placeholder:text-[#76767D] focus:border-brand-red focus:ring-3 focus:ring-brand-red-soft aria-[invalid=true]:border-warn"
            />
            {#if showBirthDateError}
              <p
                id="birthDateError"
                class="mt-1.5 mb-0 text-[13px] font-medium text-warn"
              >
                Ingresa una fecha válida en formato DD/MM/AAAA (mayor de 18 años).
              </p>
            {/if}
          </div>

          <div class="mt-[18px] flex items-start gap-3">
            <input
              id="terms"
              type="checkbox"
              class="ct-checkbox"
              checked={termsAccepted}
              onclick={handleTermsCheckboxClick}
              aria-describedby="termsError"
            />
            <div class="-mt-px text-sm text-ink-2">
              <label for="terms" class="cursor-pointer">
                Soy mayor de 18 años y acepto los
              </label>
              {' '}
              <button
                type="button"
                class="inline border-0 bg-transparent p-0 font-semibold text-brand-red-text underline underline-offset-3"
                onclick={openSheet}
              >
                Términos y Condiciones
              </button>
            </div>
          </div>

          {#if showTermsError}
            <p
              id="termsError"
              class="mt-1.5 mb-0 pl-[34px] text-[13px] font-medium text-warn"
            >
              Acepta los términos para conectarte.
            </p>
          {/if}

          {#if serverError}
            <p
              role="alert"
              class="mt-4 mb-0 rounded-[12px] border border-warn/40 bg-warn/10 px-3.5 py-2.5 text-[13px] font-medium text-warn"
            >
              {serverError}
            </p>
          {/if}

          <button
            type="submit"
            disabled={isSubmitting}
            class="mt-6 h-[54px] w-full rounded-[14px] border-0 bg-brand-red text-[17px] font-bold text-white transition-all duration-150 ease-out active:scale-[0.97] active:bg-brand-red-pressed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-red-soft disabled:opacity-60"
          >
            {isSubmitting ? 'Validando DNI...' : 'Conectarme'}
          </button>
        </form>

        <div class="mt-auto pt-6 text-center">
          <p class="m-0 text-xs text-brand-red-text">
            Protegemos tus datos según la Ley N° 29733.
          </p>
          <p class="mt-1 mb-0 text-xs text-muted">
            <a
              href={PRIVACY_POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              class="underline underline-offset-2"
            >
              Política de Privacidad
            </a>
            ·
            <a
              href={`mailto:${ARCO_EMAIL}`}
              class="underline underline-offset-2"
            >
              Revocar consentimiento
            </a>
          </p>
        </div>
      </main>
    {:else}
      <!-- Screen 2: Connected -->
      <main
        class="relative flex flex-1 flex-col items-center rounded-t-[32px] bg-white px-7 pt-14 pb-[calc(24px+env(safe-area-inset-bottom))] text-center sm:rounded-[28px] sm:px-8 sm:pt-14 sm:pb-8 sm:shadow-[0_14px_36px_rgba(29,29,31,0.08)]"
      >
        <div
          class="absolute -top-9 left-1/2 -ml-9 flex h-[72px] w-[72px] items-center justify-center rounded-full border-[6px] border-white bg-ok shadow-sm"
          aria-hidden="true"
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#fff"
            stroke-width="2.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>

        <p class="m-0 text-lg font-semibold text-ink">
          Hola, <span>{firstName}</span>
        </p>
        <p class="mt-1 mb-0 text-base text-ink-2">
          Te conectaste a Caja Trujillo Wi-Fi.
        </p>

        <span
          class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#E6F4F1] px-3 py-1 text-xs font-semibold text-ok"
        >
          Sesión gratuita activa · 2 horas
        </span>

        <div
          class="mt-6 w-full rounded-2xl border border-line-soft bg-[#FAFAFB] p-4 text-left"
        >
          <p class="m-0 text-sm font-bold text-ink">
            ¿Quieres Wi-Fi ilimitado todo el día?
          </p>
          <p class="mt-1 mb-0 text-[13px] text-muted">
            Regístrate en la app oficial de Caja Trujillo y navega sin
            reconectarte cada 2 horas.
          </p>
          <a
            href={PLAY_STORE_WEB_URL}
            target="_blank"
            rel="noopener noreferrer"
            class="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-brand-red/30 bg-white px-4 py-2.5 text-sm font-bold text-brand-red-text transition-colors hover:bg-brand-red-soft"
          >
            Descargar Caja Trujillo Móvil en Play Store
          </a>
        </div>

        <button
          type="button"
          onclick={handleNavigate}
          class="mt-auto h-[54px] w-full rounded-[14px] border-0 bg-brand-red text-[17px] font-bold text-white transition-all duration-150 ease-out active:scale-[0.97] active:bg-brand-red-pressed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-red-soft sm:mt-7"
        >
          Navegar
        </button>

        <button
          type="button"
          onclick={handleResetDemo}
          class="mt-3 border-0 bg-transparent text-xs font-medium text-muted underline underline-offset-2"
        >
          Desconectar sesión (demo)
        </button>
      </main>
    {/if}
  </div>

  <!-- Terms & Conditions Modal -->
  <TermsModal
    bind:this={modalRef}
    open={isSheetOpen}
    hasRead={hasReadTerms}
    {maxPct}
    bind:marketing={marketingOptIn}
    onClose={closeSheet}
    onAccept={handleAcceptTerms}
    onProgressChange={handleProgressChange}
  />
</div>
