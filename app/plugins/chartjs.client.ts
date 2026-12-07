import { BarController, BarElement, CategoryScale, Chart, LinearScale, Tooltip } from 'chart.js'

/** Register only the Chart.js pieces the app uses (keeps the bundle small). */
export default defineNuxtPlugin(() => {
  Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip)
})
