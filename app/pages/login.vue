<script setup lang="ts">
import type { User } from '~/types'

definePageMeta({ layout: 'auth' })

const { t } = useI18n()
const { ln } = useLocalized()
const { busy, signInAs } = useAuthActions()
useHead({ title: () => t('login.title') })

const { data: options, status } = useAsyncData('login-options', () => authService.getLoginOptions())

const dentistId = ref<string | undefined>()
const dentistItems = computed(() =>
  (options.value?.dentists ?? []).map((d: User) => ({
    label: ln(d),
    value: d.id,
    description: d.specialty ? t(`specialty.${d.specialty}`) : undefined,
  })))

const pendingId = ref<string | null>(null)
async function go(id: string | undefined) {
  if (!id) return
  pendingId.value = id
  await signInAs(id)
  pendingId.value = null
}
</script>

<template>
  <div class="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 py-6 sm:py-10">
    <header class="on-navy-dark flex items-center justify-end gap-1">
      <LocaleToggle />
      <UColorModeButton />
    </header>

    <main class="flex flex-1 flex-col justify-center py-6 sm:py-10">
      <div class="on-navy-dark mb-8 flex flex-col items-center text-center sm:mb-10">
        <AppLogo variant="full" />
        <p class="mt-3 text-lg font-medium text-mist-700 sm:text-xl dark:text-mist-300">
          {{ t('app.slogan') }}
        </p>
        <h1 class="mt-8 text-2xl font-bold text-highlighted sm:mt-10 sm:text-3xl">
          {{ t('login.signInAs') }}
        </h1>
        <p class="mt-2 text-muted">
          {{ t('login.subtitle') }}
        </p>
      </div>

      <div v-if="status === 'pending' && !options" class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <USkeleton v-for="n in 3" :key="n" class="h-56 rounded-xl" />
      </div>

      <div v-else-if="options" class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <!-- Owner -->
        <UCard class="flex flex-col" :ui="{ body: 'flex flex-1 flex-col gap-4' }">
          <div class="flex items-center gap-3">
            <div class="flex size-11 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
              <UIcon name="i-lucide-crown" class="size-6" />
            </div>
            <div class="min-w-0">
              <p class="font-semibold text-highlighted">
                {{ t('roles.owner') }}
              </p>
              <p class="truncate text-sm text-muted">
                {{ ln(options.owner) }}
              </p>
            </div>
          </div>
          <p class="flex-1 text-sm text-toned">
            {{ t('login.ownerDesc') }}
          </p>
          <UButton
            block
            size="lg"
            color="secondary"
            :label="t('login.signIn')"
            :loading="busy && pendingId === options.owner.id"
            :disabled="busy"
            @click="go(options.owner.id)"
          />
        </UCard>

        <!-- Storekeeper -->
        <UCard class="flex flex-col" :ui="{ body: 'flex flex-1 flex-col gap-4' }">
          <div class="flex items-center gap-3">
            <div class="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <UIcon name="i-lucide-warehouse" class="size-6" />
            </div>
            <div class="min-w-0">
              <p class="font-semibold text-highlighted">
                {{ t('roles.storekeeper') }}
              </p>
              <p class="truncate text-sm text-muted">
                {{ ln(options.storekeeper) }}
              </p>
            </div>
          </div>
          <p class="flex-1 text-sm text-toned">
            {{ t('login.storekeeperDesc') }}
          </p>
          <UButton
            block
            size="lg"
            :label="t('login.signIn')"
            :loading="busy && pendingId === options.storekeeper.id"
            :disabled="busy"
            @click="go(options.storekeeper.id)"
          />
        </UCard>

        <!-- Dentist -->
        <UCard class="flex flex-col" :ui="{ body: 'flex flex-1 flex-col gap-4' }">
          <div class="flex items-center gap-3">
            <div class="flex size-11 items-center justify-center rounded-xl bg-navy-900/10 text-navy-900 dark:bg-white/10 dark:text-white">
              <UIcon name="i-lucide-smile" class="size-6" />
            </div>
            <div class="min-w-0">
              <p class="font-semibold text-highlighted">
                {{ t('roles.dentist') }}
              </p>
              <p class="truncate text-sm text-muted">
                {{ t('login.dentistDesc') }}
              </p>
            </div>
          </div>
          <USelectMenu
            v-model="dentistId"
            :items="dentistItems"
            value-key="value"
            :placeholder="t('login.chooseDentist')"
            :search-input="{ placeholder: t('common.searchPlaceholder') }"
            size="lg"
            class="w-full flex-1"
            :ui="{ itemDescription: 'text-xs' }"
          />
          <UButton
            block
            size="lg"
            color="neutral"
            :label="t('login.signIn')"
            :loading="busy && pendingId === dentistId"
            :disabled="busy || !dentistId"
            @click="go(dentistId)"
          />
        </UCard>
      </div>

      <p class="on-navy-dark mt-8 flex items-center justify-center gap-2 text-center text-xs text-dimmed">
        <UIcon name="i-lucide-info" class="size-4 shrink-0" />
        {{ t('login.demoNote') }}
      </p>
    </main>
  </div>
</template>
