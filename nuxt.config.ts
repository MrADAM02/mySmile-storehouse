// https://nuxt.com/docs/api/configuration/nuxt-config
import { minimal2023Preset } from '@vite-pwa/assets-generator/config'

/** Brand navy: sidebar, dark login, PWA theme colour, icon backgrounds. */
const NAVY = '#00305A'

/**
 * Public site address, used for the absolute link-preview URLs (WhatsApp, Telegram, X need them).
 * Override at build time with SITE_URL when moving to a custom domain.
 */
const SITE_URL = (process.env.SITE_URL ?? 'https://ebtisamaty-storehouse.ahmadon212.workers.dev').replace(/\/$/, '')
const SHARE_TITLE = 'ابتسامتي | Ebtisamaty — مستودع العيادة'
const SHARE_DESCRIPTION = 'مستودع مجمع ابتسامتي لطب الأسنان: المواد والطلبات والأجهزة والمشتريات · Ebtisamaty Dental Complex clinic storehouse'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',

  // Frontend-only demo: all data lives in localStorage, so render as an SPA.
  // `nuxt generate` emits a static shell (index.html + 200.html) for Cloudflare Pages / Netlify.
  ssr: false,

  // Opt-in (NUXT_DEVTOOLS=true pnpm dev): its floating launcher overflows the page horizontally in RTL.
  devtools: { enabled: process.env.NUXT_DEVTOOLS === 'true' },

  devServer: { port: 3050 },

  modules: [
    '@nuxt/ui',
    '@nuxtjs/i18n',
    '@pinia/nuxt',
    'pinia-plugin-persistedstate/nuxt',
    '@vite-pwa/nuxt',
  ],

  css: ['~/assets/css/main.css'],

  // Folders under components/ are for organisation only: `common/StatusBadge.vue` → <StatusBadge>.
  components: [{ path: '~/components', pathPrefix: false }],

  typescript: {
    strict: true,
  },

  // Services are the only sanctioned data layer → auto-import them.
  // `app/mocks/**` is intentionally NOT auto-imported so pages can't reach mock data by accident.
  imports: {
    dirs: ['services/*.service.ts'],
  },

  app: {
    head: {
      // Arabic is the default — avoid an LTR flash before the app mounts.
      htmlAttrs: { lang: 'ar-SA', dir: 'rtl' },
      title: 'ابتسامتي | Ebtisamaty',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'مستودع مجمع ابتسامتي لطب الأسنان — Ebtisamaty Dental Complex storehouse' },
        { name: 'theme-color', content: NAVY },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        // Demo with sample data: keep it out of search results (link previews still work).
        { name: 'robots', content: 'noindex, nofollow' },
        // Link previews (WhatsApp, Telegram, Slack, X…). Static in the shell: crawlers don't run JS.
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'ابتسامتي | Ebtisamaty' },
        { property: 'og:title', content: SHARE_TITLE },
        { property: 'og:description', content: SHARE_DESCRIPTION },
        { property: 'og:url', content: `${SITE_URL}/` },
        { property: 'og:image', content: `${SITE_URL}/og-image.png` },
        { property: 'og:image:type', content: 'image/png' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:alt', content: 'شعار ابتسامتي — Ebtisamaty Dental Complex' },
        { property: 'og:locale', content: 'ar_SA' },
        { property: 'og:locale:alternate', content: 'en_US' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: SHARE_TITLE },
        { name: 'twitter:description', content: SHARE_DESCRIPTION },
        { name: 'twitter:image', content: `${SITE_URL}/og-image.png` },
      ],
      // Static in the SPA shell so the PWA is installable before any JS runs.
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', href: '/brand/logo-icon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon-180x180.png' },
      ],
    },
  },

  ui: {
    theme: {
      colors: ['primary', 'secondary', 'success', 'info', 'warning', 'error', 'neutral'],
    },
  },

  icon: {
    // Bundle every icon referenced in app code so the PWA works offline.
    clientBundle: {
      scan: { globInclude: ['app/**/*.{vue,ts}'] },
      sizeLimitKb: 512,
    },
  },

  fonts: {
    families: [
      { name: 'IBM Plex Sans Arabic', provider: 'google', weights: [400, 500, 600, 700] },
      { name: 'Inter', provider: 'google', weights: [400, 500, 600, 700] },
    ],
  },

  i18n: {
    defaultLocale: 'ar',
    strategy: 'no_prefix',
    // Locale is persisted by our settings store (Arabic stays the default regardless of browser language).
    detectBrowserLanguage: false,
    locales: [
      { code: 'ar', language: 'ar-SA', dir: 'rtl', name: 'العربية', file: 'ar.json' },
      { code: 'en', language: 'en-US', dir: 'ltr', name: 'English', file: 'en.json' },
    ],
  },

  piniaPluginPersistedstate: {
    storage: 'localStorage',
    key: 'ebtisamaty:%id',
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'Ebtisamaty',
      short_name: 'ابتسامتي',
      description: 'مجمع ابتسامتي لطب الأسنان — مستودع العيادة · Ebtisamaty Dental Complex storehouse',
      lang: 'ar',
      dir: 'rtl',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      theme_color: NAVY,
      background_color: '#ffffff',
    },
    pwaAssets: {
      image: 'public/brand/logo-icon.svg',
      // Maskable and Apple icons get a full-bleed navy background (no white/black corners
      // around the rounded square); transparent icons and favicon.ico stay as drawn.
      preset: {
        ...minimal2023Preset,
        maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: NAVY } },
        apple: { ...minimal2023Preset.apple, resizeOptions: { background: NAVY } },
      },
    },
    generateSW: {
      navigateFallback: '/',
      // Manifest + icons are added by the plugin itself.
      globPatterns: ['**/*.{js,css,html,svg,ico,woff,woff2}'],
    },
    client: {
      installPrompt: true,
    },
    devOptions: {
      enabled: false,
      type: 'module',
    },
  },
})
