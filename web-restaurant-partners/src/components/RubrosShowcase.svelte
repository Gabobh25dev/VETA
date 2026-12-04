<script lang="ts">
  import {
    BUSINESS_CATEGORIES_META,
    type CategoryIconKey
  } from '@/constants/partners'
  import {
    ArrowUpRight,
    Coffee,
    Croissant,
    CupSoda,
    Fish,
    Flame,
    Soup,
    Store,
    Utensils
  } from 'lucide-svelte'

  const iconComponents: Record<CategoryIconKey, typeof Utensils> = {
    utensils: Utensils,
    flame: Flame,
    fish: Fish,
    'cup-soda': CupSoda,
    coffee: Coffee,
    soup: Soup,
    croissant: Croissant,
    store: Store
  }
</script>

<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
  {#each BUSINESS_CATEGORIES_META as item (item.value)}
    {@const Icon = iconComponents[item.icon]}
    <a
      href={`/afiliacion?rubro=${encodeURIComponent(item.value)}`}
      class="group flex items-start justify-between gap-4 rounded-[16px] border border-line bg-surface p-5 text-ink no-underline transition-colors hover:border-brand-red-cta hover:bg-brand-red-soft/35"
    >
      <div class="flex items-start gap-3.5">
        <span
          class="flex h-11 w-11 flex-none items-center justify-center rounded-[12px] bg-surface-warm text-brand-red-deep transition-colors group-hover:bg-brand-red-cta group-hover:text-white"
          aria-hidden="true"
        >
          <Icon class="h-5 w-5" strokeWidth={2.1} />
        </span>
        <div>
          <span class="block font-display text-base font-extrabold text-ink">
            {item.shortLabel}
          </span>
          <span class="mt-0.5 block text-xs text-muted">
            {item.hint}
          </span>
        </div>
      </div>

      <ArrowUpRight
        class="mt-1 h-4 w-4 flex-none text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-red-deep"
        strokeWidth={2.2}
      />
    </a>
  {/each}
</div>
