// https://nuxt.com/docs/api/configuration/nuxt-config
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
      title: 'ابتسامتي | mySmile',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'description', content: 'mySmile dental clinic storehouse' },
        { name: 'theme-color', content: '#0d9488' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
      ],
      // Static in the SPA shell so the PWA is installable before any JS runs.
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', href: '/logo.svg', type: 'image/svg+xml' },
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
    key: 'mysmile:%id',
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'ابتسامتي | mySmile Storehouse',
      short_name: 'mySmile',
      description: 'مستودع عيادة ابتسامتي لطب الأسنان — mySmile dental storehouse',
      lang: 'ar',
      dir: 'rtl',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      theme_color: '#0d9488',
      background_color: '#ffffff',
    },
    pwaAssets: {
      image: 'public/logo.svg',
      preset: 'minimal-2023',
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
