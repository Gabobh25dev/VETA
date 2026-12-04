<script lang="ts">
  import {
    BUSINESS_CATEGORIES_META,
    CAPACITY_OPTIONS,
    PERU_REGIONS,
    PRIVACY_POLICY_URL
  } from '@/constants/partners'
  import {
    ArrowLeft,
    ArrowRight,
    Check,
    CheckCircle2,
    MapPin,
    Phone,
    ShieldCheck,
    Store,
    Users,
    Wifi,
    WifiOff
  } from 'lucide-svelte'
  import { onMount } from 'svelte'
  import PeruMapPicker from './PeruMapPicker.svelte'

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
    interesConvenioClaro?: boolean
    telefono: string
    correo: string | null
    autorizaContactoComercial: boolean
    fechaRegistro: string
  }

  let step = $state<1 | 2 | 3>(1)

  let businessName = $state('')
  let category = $state('')
  let docType = $state<DocumentType>('RUC')

  onMount(() => {
    const params = new URLSearchParams(window.location.search)
    const preselected = params.get('rubro')
    if (
      preselected &&
      BUSINESS_CATEGORIES_META.some((item) => item.value === preselected)
    ) {
      category = preselected
    }
  })
  let docNumber = $state('')
  let ownerName = $state('')
  let region = $state('')
  let district = $state('')
  let address = $state('')
  let capacity = $state('')
  let hasInternet = $state<InternetStatus>('')
  let interesConvenioClaro = $state(false)
  let phone = $state('')
  let email = $state('')
  let contactAuthorized = $state(false)

  const API_BASE_URL = (
    import.meta.env.PUBLIC_API_URL || 'https://caja-api.eddux.dev'
  ).replace(/\/+$/, '')

  let stepAttempted = $state<Record<1 | 2 | 3, boolean>>({
    1: false,
    2: false,
    3: false
  })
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
  const step1Valid = $derived(businessNameOk && categoryOk && docNumberOk)

  const regionOk = $derived(region !== '')
  const districtOk = $derived(district.trim().length >= 2)
  const addressOk = $derived(address.trim().length >= 6)
  const capacityOk = $derived(capacity !== '')
  const internetOk = $derived(hasInternet === 'si' || hasInternet === 'no')
  const step2Valid = $derived(
    regionOk && districtOk && addressOk && capacityOk && internetOk
  )

  const ownerNameOk = $derived(
    ownerName.trim().split(/\s+/).filter(Boolean).length >= 2
  )
  const phoneOk = $derived(/^9\d{8}$/.test(phone))
  const emailOk = $derived(
    email.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  )
  const step3Valid = $derived(
    ownerNameOk && phoneOk && emailOk && contactAuthorized
  )

  const formValid = $derived(step1Valid && step2Valid && step3Valid)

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

  function handleMapLocation(payload: {
    lat: number
    lng: number
    suggestedAddress?: string
    suggestedDistrict?: string
    suggestedRegion?: string
  }) {
    if (payload.suggestedRegion) {
      region = payload.suggestedRegion
    }
    if (payload.suggestedDistrict) {
      district = payload.suggestedDistrict
    }
    if (payload.suggestedAddress) {
      address = payload.suggestedAddress
    }
  }

  function goNextStep() {
    stepAttempted[step] = true
    if (step === 1 && !step1Valid) return
    if (step === 2 && !step2Valid) return
    if (step < 3) {
      step = (step + 1) as 1 | 2 | 3
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function goPrevStep() {
    if (step > 1) {
      step = (step - 1) as 1 | 2 | 3
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function buildRequestCode(): string {
    const randomPart = Math.floor(1000 + Math.random() * 9000)
    return `CT-ALI-${randomPart}`
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    stepAttempted[1] = true
    stepAttempted[2] = true
    stepAttempted[3] = true
    submitError = ''

    if (!formValid) {
      if (!step1Valid) {
        step = 1
      } else if (!step2Valid) {
        step = 2
      }
      return
    }

    const combinedDistrict = `${district.trim()}, ${region}`.slice(0, 100)

    const payload: PartnerApplicationPayload = {
      codigoSolicitud: buildRequestCode(),
      nombreComercial: businessName.trim(),
      rubro: category,
      tipoDocumento: docType,
      numeroDocumento: docNumber,
      nombreTitular: ownerName.trim(),
      distrito: combinedDistrict,
      direccion: address.trim(),
      aforoEstimado: capacity,
      tieneInternetPropio: hasInternet === 'si',
      interesConvenioClaro: hasInternet === 'no' ? interesConvenioClaro : false,
      telefono: phone,
      correo: email.trim() || null,
      autorizaContactoComercial: contactAuthorized,
      fechaRegistro: new Date().toISOString()
    }

    isSubmitting = true
    try {
      let response = await fetch(`${API_BASE_URL}/api/partner-applications`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      // Graceful fallback if deployed backend has not rolled out interesConvenioClaro yet
      if (response.status === 400) {
        const errCheck = await response.clone().json().catch(() => null)
        const errText = JSON.stringify(errCheck || '')
        if (errText.includes('interesConvenioClaro')) {
          const { interesConvenioClaro: _omit, ...legacyPayload } = payload
          response = await fetch(`${API_BASE_URL}/api/partner-applications`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(legacyPayload)
          })
        }
      }

      if (!response.ok) {
        const errBody = await response.json().catch(() => null)
        const msg = Array.isArray(errBody?.message)
          ? errBody.message.join('. ')
          : errBody?.message ||
            'No se pudo registrar tu solicitud. Intenta nuevamente.'
        submitError = msg
        return
      }

      const saved = (await response.json()) as PartnerApplicationPayload
      submittedData = {
        ...saved,
        interesConvenioClaro:
          saved.interesConvenioClaro ?? payload.interesConvenioClaro
      }
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      submitError =
        'No pudimos conectar con el servidor de Caja Trujillo. Revisa tu conexión e intenta nuevamente.'
    } finally {
      isSubmitting = false
    }
  }

  function handleReset() {
    step = 1
    businessName = ''
    category = ''
    docType = 'RUC'
    docNumber = ''
    ownerName = ''
    region = ''
    district = ''
    address = ''
    capacity = ''
    hasInternet = ''
    interesConvenioClaro = false
    phone = ''
    email = ''
    contactAuthorized = false
    stepAttempted = { 1: false, 2: false, 3: false }
    submitError = ''
    submittedData = null
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const stepsMeta = [
    { id: 1 as const, label: 'Tu negocio', mobileLabel: 'Negocio' },
    { id: 2 as const, label: 'Mapa y local', mobileLabel: 'Mapa' },
    { id: 3 as const, label: 'Contacto', mobileLabel: 'Contacto' }
  ]
</script>

{#if submittedData}
  <section
    class="mx-auto max-w-2xl rounded-[18px] border-[1.5px] border-line bg-surface p-6 sm:p-10"
    aria-live="polite"
  >
    <div class="flex flex-col items-center text-center">
      <div
        class="flex h-16 w-16 items-center justify-center rounded-full bg-ok-soft text-ok"
        aria-hidden="true"
      >
        <CheckCircle2 class="h-9 w-9" strokeWidth={2.2} />
      </div>

      <span
        class="mt-4 inline-flex items-center rounded-full bg-ok-soft px-3.5 py-1 text-xs font-bold text-ok tabular-nums"
      >
        Solicitud {submittedData.codigoSolicitud}
      </span>

      <h1 class="mt-3 mb-0 font-display text-3xl font-extrabold text-ink">
        ¡Recibimos tu postulación!
      </h1>

      <p class="mt-2 mb-0 max-w-md text-[15px] text-muted">
        Gracias, <strong class="text-ink">{submittedData.nombreTitular}</strong>.
        Registramos a
        <strong class="text-ink">{submittedData.nombreComercial}</strong> en la cola
        de restaurantes aliados de Caja Trujillo.
      </p>
    </div>

    <dl
      class="mt-7 mb-0 divide-y divide-line-soft rounded-[14px] border border-line bg-canvas px-5 py-2 text-sm"
    >
      <div class="flex justify-between gap-4 py-3">
        <dt class="text-muted">Restaurante</dt>
        <dd class="m-0 text-right font-bold text-ink">
          {submittedData.nombreComercial} ({submittedData.rubro})
        </dd>
      </div>
      <div class="flex justify-between gap-4 py-3">
        <dt class="text-muted">{submittedData.tipoDocumento}</dt>
        <dd class="m-0 text-right font-bold text-ink tabular-nums">
          {submittedData.numeroDocumento}
        </dd>
      </div>
      <div class="flex justify-between gap-4 py-3">
        <dt class="text-muted">Ubicación</dt>
        <dd class="m-0 text-right font-bold text-ink">
          {submittedData.direccion}, {submittedData.distrito}
        </dd>
      </div>
      <div class="flex justify-between gap-4 py-3">
        <dt class="text-muted">WhatsApp</dt>
        <dd class="m-0 text-right font-bold text-ink tabular-nums">
          +51 {submittedData.telefono}
        </dd>
      </div>
      {#if submittedData.interesConvenioClaro}
        <div class="flex items-center justify-between gap-4 py-3">
          <dt class="text-muted">Convenio de alta nueva</dt>
          <dd class="m-0 inline-flex items-center gap-1.5 font-bold text-brand-red-deep">
            <img
              src="/assets/logo-claro.svg"
              alt="Claro"
              class="h-4 w-4 rounded-full"
            />
            <span>Claro (+10% desc. total)</span>
          </dd>
        </div>
      {/if}
    </dl>

    <div class="mt-6 rounded-[14px] border border-line bg-gold-soft/70 p-5">
      <p class="m-0 font-display text-base font-extrabold text-ink">
        Próximos pasos de tu afiliación
      </p>
      <ol class="mt-2.5 mb-0 list-decimal space-y-1.5 pl-5 text-sm text-ink-2">
        <li>
          Validamos la cobertura de tu local dentro del radio de 2 horas de
          nuestra agencia más cercana.
        </li>
        <li>
          Abre tu cuenta de ahorros y descarga la app de Caja Trujillo para
          recibir el abono mensual de tu subvención del 70%.
        </li>
        <li>
          Coordinamos la entrega del router con red separada{submittedData.interesConvenioClaro
            ? ' y tu alta nueva con Claro (+10% de descuento total)'
            : ''} y tu cartel acrílico de salón.
        </li>
      </ol>
    </div>

    <div class="mt-7 flex flex-col gap-3 sm:flex-row">
      <button
        type="button"
        onclick={handleReset}
        class="inline-flex h-12 flex-1 items-center justify-center rounded-[12px] bg-brand-red-cta px-5 text-[15px] font-bold text-white transition-colors hover:bg-brand-red-pressed"
      >
        Registrar otro local
      </button>
      <a
        href="/"
        class="inline-flex h-12 flex-1 items-center justify-center rounded-[12px] border border-line bg-surface px-5 text-[15px] font-bold text-ink no-underline transition-colors hover:border-ink"
      >
        Volver a la página principal
      </a>
    </div>
  </section>
{:else}
  <div class="mx-auto grid max-w-5xl grid-cols-1 gap-8 lg:grid-cols-12">
    <!-- Left Column: Stepper & Active Form -->
    <div class="lg:col-span-8">
      <!-- Visual 3-step indicator -->
      <nav aria-label="Progreso de postulación" class="mb-6">
        <ol class="m-0 grid list-none grid-cols-3 gap-2.5 p-0">
          {#each stepsMeta as item}
            {@const isCurrent = step === item.id}
            {@const isDone =
              (item.id === 1 && step > 1 && step1Valid) ||
              (item.id === 2 && step > 2 && step2Valid)}
            <li>
              <button
                type="button"
                onclick={() => {
                  if (item.id < step) step = item.id
                }}
                disabled={item.id > step}
                class={[
                  'flex w-full flex-col items-center gap-1.5 rounded-[12px] border-[1.5px] px-2 py-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red-cta/35 disabled:cursor-default sm:flex-row sm:gap-2.5 sm:px-3 sm:text-left',
                  isCurrent
                    ? 'border-ink bg-surface text-ink'
                    : isDone
                      ? 'border-ok/40 bg-ok-soft text-ok'
                      : 'border-line bg-surface-warm/60 text-muted'
                ]}
              >
                <span
                  class={[
                    'flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-extrabold tabular-nums',
                    isCurrent
                      ? 'bg-brand-red-cta text-white'
                      : isDone
                        ? 'bg-ok text-white'
                        : 'bg-line text-ink-2'
                  ]}
                >
                  {#if isDone}
                    <Check class="h-3.5 w-3.5" strokeWidth={3} />
                  {:else}
                    {item.id}
                  {/if}
                </span>
                <span class="text-xs font-bold sm:hidden">
                  {item.mobileLabel}
                </span>
                <span class="hidden truncate text-sm font-bold sm:inline">
                  {item.label}
                </span>
              </button>
            </li>
          {/each}
        </ol>
      </nav>

      <form
        onsubmit={handleSubmit}
        novalidate
        class="rounded-[18px] border-[1.5px] border-line bg-surface p-5 sm:p-8"
      >
        {#if step === 1}
          <!-- STEP 1: Business identity + visual category icon grid -->
          <div>
            <h1 class="m-0 font-display text-2xl font-extrabold text-ink sm:text-3xl">
              Cuéntanos sobre tu restaurante
            </h1>
            <p class="mt-1.5 mb-0 text-sm text-muted">
              Selecciona tu rubro y documento para validar tu postulación.
            </p>

            <div class="mt-6 space-y-6">
              <div>
                <label
                  for="businessName"
                  class="mb-1.5 block text-sm font-bold text-ink"
                >
                  Nombre comercial del local
                </label>
                <input
                  id="businessName"
                  name="businessName"
                  type="text"
                  autocomplete="organization"
                  placeholder="Ej. Pollería El Sabroso"
                  bind:value={businessName}
                  aria-invalid={stepAttempted[1] && !businessNameOk
                    ? 'true'
                    : 'false'}
                  class="h-12 w-full rounded-[12px] border border-line bg-surface px-4 text-base text-ink outline-none transition-colors placeholder:text-muted focus:border-brand-red-cta aria-[invalid=true]:border-warn"
                />
                {#if stepAttempted[1] && !businessNameOk}
                  <p class="mt-1.5 mb-0 text-[13px] font-semibold text-warn">
                    Ingresa el nombre comercial de tu negocio.
                  </p>
                {/if}
              </div>

              <!-- Visual Photographic Category Grid -->
              <div>
                <span class="mb-2.5 block text-sm font-bold text-ink">
                  Rubro gastronómico
                </span>
                <div
                  class="grid grid-cols-2 gap-3 sm:grid-cols-4"
                  role="radiogroup"
                  aria-label="Rubro gastronómico"
                >
                  {#each BUSINESS_CATEGORIES_META as item (item.value)}
                    {@const selected = category === item.value}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onclick={() => (category = item.value)}
                      class={[
                        'group relative aspect-[4/3] overflow-hidden rounded-[12px] border-2 p-0 text-left transition-all',
                        selected
                          ? 'border-brand-red-cta ring-2 ring-brand-red-cta/25'
                          : 'border-transparent hover:border-ink/40'
                      ]}
                    >
                      <img
                        src={item.image}
                        alt={item.value}
                        loading="lazy"
                        class="block h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                      />
                      <div
                        class="pointer-events-none absolute inset-0"
                        style={selected
                          ? 'background: linear-gradient(180deg, rgba(217,20,22,0.22) 0%, rgba(20,14,12,0.78) 65%, rgba(20,14,12,0.94) 100%);'
                          : 'background: linear-gradient(180deg, rgba(20,14,12,0.04) 28%, rgba(20,14,12,0.72) 68%, rgba(20,14,12,0.93) 100%);'}
                        aria-hidden="true"
                      ></div>

                      {#if selected}
                        <span
                          class="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-brand-red-cta text-white shadow-sm"
                          aria-hidden="true"
                        >
                          <Check class="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                      {/if}

                      <div class="absolute inset-x-0 bottom-0 p-2.5">
                        <span class="block font-display text-sm leading-tight font-extrabold text-white">
                          {item.shortLabel}
                        </span>
                        <span class="mt-0.5 block text-[11px] leading-tight text-white/85">
                          {item.hint}
                        </span>
                      </div>
                    </button>
                  {/each}
                </div>
                {#if stepAttempted[1] && !categoryOk}
                  <p class="mt-2 mb-0 text-[13px] font-semibold text-warn">
                    Elige el tipo de negocio que mejor describe tu local.
                  </p>
                {/if}
              </div>

              <!-- RUC / DNI Selector -->
              <div>
                <span class="mb-2 block text-sm font-bold text-ink">
                  Documento del titular o empresa
                </span>
                <div class="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onclick={() => handleDocTypeChange('RUC')}
                    class={[
                      'h-11 rounded-[12px] border-[1.5px] text-sm font-bold transition-colors',
                      docType === 'RUC'
                        ? 'border-brand-red-cta bg-brand-red-soft text-brand-red-deep'
                        : 'border-line bg-surface text-ink-2 hover:border-ink/40'
                    ]}
                  >
                    RUC (10 o 20)
                  </button>
                  <button
                    type="button"
                    onclick={() => handleDocTypeChange('DNI')}
                    class={[
                      'h-11 rounded-[12px] border-[1.5px] text-sm font-bold transition-colors',
                      docType === 'DNI'
                        ? 'border-brand-red-cta bg-brand-red-soft text-brand-red-deep'
                        : 'border-line bg-surface text-ink-2 hover:border-ink/40'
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
                  aria-label={docType === 'RUC'
                    ? 'Número de RUC'
                    : 'Número de DNI'}
                  aria-invalid={stepAttempted[1] && !docNumberOk
                    ? 'true'
                    : 'false'}
                  class="mt-2.5 h-12 w-full rounded-[12px] border border-line bg-surface px-4 text-base text-ink tabular-nums outline-none transition-colors placeholder:text-muted focus:border-brand-red-cta aria-[invalid=true]:border-warn"
                />
                {#if stepAttempted[1] && !docNumberOk}
                  <p class="mt-1.5 mb-0 text-[13px] font-semibold text-warn">
                    {docType === 'RUC'
                      ? 'Ingresa un RUC válido de 11 dígitos (inicia con 10 o 20).'
                      : 'Ingresa un DNI válido de 8 dígitos.'}
                  </p>
                {/if}
              </div>
            </div>

            <div class="mt-8 flex justify-end border-t border-line-soft pt-5">
              <button
                type="button"
                onclick={goNextStep}
                class="inline-flex h-12 items-center gap-2 rounded-[12px] bg-brand-red-cta px-6 text-[15px] font-bold text-white transition-colors hover:bg-brand-red-pressed"
              >
                <span>Continuar a mapa y local</span>
                <ArrowRight class="h-4 w-4" strokeWidth={2.4} />
              </button>
            </div>
          </div>
        {:else if step === 2}
          <!-- STEP 2: Interactive Peru Map + Region + District + Capacity + Internet -->
          <div>
            <h1 class="m-0 font-display text-2xl font-extrabold text-ink sm:text-3xl">
              Ubicación y capacidad de tu local
            </h1>
            <p class="mt-1.5 mb-0 text-sm text-muted">
              Selecciona tu región del Perú y toca el mapa para marcar tu
              restaurante.
            </p>

            <div class="mt-6 space-y-6">
              <!-- Interactive Leaflet Map FIRST so placing the pin immediately fills fields below -->
              <PeruMapPicker
                selectedRegion={region}
                onLocationPicked={handleMapLocation}
              />

              <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    for="region"
                    class="mb-1.5 block text-sm font-bold text-ink"
                  >
                    Región / Departamento
                  </label>
                  <select
                    id="region"
                    name="region"
                    bind:value={region}
                    aria-invalid={stepAttempted[2] && !regionOk
                      ? 'true'
                      : 'false'}
                    class="h-12 w-full rounded-[12px] border border-line bg-surface px-4 text-base text-ink outline-none transition-colors focus:border-brand-red-cta aria-[invalid=true]:border-warn"
                  >
                    <option value="" disabled>Selecciona tu región</option>
                    {#each PERU_REGIONS as item}
                      <option value={item.name}>{item.name}</option>
                    {/each}
                  </select>
                  {#if stepAttempted[2] && !regionOk}
                    <p class="mt-1.5 mb-0 text-[13px] font-semibold text-warn">
                      Selecciona tu región o toca el mapa.
                    </p>
                  {/if}
                </div>

                <div>
                  <label
                    for="district"
                    class="mb-1.5 block text-sm font-bold text-ink"
                  >
                    Distrito o ciudad
                  </label>
                  <input
                    id="district"
                    name="district"
                    type="text"
                    placeholder="Se completa desde el mapa o escríbelo"
                    bind:value={district}
                    aria-invalid={stepAttempted[2] && !districtOk
                      ? 'true'
                      : 'false'}
                    class="h-12 w-full rounded-[12px] border border-line bg-surface px-4 text-base text-ink outline-none transition-colors placeholder:text-muted focus:border-brand-red-cta aria-[invalid=true]:border-warn"
                  />
                  {#if stepAttempted[2] && !districtOk}
                    <p class="mt-1.5 mb-0 text-[13px] font-semibold text-warn">
                      Ingresa tu distrito o ciudad.
                    </p>
                  {/if}
                </div>
              </div>

              <div>
                <label
                  for="address"
                  class="mb-1.5 block text-sm font-bold text-ink"
                >
                  Dirección exacta del restaurante
                </label>
                <input
                  id="address"
                  name="address"
                  type="text"
                  autocomplete="street-address"
                  placeholder="Ej. Av. Larco 842, frente al parque"
                  bind:value={address}
                  aria-invalid={stepAttempted[2] && !addressOk
                    ? 'true'
                    : 'false'}
                  class="h-12 w-full rounded-[12px] border border-line bg-surface px-4 text-base text-ink outline-none transition-colors placeholder:text-muted focus:border-brand-red-cta aria-[invalid=true]:border-warn"
                />
                {#if stepAttempted[2] && !addressOk}
                  <p class="mt-1.5 mb-0 text-[13px] font-semibold text-warn">
                    Ingresa la dirección completa del restaurante (o marca el
                    mapa).
                  </p>
                {/if}
              </div>

              <!-- Visual Capacity Cards -->
              <div>
                <span class="mb-2 block text-sm font-bold text-ink">
                  Aforo estimado de clientes
                </span>
                <div
                  class="grid grid-cols-2 gap-2.5"
                  role="radiogroup"
                  aria-label="Aforo estimado de clientes"
                >
                  {#each CAPACITY_OPTIONS as opt (opt.value)}
                    {@const selected = capacity === opt.value}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onclick={() => (capacity = opt.value)}
                      class={[
                        'flex items-center gap-3 rounded-[12px] border-[1.5px] p-3 text-left transition-colors',
                        selected
                          ? 'border-brand-red-cta bg-brand-red-soft text-brand-red-deep'
                          : 'border-line bg-canvas/60 text-ink hover:border-ink/40'
                      ]}
                    >
                      <Users class="h-4 w-4 flex-none" strokeWidth={2.2} />
                      <div>
                        <span class="block text-sm font-bold">{opt.label}</span>
                        <span
                          class={[
                            'block text-xs',
                            selected ? 'text-brand-red-deep/85' : 'text-muted'
                          ]}
                        >
                          {opt.tag}
                        </span>
                      </div>
                    </button>
                  {/each}
                </div>
                {#if stepAttempted[2] && !capacityOk}
                  <p class="mt-1.5 mb-0 text-[13px] font-semibold text-warn">
                    Indica el aforo aproximado de tu local.
                  </p>
                {/if}
              </div>

              <!-- Internet Status -->
              <div>
                <span class="mb-2 block text-sm font-bold text-ink">
                  ¿Cuentas actualmente con internet propio en el local?
                </span>
                <div
                  class="grid grid-cols-2 gap-2.5"
                  role="radiogroup"
                  aria-label="¿Cuentas actualmente con internet propio?"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={hasInternet === 'si'}
                    onclick={() => {
                      hasInternet = 'si'
                      interesConvenioClaro = false
                    }}
                    class={[
                      'flex h-12 items-center justify-center gap-2 rounded-[12px] border-[1.5px] text-sm font-bold transition-colors',
                      hasInternet === 'si'
                        ? 'border-brand-red-cta bg-brand-red-soft text-brand-red-deep'
                        : 'border-line bg-surface text-ink-2 hover:border-ink/40'
                    ]}
                  >
                    <Wifi class="h-4 w-4" strokeWidth={2.2} />
                    <span>Sí, tengo internet</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={hasInternet === 'no'}
                    onclick={() => {
                      hasInternet = 'no'
                    }}
                    class={[
                      'flex h-12 items-center justify-center gap-2 rounded-[12px] border-[1.5px] text-sm font-bold transition-colors',
                      hasInternet === 'no'
                        ? 'border-brand-red-cta bg-brand-red-soft text-brand-red-deep'
                        : 'border-line bg-surface text-ink-2 hover:border-ink/40'
                    ]}
                  >
                    <WifiOff class="h-4 w-4" strokeWidth={2.2} />
                    <span>Aún no tengo</span>
                  </button>
                </div>

                {#if hasInternet === 'no'}
                  <div
                    class="mt-4 rounded-[14px] border-[1.5px] border-brand-red-cta/35 bg-brand-red-soft/55 p-4 sm:p-5"
                  >
                    <a
                      href="https://www.claro.com.pe/empresas/"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="flex flex-wrap items-center gap-2.5 no-underline transition-opacity hover:opacity-85"
                    >
                      <span class="inline-flex items-center rounded-[7px] bg-brand-red-cta px-2 py-1">
                        <img
                          src="/assets/logo-caja-trujillo.png"
                          alt="Caja Trujillo"
                          width="76"
                          height="26"
                          class="block h-4 w-auto"
                        />
                      </span>
                      <span class="text-xs font-extrabold text-muted">+</span>
                      <img
                        src="/assets/logo-claro.svg"
                        alt="Claro"
                        width="32"
                        height="32"
                        class="h-8 w-8 rounded-full"
                      />
                      <span class="font-display text-sm font-extrabold text-brand-red-deep underline decoration-brand-red-cta/40 sm:text-base">
                        Convenio Caja Trujillo + Claro · 10% de descuento total
                      </span>
                    </a>

                    <p class="mt-2.5 mb-0 text-[13px] leading-relaxed text-ink-2">
                      Si realizas tu nueva afiliación de servicio de internet con
                      <a
                        href="https://www.claro.com.pe/empresas/"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="font-bold text-brand-red-deep underline"
                      >Claro</a>
                      mediante este programa, obtienes un
                      <strong class="font-bold text-brand-red-deep">10% de descuento adicional en total</strong>,
                      sumado al esquema de subvención del 70% y a la entrega del
                      router con portal cautivo gestionado sin costo.
                    </p>

                    <label class="mt-3.5 flex cursor-pointer items-start gap-2.5 rounded-[10px] border border-brand-red-cta/20 bg-surface p-3">
                      <input
                        id="interesConvenioClaro"
                        type="checkbox"
                        bind:checked={interesConvenioClaro}
                        class="ct-checkbox mt-0.5"
                      />
                      <span class="text-xs leading-snug font-semibold text-ink">
                        Sí, me interesa coordinar mi alta nueva de internet con
                        el convenio Claro (+10% de descuento total).
                      </span>
                    </label>
                  </div>
                {/if}
                {#if stepAttempted[2] && !internetOk}
                  <p class="mt-1.5 mb-0 text-[13px] font-semibold text-warn">
                    Selecciona una opción para continuar.
                  </p>
                {/if}
              </div>
            </div>

            <div
              class="mt-8 flex items-center justify-between gap-3 border-t border-line-soft pt-5"
            >
              <button
                type="button"
                onclick={goPrevStep}
                class="inline-flex h-12 items-center gap-2 rounded-[12px] border border-line bg-surface px-5 text-sm font-bold text-ink transition-colors hover:border-ink"
              >
                <ArrowLeft class="h-4 w-4" strokeWidth={2.2} />
                <span>Atrás</span>
              </button>
              <button
                type="button"
                onclick={goNextStep}
                class="inline-flex h-12 items-center gap-2 rounded-[12px] bg-brand-red-cta px-6 text-[15px] font-bold text-white transition-colors hover:bg-brand-red-pressed"
              >
                <span>Continuar a contacto</span>
                <ArrowRight class="h-4 w-4" strokeWidth={2.4} />
              </button>
            </div>
          </div>
        {:else}
          <!-- STEP 3: Contact + Ley N° 29733 Consent -->
          <div>
            <h1 class="m-0 font-display text-2xl font-extrabold text-ink sm:text-3xl">
              Datos de contacto y autorización
            </h1>
            <p class="mt-1.5 mb-0 text-sm text-muted">
              Un representante de Caja Trujillo te escribirá por WhatsApp para
              coordinar la instalación.
            </p>

            <div class="mt-6 space-y-5">
              <div>
                <label
                  for="ownerName"
                  class="mb-1.5 block text-sm font-bold text-ink"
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
                  aria-invalid={stepAttempted[3] && !ownerNameOk
                    ? 'true'
                    : 'false'}
                  class="h-12 w-full rounded-[12px] border border-line bg-surface px-4 text-base text-ink outline-none transition-colors placeholder:text-muted focus:border-brand-red-cta aria-[invalid=true]:border-warn"
                />
                {#if stepAttempted[3] && !ownerNameOk}
                  <p class="mt-1.5 mb-0 text-[13px] font-semibold text-warn">
                    Ingresa tu nombre y al menos un apellido.
                  </p>
                {/if}
              </div>

              <div>
                <label
                  for="phone"
                  class="mb-1.5 block text-sm font-bold text-ink"
                >
                  Celular / WhatsApp
                </label>
                <div class="relative">
                  <span
                    class="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[15px] font-bold text-muted"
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
                    aria-invalid={stepAttempted[3] && !phoneOk
                      ? 'true'
                      : 'false'}
                    class="h-12 w-full rounded-[12px] border border-line bg-surface pr-4 pl-14 text-base text-ink tabular-nums outline-none transition-colors placeholder:text-muted focus:border-brand-red-cta aria-[invalid=true]:border-warn"
                  />
                </div>
                {#if stepAttempted[3] && !phoneOk}
                  <p class="mt-1.5 mb-0 text-[13px] font-semibold text-warn">
                    Ingresa un número de celular válido de 9 dígitos (inicia con
                    9).
                  </p>
                {/if}
              </div>

              <div>
                <label
                  for="email"
                  class="mb-1.5 block text-sm font-bold text-ink"
                >
                  Correo electrónico
                  <span class="font-normal text-muted">(opcional)</span>
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autocomplete="email"
                  placeholder="contacto@turestaurante.pe"
                  bind:value={email}
                  aria-invalid={stepAttempted[3] && !emailOk ? 'true' : 'false'}
                  class="h-12 w-full rounded-[12px] border border-line bg-surface px-4 text-base text-ink outline-none transition-colors placeholder:text-muted focus:border-brand-red-cta aria-[invalid=true]:border-warn"
                />
                {#if stepAttempted[3] && !emailOk}
                  <p class="mt-1.5 mb-0 text-[13px] font-semibold text-warn">
                    Ingresa un correo electrónico válido o déjalo vacío.
                  </p>
                {/if}
              </div>

              <!-- B2B Consent (Ley N° 29733 — unchecked by default) -->
              <div class="rounded-[14px] border border-line bg-canvas p-4">
                <label class="flex cursor-pointer items-start gap-3">
                  <input
                    id="contactAuthorized"
                    type="checkbox"
                    class="ct-checkbox mt-0.5"
                    bind:checked={contactAuthorized}
                    aria-invalid={stepAttempted[3] && !contactAuthorized
                      ? 'true'
                      : 'false'}
                  />
                  <span class="text-[13px] leading-relaxed text-ink-2">
                    Autorizo a <strong>Caja Trujillo</strong> a contactarme por teléfono,
                    WhatsApp o correo para evaluar la afiliación de mi negocio al
                    programa de Wi-Fi Aliado, conforme a la Ley N° 29733 y su
                    <a
                      href={PRIVACY_POLICY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="font-bold text-brand-red-deep underline"
                    >
                      Política de Privacidad
                    </a>.
                  </span>
                </label>
                {#if stepAttempted[3] && !contactAuthorized}
                  <p class="mt-2 mb-0 pl-[34px] text-[13px] font-semibold text-warn">
                    Marca la casilla de autorización para enviar tu postulación.
                  </p>
                {/if}
              </div>

              {#if submitError}
                <p
                  role="alert"
                  class="m-0 rounded-[12px] border border-warn/30 bg-warn-soft px-4 py-3 text-[13px] font-semibold text-warn"
                >
                  {submitError}
                </p>
              {/if}
            </div>

            <div
              class="mt-8 flex items-center justify-between gap-3 border-t border-line-soft pt-5"
            >
              <button
                type="button"
                onclick={goPrevStep}
                class="inline-flex h-12 items-center gap-2 rounded-[12px] border border-line bg-surface px-5 text-sm font-bold text-ink transition-colors hover:border-ink"
              >
                <ArrowLeft class="h-4 w-4" strokeWidth={2.2} />
                <span>Atrás</span>
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                class="inline-flex h-12 items-center gap-2 rounded-[12px] bg-brand-red-cta px-7 text-[15px] font-bold text-white transition-colors hover:bg-brand-red-pressed disabled:opacity-65"
              >
                <span>
                  {isSubmitting
                    ? 'Enviando postulación...'
                    : 'Enviar postulación'}
                </span>
              </button>
            </div>
          </div>
        {/if}
      </form>
    </div>

    <!-- Right Column: Live Summary & Guarantee Sidebar -->
    <aside class="lg:col-span-4">
      <div class="sticky top-6 space-y-4">
        <div class="rounded-[16px] border border-line bg-surface p-5">
          <h2 class="m-0 font-display text-lg font-extrabold text-ink">
            Resumen de tu local
          </h2>

          <dl class="mt-4 mb-0 space-y-3 text-sm">
            <div class="flex items-start gap-2.5">
              <Store class="mt-0.5 h-4 w-4 flex-none text-brand-red-deep" />
              <div>
                <dt class="text-xs text-muted">Restaurante y rubro</dt>
                <dd class="m-0 font-bold text-ink">
                  {businessName.trim() || 'Pendiente de completar'}
                  {#if category}
                    <span class="block text-xs font-medium text-muted">
                      {category}
                    </span>
                  {/if}
                </dd>
              </div>
            </div>

            <div class="flex items-start gap-2.5">
              <MapPin class="mt-0.5 h-4 w-4 flex-none text-brand-red-deep" />
              <div>
                <dt class="text-xs text-muted">Ubicación en Perú</dt>
                <dd class="m-0 font-bold text-ink">
                  {district.trim() && region
                    ? `${district.trim()}, ${region}`
                    : region || 'Sin ubicación seleccionada'}
                  {#if address.trim()}
                    <span class="block text-xs font-medium text-muted">
                      {address.trim()}
                    </span>
                  {/if}
                </dd>
              </div>
            </div>

            <div class="flex items-start gap-2.5">
              <Phone class="mt-0.5 h-4 w-4 flex-none text-brand-red-deep" />
              <div>
                <dt class="text-xs text-muted">Contacto</dt>
                <dd class="m-0 font-bold text-ink tabular-nums">
                  {phone ? `+51 ${phone}` : 'Por ingresar en el paso 3'}
                </dd>
              </div>
            </div>
          </dl>
        </div>

        <div
          class="rounded-[16px] border border-brand-red-cta/20 bg-brand-red-soft/65 p-5 text-ink"
        >
          <div class="flex items-center gap-2 text-brand-red-deep">
            <ShieldCheck class="h-5 w-5" strokeWidth={2.3} />
            <span class="font-display text-base font-extrabold">
              Apoyo 70% y red separada
            </span>
          </div>
          <p class="mt-2.5 mb-0 text-[13px] leading-relaxed text-ink-2">
            Conservas tu operador actual con un módem adicional que protege tu
            POS y tu clave privada.
          </p>
          <ul class="mt-3.5 mb-0 list-none space-y-2 p-0 text-xs font-medium text-ink-2">
            <li class="flex items-start gap-2">
              <Check class="mt-0.5 h-3.5 w-3.5 flex-none text-brand-red-deep" strokeWidth={2.8} />
              <span>Subvención mensual del 70% directo en tu cuenta Caja Trujillo.</span>
            </li>
            <li class="flex items-start gap-2">
              <Check class="mt-0.5 h-3.5 w-3.5 flex-none text-brand-red-deep" strokeWidth={2.8} />
              <span>Sin internet: convenio Claro con 10% de descuento total adicional.</span>
            </li>
            <li class="flex items-start gap-2">
              <Check class="mt-0.5 h-3.5 w-3.5 flex-none text-brand-red-deep" strokeWidth={2.8} />
              <span>Mejor tasa en ahorro pasivo / DPF a partir de los 6 meses (+0.5%).</span>
            </li>
            <li class="flex items-start gap-2">
              <Check class="mt-0.5 h-3.5 w-3.5 flex-none text-brand-red-deep" strokeWidth={2.8} />
              <span>Cobertura verificada ≤ 2h desde agencia y Ley N° 29733.</span>
            </li>
          </ul>
        </div>
      </div>
    </aside>
  </div>
{/if}
