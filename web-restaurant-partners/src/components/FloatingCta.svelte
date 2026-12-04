<script lang="ts">
  import { ArrowRight, Wifi } from 'lucide-svelte'
  import { onMount } from 'svelte'

  interface Props {
    href?: string
    label?: string
    sentinelId?: string
  }

  let {
    href = '/afiliacion',
    label = 'Afiliar mi local',
    sentinelId = 'hero-cta-sentinel'
  }: Props = $props()

  let visible = $state(false)

  onMount(() => {
    const sentinel = document.getElementById(sentinelId)
    if (!sentinel) {
      visible = true
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        visible = !entry.isIntersecting
      },
      { threshold: 0.05 }
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  })
</script>

<div
  class={[
    'fixed right-4 bottom-5 z-50 transition-all duration-300 ease-out sm:right-7 sm:bottom-7',
    visible
      ? 'pointer-events-auto translate-y-0 opacity-100'
      : 'pointer-events-none translate-y-4 opacity-0'
  ]}
  aria-hidden={!visible}
>
  <a
    {href}
    tabindex={visible ? 0 : -1}
    class="group inline-flex items-center gap-2.5 rounded-full bg-brand-red-cta px-6 py-3.5 text-sm font-bold text-white no-underline shadow-[0_14px_34px_rgba(28,22,21,0.3)] transition-colors hover:bg-brand-red-pressed sm:text-[15px]"
  >
    <Wifi class="h-4 w-4 text-brand-gold" strokeWidth={2.4} />
    <span>{label}</span>
    <ArrowRight
      class="h-4 w-4 transition-transform duration-150 ease-out group-hover:translate-x-0.5"
      strokeWidth={2.4}
    />
  </a>
</div>
