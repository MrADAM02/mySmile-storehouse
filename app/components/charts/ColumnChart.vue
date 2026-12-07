<script setup lang="ts">
import type { ChartData, ChartOptions } from 'chart.js'
import { Bar } from 'vue-chartjs'

/**
 * Single-series column chart (one hue, no legend — the card title names the series).
 * Columns ≤ 24px, 4px rounded data-end, hairline grid, value-first tooltip, RTL-aware.
 * An optional `partialIndex` column (e.g. month-to-date) is drawn lighter and flagged in the tooltip.
 */
const props = defineProps<{
  labels: string[]
  values: number[]
  /** Formats values for the axis and tooltip. */
  format: (n: number) => string
  /** Compact formatter for axis ticks (defaults to `format`). */
  formatTick?: (n: number) => string
  /** Accessible name of the chart. */
  label: string
  partialIndex?: number
  partialNote?: string
  height?: number
}>()

const { locale } = useI18n()
const colorMode = useColorMode()
const isRtl = computed(() => locale.value === 'ar')

// Theme tokens are read at render time so light/dark both come from the design system.
// Nuxt UI tokens are oklch()/var() chains; resolve them to plain rgb through a 1×1 canvas for Chart.js.
type Rgb = [number, number, number]
const theme = ref({ primary: [20, 184, 166] as Rgb, grid: [226, 232, 240] as Rgb, text: [100, 116, 139] as Rgb, surface: [255, 255, 255] as Rgb, font: 'sans-serif' })
const rgb = (c: Rgb, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`

function resolveToken(name: string, fallback: Rgb): Rgb {
  const probe = document.createElement('span')
  probe.style.color = `var(${name})`
  document.body.appendChild(probe)
  const css = getComputedStyle(probe).color
  probe.remove()
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!ctx || !css) return fallback
  ctx.fillStyle = css
  ctx.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0, a = 0] = ctx.getImageData(0, 0, 1, 1).data
  return a === 0 ? fallback : [r, g, b]
}
function readTheme() {
  const t = theme.value
  theme.value = {
    primary: resolveToken('--ui-primary', t.primary),
    grid: resolveToken('--ui-border', t.grid),
    text: resolveToken('--ui-text-muted', t.text),
    surface: resolveToken('--ui-bg', t.surface),
    font: getComputedStyle(document.body).fontFamily || 'sans-serif',
  }
}
onMounted(readTheme)
watch([() => colorMode.value, locale], () => nextTick(readTheme))

const data = computed<ChartData<'bar'>>(() => ({
  labels: props.labels,
  datasets: [{
    data: props.values,
    backgroundColor: props.values.map((_, i) => rgb(theme.value.primary, i === props.partialIndex ? 0.45 : 1)),
    hoverBackgroundColor: props.values.map((_, i) => rgb(theme.value.primary, i === props.partialIndex ? 0.6 : 0.8)),
    borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
    borderSkipped: 'start',
    maxBarThickness: 24,
    categoryPercentage: 0.7,
    barPercentage: 0.9,
  }],
}))

const options = computed<ChartOptions<'bar'>>(() => ({
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 300 },
  locale: locale.value === 'ar' ? 'ar-SA' : 'en-GB',
  interaction: { mode: 'index', intersect: false },
  font: { family: theme.value.font },
  plugins: {
    legend: { display: false },
    tooltip: {
      rtl: isRtl.value,
      textDirection: isRtl.value ? 'rtl' : 'ltr',
      displayColors: false,
      backgroundColor: rgb(theme.value.surface),
      titleColor: rgb(theme.value.text),
      bodyColor: rgb(theme.value.text),
      borderColor: rgb(theme.value.grid),
      borderWidth: 1,
      padding: 10,
      titleFont: { family: theme.value.font, weight: 'normal', size: 12 },
      bodyFont: { family: theme.value.font, weight: 'bold', size: 14 },
      callbacks: {
        title: items => items[0]?.label ?? '',
        label: item => props.format(Number(item.raw)),
        afterLabel: item => (item.dataIndex === props.partialIndex && props.partialNote ? props.partialNote : ''),
      },
    },
  },
  scales: {
    x: {
      reverse: isRtl.value,
      grid: { display: false },
      border: { color: rgb(theme.value.grid) },
      ticks: { color: rgb(theme.value.text), font: { family: theme.value.font, size: 12 } },
    },
    y: {
      position: isRtl.value ? 'right' : 'left',
      beginAtZero: true,
      grid: { color: rgb(theme.value.grid), lineWidth: 1 },
      border: { display: false },
      ticks: { color: rgb(theme.value.text), font: { family: theme.value.font, size: 11 }, maxTicksLimit: 5, callback: v => (props.formatTick ?? props.format)(Number(v)) },
    },
  },
}))
</script>

<template>
  <div :style="{ height: `${props.height ?? 240}px` }" role="img" :aria-label="props.label">
    <Bar :data="data" :options="options" />
  </div>
</template>
