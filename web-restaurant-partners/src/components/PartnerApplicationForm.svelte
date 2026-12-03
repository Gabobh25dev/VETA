<script lang="ts">
  import {
    BUSINESS_CATEGORIES,
    CAPACITY_OPTIONS,
    PARTNER_BENEFITS,
    PRIVACY_POLICY_URL,
    TRUJILLO_DISTRICTS
  } from '@/constants/partners'

  type DocumentType = 'RUC' | 'DNI'
  type InternetStatus = 'si' | 'no' | ''

  interface PartnerApplicationPayload {
    codigoSolicitud: string
    nombreComercial: string
    rubro: string
    tipoDocumento: DocumentType
    numeroDocumento: string
    nombreTitular: string
    distrito: string
    direccion: string
    aforoEstimado: string
    tieneInternetPropio: boolean
    telefono: string
    correo: string | null
    autorizaContactoComercial: boolean
    fechaRegistro: string
  }

  let businessName = $state('')
  let category = $state('')
  let docType = $state<DocumentType>('RUC')
  let docNumber = $state('')
  let ownerName = $state('')
  let district = $state('')
  let address = $state('')
  let capacity = $state('')
  let hasInternet = $state<InternetStatus>('')
  let phone = $state('')
  let email = $state('')
  let contactAuthorized = $state(false)

  const API_BASE_URL =
    import.meta.env.PUBLIC_API_URL || 'http://localhost:3000'

  let attempted = $state(false)
  let isSubmitting = $state(false)
  let submitError = $state('')
  let submittedData = $state<PartnerApplicationPayload | null>(null)

  const expectedDocLength = $derived(docType === 'RUC' ? 11 : 8)

  const businessNameOk = $derived(businessName.trim().length >= 2)
  const categoryOk = $derived(category !== '')
  const docNumberOk = $derived(
    docType === 'RUC'
      ? /^(10|20)\d{9}$/.test(docNumber)
      : /^\d{8}$/.test(docNumber)
  )
  const ownerNameOk = $derived(
    ownerName.trim().split(/\s+/).filter(Boolean).length >= 2
  )
  const districtOk = $derived(district !== '')
  const addressOk = $derived(address.trim().length >= 6)
  const capacityOk = $derived(capacity !== '')
  const internetOk = $derived(hasInternet === 'si' || hasInternet === 'no')
  const phoneOk = $derived(/^9\d{8}$/.test(phone))
  const emailOk = $derived(
    email.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  )

  const formValid = $derived(
    businessNameOk &&
      categoryOk &&
      docNumberOk &&
      ownerNameOk &&
      districtOk &&
      addressOk &&
      capacityOk &&
      internetOk &&
      phoneOk &&
      emailOk &&
      contactAuthorized
  )

  function handleDocTypeChange(nextType: DocumentType) {
    docType = nextType
    docNumber = docNumber.slice(0, nextType === 'RUC' ? 11 : 8)
  }

  function handleDocInput(event: Event) {
    const target = event.currentTarget as HTMLInputElement
    const clean = target.value.replace(/\D/g, '').slice(0, expectedDocLength)
    docNumber = clean
    if (target.value !== clean) {
      target.value = clean
    }
  }

  function handlePhoneInput(event: Event) {
    const target = event.currentTarget as HTMLInputElement
    const clean = target.value.replace(/\D/g, '').slice(0, 9)
    phone = clean
    if (target.value !== clean) {
      target.value = clean
    }
  }

  function buildRequestCode(): string {
    const randomPart = Math.floor(1000 + Math.random() * 9000)
    return `CT-ALI-${randomPart}`
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    attempted = true
    submitError = ''

    if (!formValid) {
      const firstInvalid = document.querySelector<HTMLElement>(
        '[aria-invalid="true"]'
      )
      firstInvalid?.focus()
      return
    }

    const payload: PartnerApplicationPayload = {
      codigoSolicitud: buildRequestCode(),
      nombreComercial: businessName.trim(),
      rubro: category,
      tipoDocumento: docType,
      numeroDocumento: docNumber,
      nombreTitular: ownerName.trim(),
      distrito: district,
      direccion: address.trim(),
      aforoEstimado: capacity,
      tieneInternetPropio: hasInternet === 'si',
      telefono: phone,
      correo: email.trim() || null,
      autorizaContactoComercial: contactAuthorized,
      fechaRegistro: new Date().toISOString()
    }

    isSubmitting = true
    try {
      const response = await fetch(`${API_BASE_URL}/api/partner-applications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!response.ok) {
        const errBody = await response.json().catch(() => null)
        const msg = Array.isArray(errBody?.message)
          ? errBody.message.join('. ')
          : errBody?.message || 'No se pudo registrar tu solicitud. Intenta nuevamente.'
        submitError = msg
        return
      }

      const saved = (await response.json()) as PartnerApplicationPayload
      submittedData = saved
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      submitError =
        'No se pudo conectar con el servidor de Caja Trujillo. Verifica que el backend esté activo.'
    } finally {
      isSubmitting = false
    }
  }

  function handleReset() {
    businessName = ''
    category = ''
    docType = 'RUC'
    docNumber = ''
    ownerName = ''
    district = ''
    address = ''
    capacity = ''
    hasInternet = ''
    phone = ''
    email = ''
    contactAuthorized = false
    attempted = false
    submittedData = null
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
</script>

<div class="min-h-dvh bg-surface pb-10">
  <!-- Branded Hero (Mobile-First) -->
  <header
    class="relative overflow-hidden bg-brand-red px-5 pt-[calc(28px+env(safe-area-inset-top))] pb-20 text-white sm:px-6 sm:pt-10 sm:pb-24"
  >
    <svg
      class="pointer-events-none absolute -top-12 left-1/2 -ml-[220px] opacity-90"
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

    <div class="relative mx-auto flex max-w-lg flex-col items-center text-center">
      <img
        src="/assets/logo-caja-trujillo.png"
        alt="Caja Trujillo"
        width="164"
        height="65"
        class="block"
      />

      <span
        class="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-white backdrop-blur-xs"
      >
        Programa de Negocios Aliados · VETA
      </span>

      <h1 class="mt-3 mb-0 text-[26px] leading-tight font-bold sm:text-[32px]">
        Ofrece Wi-Fi gratis en tu restaurante con Caja Trujillo
      </h1>

      <p class="mt-2.5 mb-0 max-w-md text-[15px] text-white/90">
        Instalamos una red separada y segura sobre el internet que ya pagas, sin
        costo de instalación y con beneficios exclusivos para tu negocio.
      </p>
    </div>
  </header>

  <main class="relative z-10 mx-auto -mt-12 max-w-lg px-4 sm:px-6">
    {#if submittedData}
      <!-- Confirmation Screen -->
      <section
        class="rounded-[28px] bg-white px-6 pt-12 pb-7 text-center shadow-[0_14px_36px_rgba(29,29,31,0.08)] sm:px-8"
        aria-live="polite"
      >
        <div
          class="mx-auto -mt-20 mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-full border-[6px] border-white bg-ok shadow-sm"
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

        <span
          class="inline-block rounded-full bg-[#E6F4F1] px-3 py-1 text-xs font-semibold text-ok"
        >
          Solicitud {submittedData.codigoSolicitud}
        </span>

        <h2 class="mt-3 mb-0 text-2xl font-bold text-ink">
          ¡Recibimos tu postulación!
        </h2>

        <p class="mt-2 mb-0 text-[15px] text-ink-2">
          Gracias, <strong>{submittedData.nombreTitular}</strong>. Registramos a
          <strong>{submittedData.nombreComercial}</strong> en la lista de restaurantes
          aliados de Caja Trujillo.
        </p>

        <div
          class="mt-6 rounded-2xl border border-line-soft bg-[#FAFAFB] p-4 text-left"
        >
          <p class="m-0 text-xs font-bold tracking-wide text-muted uppercase">
            Resumen enviado
          </p>
          <dl class="mt-3 mb-0 space-y-2 text-sm">
            <div class="flex justify-between gap-3">
              <dt class="text-muted">Local</dt>
              <dd class="m-0 text-right font-semibold text-ink">
                {submittedData.nombreComercial} ({submittedData.rubro})
              </dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-muted">{submittedData.tipoDocumento}</dt>
              <dd class="m-0 text-right font-semibold text-ink">
                {submittedData.numeroDocumento}
              </dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-muted">Ubicación</dt>
              <dd class="m-0 text-right font-semibold text-ink">
                {submittedData.direccion}, {submittedData.distrito}
              </dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt class="text-muted">WhatsApp</dt>
              <dd class="m-0 text-right font-semibold text-ink">
                +51 {submittedData.telefono}
              </dd>
            </div>
          </dl>
        </div>

        <div class="mt-5 rounded-2xl border border-brand-red-soft bg-[#FFF8F8] p-4 text-left">
          <p class="m-0 text-sm font-bold text-brand-red-text">
            ¿Qué sigue ahora?
          </p>
          <ol class="mt-2 mb-0 list-decimal space-y-1.5 pl-5 text-[13px] text-ink-2">
            <li>Validamos la cobertura y afluencia comercial de tu zona.</li>
            <li>
              Un representante de Caja Trujillo te escribirá por WhatsApp en un
              máximo de 48 horas hábiles.
            </li>
            <li>
              Coordinamos la instalación del equipo sin costo y la entrega de tu
              cartel "Wi-Fi Gratis".
            </li>
          </ol>
        </div>

        <button
          type="button"
          onclick={handleReset}
          class="mt-6 h-[54px] w-full rounded-[14px] border-0 bg-brand-red text-[17px] font-bold text-white transition-all duration-150 ease-out active:scale-[0.97] active:bg-brand-red-pressed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-red-soft"
        >
          Registrar otro local
        </button>
      </section>
    {:else}
      <!-- Benefits Compact Strip -->
      <section
        class="rounded-[24px] bg-white p-5 shadow-[0_10px_28px_rgba(29,29,31,0.06)]"
        aria-label="Beneficios para tu negocio"
      >
        <div class="flex items-center justify-between gap-2">
          <h2 class="m-0 text-base font-bold text-ink">
            ¿Por qué aliarte con Caja Trujillo?
          </h2>
          <span
            class="rounded-full bg-brand-red-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-red-text"
          >
            Sin costo
          </span>
        </div>

        <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {#each PARTNER_BENEFITS as benefit (benefit.id)}
            <div
              class="rounded-2xl border border-line-soft bg-[#FAFAFB] p-3.5"
            >
              <div class="flex items-center gap-2">
                <span
                  class="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-brand-red-soft text-brand-red-text"
                  aria-hidden="true"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <h3 class="m-0 text-sm font-bold text-ink">{benefit.title}</h3>
              </div>
              <p class="mt-1.5 mb-0 text-[13px] text-muted">
                {benefit.description}
              </p>
            </div>
          {/each}
        </div>
      </section>

      <!-- B2B Application Form -->
      <section
        class="mt-4 rounded-[28px] bg-white px-5 py-6 shadow-[0_14px_36px_rgba(29,29,31,0.08)] sm:px-7 sm:py-7"
      >
        <div class="border-b border-line-soft pb-4">
          <h2 class="m-0 text-xl font-bold text-ink">
            Solicita tu alianza estratégica
          </h2>
          <p class="mt-1 mb-0 text-sm text-muted">
            Completa los datos de tu restaurante. Te toma menos de 2 minutos.
          </p>
        </div>

        <form class="mt-5 flex flex-col gap-4" onsubmit={handleSubmit} novalidate>
          <!-- Section 1: Business info -->
          <p
            class="m-0 text-xs font-bold tracking-wider text-brand-red-text uppercase"
          >
            1. Datos del negocio
          </p>

          <div>
            <label
              for="businessName"
              class="mb-1.5 block text-sm font-semibold text-ink"
            >
              Nombre comercial del restaurante
            </label>
            <input
              id="businessName"
              name="businessName"
              type="text"
              autocomplete="organization"
              placeholder="Ej. Pollería El Sabroso"
              bind:value={businessName}
              aria-invalid={attempted && !businessNameOk ? 'true' : 'false'}
              class="h-[52px] w-full rounded-xl border border-line bg-white px-4 text-[17px] text-ink outline-none transition-all duration-150 ease-out placeholder:text-[#76767D] focus:border-brand-red focus:ring-3 focus:ring-brand-red-soft aria-[invalid=true]:border-warn"
            />
            {#if attempted && !businessNameOk}
              <p class="mt-1.5 mb-0 text-[13px] font-medium text-warn">
                Ingresa el nombre comercial de tu negocio.
              </p>
            {/if}
          </div>

          <div>
            <label
              for="category"
              class="mb-1.5 block text-sm font-semibold text-ink"
            >
              Tipo de negocio
            </label>
            <select
              id="category"
              name="category"
              bind:value={category}
              aria-invalid={attempted && !categoryOk ? 'true' : 'false'}
              class="h-[52px] w-full rounded-xl border border-line bg-white px-4 text-[17px] text-ink outline-none transition-all duration-150 ease-out focus:border-brand-red focus:ring-3 focus:ring-brand-red-soft aria-[invalid=true]:border-warn"
            >
              <option value="" disabled>Selecciona un rubro</option>
              {#each BUSINESS_CATEGORIES as option}
                <option value={option}>{option}</option>
              {/each}
            </select>
            {#if attempted && !categoryOk}
              <p class="mt-1.5 mb-0 text-[13px] font-medium text-warn">
                Selecciona el tipo de negocio.
              </p>
            {/if}
          </div>

          <div>
            <span class="mb-1.5 block text-sm font-semibold text-ink">
              Documento del titular o empresa
            </span>
            <div class="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onclick={() => handleDocTypeChange('RUC')}
                class={[
                  'h-11 rounded-xl border text-sm font-semibold transition-all',
                  docType === 'RUC'
                    ? 'border-brand-red bg-brand-red-soft text-brand-red-text'
                    : 'border-line bg-white text-ink-2'
                ]}
              >
                RUC (10 o 20)
              </button>
              <button
                type="button"
                onclick={() => handleDocTypeChange('DNI')}
                class={[
                  'h-11 rounded-xl border text-sm font-semibold transition-all',
                  docType === 'DNI'
                    ? 'border-brand-red bg-brand-red-soft text-brand-red-text'
                    : 'border-line bg-white text-ink-2'
                ]}
              >
                DNI (sin RUC)
              </button>
            </div>

            <input
              id="docNumber"
              name="docNumber"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              maxlength={expectedDocLength}
              placeholder={docType === 'RUC'
                ? '11 dígitos (ej. 10456789012)'
                : '8 dígitos de tu DNI'}
              value={docNumber}
              oninput={handleDocInput}
              aria-label={docType === 'RUC' ? 'Número de RUC' : 'Número de DNI'}
              aria-invalid={attempted && !docNumberOk ? 'true' : 'false'}
              class="mt-2.5 h-[52px] w-full rounded-xl border border-line bg-white px-4 text-[17px] text-ink outline-none transition-all duration-150 ease-out placeholder:text-[#76767D] focus:border-brand-red focus:ring-3 focus:ring-brand-red-soft aria-[invalid=true]:border-warn"
            />
            {#if attempted && !docNumberOk}
              <p class="mt-1.5 mb-0 text-[13px] font-medium text-warn">
                {docType === 'RUC'
                  ? 'Ingresa un RUC válido de 11 dígitos (inicia con 10 o 20).'
                  : 'Ingresa un DNI válido de 8 dígitos.'}
              </p>
            {/if}
          </div>

          <!-- Section 2: Location & capacity -->
          <p
            class="mt-2 mb-0 text-xs font-bold tracking-wider text-brand-red-text uppercase"
          >
            2. Ubicación y local
          </p>

          <div>
            <label
              for="district"
              class="mb-1.5 block text-sm font-semibold text-ink"
            >
              Distrito
            </label>
            <select
              id="district"
              name="district"
              bind:value={district}
              aria-invalid={attempted && !districtOk ? 'true' : 'false'}
              class="h-[52px] w-full rounded-xl border border-line bg-white px-4 text-[17px] text-ink outline-none transition-all duration-150 ease-out focus:border-brand-red focus:ring-3 focus:ring-brand-red-soft aria-[invalid=true]:border-warn"
            >
              <option value="" disabled>Selecciona el distrito</option>
              {#each TRUJILLO_DISTRICTS as item}
                <option value={item}>{item}</option>
              {/each}
            </select>
            {#if attempted && !districtOk}
              <p class="mt-1.5 mb-0 text-[13px] font-medium text-warn">
                Selecciona el distrito donde está tu local.
              </p>
            {/if}
          </div>

          <div>
            <label
              for="address"
              class="mb-1.5 block text-sm font-semibold text-ink"
            >
              Dirección del local
            </label>
            <input
              id="address"
              name="address"
              type="text"
              autocomplete="street-address"
              placeholder="Ej. Av. Larco 842, frente al parque"
              bind:value={address}
              aria-invalid={attempted && !addressOk ? 'true' : 'false'}
              class="h-[52px] w-full rounded-xl border border-line bg-white px-4 text-[17px] text-ink outline-none transition-all duration-150 ease-out placeholder:text-[#76767D] focus:border-brand-red focus:ring-3 focus:ring-brand-red-soft aria-[invalid=true]:border-warn"
            />
            {#if attempted && !addressOk}
              <p class="mt-1.5 mb-0 text-[13px] font-medium text-warn">
                Ingresa la dirección completa del restaurante.
              </p>
            {/if}
          </div>

          <div>
            <label
              for="capacity"
              class="mb-1.5 block text-sm font-semibold text-ink"
            >
              Aforo estimado de clientes
            </label>
            <select
              id="capacity"
              name="capacity"
              bind:value={capacity}
              aria-invalid={attempted && !capacityOk ? 'true' : 'false'}
              class="h-[52px] w-full rounded-xl border border-line bg-white px-4 text-[17px] text-ink outline-none transition-all duration-150 ease-out focus:border-brand-red focus:ring-3 focus:ring-brand-red-soft aria-[invalid=true]:border-warn"
            >
              <option value="" disabled>Selecciona el aforo aproximado</option>
              {#each CAPACITY_OPTIONS as opt}
                <option value={opt.value}>{opt.label}</option>
              {/each}
            </select>
            {#if attempted && !capacityOk}
              <p class="mt-1.5 mb-0 text-[13px] font-medium text-warn">
                Indica el aforo aproximado de tu local.
              </p>
            {/if}
          </div>

          <div>
            <span class="mb-1.5 block text-sm font-semibold text-ink">
              ¿Cuentas actualmente con servicio de internet propio?
            </span>
            <div
              class="grid grid-cols-2 gap-2.5"
              role="radiogroup"
              aria-label="¿Cuentas actualmente con internet propio?"
              aria-invalid={attempted && !internetOk ? 'true' : 'false'}
            >
              <button
                type="button"
                role="radio"
                aria-checked={hasInternet === 'si'}
                onclick={() => (hasInternet = 'si')}
                class={[
                  'h-12 rounded-xl border text-[15px] font-semibold transition-all',
                  hasInternet === 'si'
                    ? 'border-brand-red bg-brand-red-soft text-brand-red-text'
                    : 'border-line bg-white text-ink-2'
                ]}
              >
                Sí, tengo internet
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={hasInternet === 'no'}
                onclick={() => (hasInternet = 'no')}
                class={[
                  'h-12 rounded-xl border text-[15px] font-semibold transition-all',
                  hasInternet === 'no'
                    ? 'border-brand-red bg-brand-red-soft text-brand-red-text'
                    : 'border-line bg-white text-ink-2'
                ]}
              >
                Aún no tengo
              </button>
            </div>
            <p class="mt-1.5 mb-0 text-xs text-muted">
              Si ya cuentas con internet, creamos una red independiente para tus
              clientes sin tocar tu red interna ni tu POS.
            </p>
            {#if attempted && !internetOk}
              <p class="mt-1 mb-0 text-[13px] font-medium text-warn">
                Selecciona una opción para continuar.
              </p>
            {/if}
          </div>

          <!-- Section 3: Contact -->
          <p
            class="mt-2 mb-0 text-xs font-bold tracking-wider text-brand-red-text uppercase"
          >
            3. Datos de contacto
          </p>

          <div>
            <label
              for="ownerName"
              class="mb-1.5 block text-sm font-semibold text-ink"
            >
              Nombres y apellidos del dueño o encargado
            </label>
            <input
              id="ownerName"
              name="ownerName"
              type="text"
              autocomplete="name"
              placeholder="Ej. María Mendoza Ríos"
              bind:value={ownerName}
              aria-invalid={attempted && !ownerNameOk ? 'true' : 'false'}
              class="h-[52px] w-full rounded-xl border border-line bg-white px-4 text-[17px] text-ink outline-none transition-all duration-150 ease-out placeholder:text-[#76767D] focus:border-brand-red focus:ring-3 focus:ring-brand-red-soft aria-[invalid=true]:border-warn"
            />
            {#if attempted && !ownerNameOk}
              <p class="mt-1.5 mb-0 text-[13px] font-medium text-warn">
                Ingresa tu nombre y al menos un apellido.
              </p>
            {/if}
          </div>

          <div>
            <label
              for="phone"
              class="mb-1.5 block text-sm font-semibold text-ink"
            >
              Celular / WhatsApp
            </label>
            <div class="relative">
              <span
                class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[16px] font-semibold text-muted"
              >
                +51
              </span>
              <input
                id="phone"
                name="phone"
                type="tel"
                inputmode="numeric"
                autocomplete="tel-national"
                maxlength={9}
                placeholder="987654321"
                value={phone}
                oninput={handlePhoneInput}
                aria-invalid={attempted && !phoneOk ? 'true' : 'false'}
                class="h-[52px] w-full rounded-xl border border-line bg-white pr-4 pl-14 text-[17px] text-ink outline-none transition-all duration-150 ease-out placeholder:text-[#76767D] focus:border-brand-red focus:ring-3 focus:ring-brand-red-soft aria-[invalid=true]:border-warn"
              />
            </div>
            {#if attempted && !phoneOk}
              <p class="mt-1.5 mb-0 text-[13px] font-medium text-warn">
                Ingresa un número de celular válido de 9 dígitos (inicia con 9).
              </p>
            {/if}
          </div>

          <div>
            <label
              for="email"
              class="mb-1.5 block text-sm font-semibold text-ink"
            >
              Correo electrónico <span class="font-normal text-muted"
                >(opcional)</span
              >
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autocomplete="email"
              placeholder="contacto@turestaurante.pe"
              bind:value={email}
              aria-invalid={attempted && !emailOk ? 'true' : 'false'}
              class="h-[52px] w-full rounded-xl border border-line bg-white px-4 text-[17px] text-ink outline-none transition-all duration-150 ease-out placeholder:text-[#76767D] focus:border-brand-red focus:ring-3 focus:ring-brand-red-soft aria-[invalid=true]:border-warn"
            />
            {#if attempted && !emailOk}
              <p class="mt-1.5 mb-0 text-[13px] font-medium text-warn">
                Ingresa un correo electrónico válido o déjalo vacío.
              </p>
            {/if}
          </div>

          <!-- B2B Consent (Ley N° 29733 — unchecked by default) -->
          <div class="mt-1 rounded-2xl border border-line-soft bg-[#FAFAFB] p-3.5">
            <label class="flex cursor-pointer items-start gap-3">
              <input
                id="contactAuthorized"
                type="checkbox"
                class="ct-checkbox mt-0.5"
                bind:checked={contactAuthorized}
                aria-invalid={attempted && !contactAuthorized ? 'true' : 'false'}
              />
              <span class="text-[13px] text-ink-2">
                Autorizo a <strong>Caja Trujillo</strong> a contactarme por teléfono,
                WhatsApp o correo para evaluar la afiliación de mi negocio al programa
                de Wi-Fi Aliado, conforme a la Ley N° 29733 y su
                <a
                  href={PRIVACY_POLICY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="font-semibold text-brand-red-text underline underline-offset-2"
                >
                  Política de Privacidad
                </a>.
              </span>
            </label>
            {#if attempted && !contactAuthorized}
              <p class="mt-2 mb-0 pl-[34px] text-[13px] font-medium text-warn">
                Necesitamos tu autorización de contacto para procesar tu
                solicitud.
              </p>
            {/if}
          </div>

          {#if submitError}
            <p
              role="alert"
              class="m-0 rounded-xl border border-warn/30 bg-[#FFF5F5] px-4 py-3 text-[13px] font-medium text-warn"
            >
              {submitError}
            </p>
          {/if}

          <button
            type="submit"
            disabled={isSubmitting}
            class="mt-2 h-[54px] w-full rounded-[14px] border-0 bg-brand-red text-[17px] font-bold text-white transition-all duration-150 ease-out active:scale-[0.97] active:bg-brand-red-pressed focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-red-soft disabled:opacity-60"
          >
            {isSubmitting ? 'Enviando solicitud...' : 'Enviar solicitud de alianza'}
          </button>
        </form>

        <p class="mt-4 mb-0 text-center text-xs text-muted">
          Sin contratos de permanencia forzosa · Evaluación sujeta a cobertura
          en Trujillo.
        </p>
      </section>
    {/if}

    <footer class="mt-6 text-center text-xs text-muted">
      <p class="m-0">
        Caja Municipal de Ahorro y Crédito de Trujillo S.A. · RUC 20132243230
      </p>
      <p class="mt-1 mb-0">
        Protección de datos según Ley N° 29733 y D.S. N° 016-2024-JUS.
      </p>
    </footer>
  </main>
</div>
