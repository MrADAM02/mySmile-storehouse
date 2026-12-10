<script setup lang="ts">
import { CLINIC } from '~/utils/clinic'

/**
 * A4 document frame for printing / "Save as PDF": a screen-only toolbar, then a white sheet with
 * the clinic header, the document title in both languages, the body slot and a printed-on footer.
 * The sheet uses fixed light colours (not theme tokens) so it prints the same in dark mode.
 */
const props = defineProps<{
  /** Title in the current language and in the other one, e.g. "إذن صرف مواد" + "Material issue slip". */
  title: string
  altTitle: string
  number?: string
  date?: string
  back: string
  /** Big diagonal stamp, e.g. "Draft — not approved". */
  watermark?: string
  /** False while loading: printing is disabled. */
  ready: boolean
}>()

const { t, locale } = useI18n()
const fmt = useFormat()

const ar = computed(() => locale.value === 'ar')
/** A letterhead segment: plain text in the page's direction, or a left-to-right value (phone, e-mail, numbers) with an optional label. */
interface LetterheadPart { text?: string, label?: string, value?: string }
const clinicLines = computed(() => ([
  [{ text: ar.value ? CLINIC.addressAr : CLINIC.addressEn }],
  [{ value: CLINIC.phone }, { value: CLINIC.email }],
  [{ label: t('print.vatNo'), value: CLINIC.vatNumber }, { label: t('print.crNo'), value: CLINIC.crNumber }],
] as LetterheadPart[][])
  .map(line => line.filter(part => part.text || part.value))
  .filter(line => line.length > 0))

const printedAt = ref(fmt.dateTime(new Date()))
function print() {
  printedAt.value = fmt.dateTime(new Date())
  nextTick(() => window.print())
}

useHead({ title: computed(() => [props.title, props.number].filter(Boolean).join(' ')) })
</script>

<template>
  <div>
    <header class="sticky top-0 z-10 border-b border-default bg-default/95 backdrop-blur print:hidden">
      <div class="mx-auto flex max-w-[210mm] items-center gap-2 px-3 py-2">
        <UButton :to="props.back" color="neutral" variant="ghost" icon="i-lucide-arrow-left" :label="t('common.back')" :ui="{ label: 'hidden sm:inline' }" />
        <p class="min-w-0 flex-1 truncate text-sm font-medium text-highlighted">
          {{ props.title }}<span v-if="props.number" class="ltr-nums ms-2 text-muted">{{ props.number }}</span>
        </p>
        <LocaleToggle />
        <UButton icon="i-lucide-printer" :label="t('print.print')" :disabled="!props.ready" @click="print" />
      </div>
    </header>

    <p class="mx-auto max-w-[210mm] px-4 pt-3 text-xs text-muted print:hidden">
      <UIcon name="i-lucide-info" class="me-1 inline size-3.5 align-[-2px]" />{{ t('print.hint') }}
    </p>

    <slot name="state" />

    <article
      v-if="props.ready"
      class="print-sheet relative mx-auto my-3 w-full max-w-[210mm] bg-white px-5 py-6 text-[13px] leading-relaxed text-gray-900 shadow-lg ring-1 ring-black/5 sm:my-5 sm:min-h-[297mm] sm:px-[12mm] sm:py-[12mm] print:m-0 print:min-h-0 print:max-w-none print:p-0 print:shadow-none print:ring-0"
    >
      <div v-if="props.watermark" class="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden" aria-hidden="true">
        <span class="-rotate-[28deg] whitespace-nowrap text-5xl font-black tracking-wide text-red-600/15 sm:text-7xl">{{ props.watermark }}</span>
      </div>

      <!-- Header -->
      <div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 border-b-2 border-navy-900 pb-4 sm:flex-nowrap print:flex-nowrap">
        <div class="flex min-w-0 flex-1 items-center gap-3">
          <img src="/brand/logo-wordmark.svg" alt="" class="h-11 w-auto shrink-0">
          <div class="min-w-0 border-s border-gray-200 ps-3">
            <p class="font-semibold text-navy-900">
              {{ ar ? CLINIC.nameAr : CLINIC.nameEn }}
            </p>
            <p class="text-xs text-gray-500">
              {{ ar ? CLINIC.nameEn : CLINIC.nameAr }}
            </p>
            <p v-for="(line, i) in clinicLines" :key="i" class="text-[11px] leading-snug text-gray-500">
              <template v-for="(part, j) in line" :key="j">
                <span v-if="j > 0"> · </span>
                <template v-if="part.text">{{ part.text }}</template>
                <template v-else>
                  <span v-if="part.label" class="me-1">{{ part.label }}</span><bdi dir="ltr" class="ltr-nums">{{ part.value }}</bdi>
                </template>
              </template>
            </p>
          </div>
        </div>
        <div class="shrink-0 text-end">
          <h1 class="text-xl font-bold text-navy-900">
            {{ props.title }}
          </h1>
          <p class="text-xs text-gray-500">
            {{ props.altTitle }}
          </p>
          <p v-if="props.number" class="mt-1 text-sm">
            <span class="text-gray-500 me-1">{{ t('print.number') }}</span>
            <bdi class="ltr-nums font-semibold">{{ props.number }}</bdi>
          </p>
          <p v-if="props.date" class="text-sm">
            <span class="text-gray-500">{{ t('print.date') }}</span>
            <span class="ms-1">{{ props.date }}</span>
          </p>
        </div>
      </div>

      <div class="relative mt-5 space-y-5">
        <slot />
      </div>

      <p class="mt-10 border-t border-gray-200 pt-2 text-[10px] text-gray-400">
        {{ t('print.generated', { date: printedAt }) }}
      </p>
    </article>
  </div>
</template>
