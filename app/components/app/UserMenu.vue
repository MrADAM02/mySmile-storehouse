<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

const props = withDefaults(defineProps<{ collapsed?: boolean, compact?: boolean }>(), { collapsed: false, compact: false })

const { t } = useI18n()
const { ln } = useLocalized()
const session = useSessionStore()
const colorMode = useColorMode()
const { locale, set: setLocale } = useAppLocale()
const { signInAs, signOut, resetDemoData } = useAuthActions()

const { data: options } = useAsyncData('login-options', () => authService.getLoginOptions())

const user = computed(() => session.user)
const subtitle = computed(() => {
  if (!user.value) return ''
  return user.value.specialty ? t(`specialty.${user.value.specialty}`) : t(`roles.${user.value.role}`)
})

const switchTo = (id: string) => () => {
  if (id !== user.value?.id) signInAs(id, { switching: true })
}

const items = computed<DropdownMenuItem[][]>(() => {
  const o = options.value
  const roleItems: DropdownMenuItem[][] = o
    ? [
        [
          { label: ln(o.owner), description: t('roles.owner'), icon: 'i-lucide-crown', type: 'checkbox', checked: user.value?.id === o.owner.id, onSelect: switchTo(o.owner.id) },
          { label: ln(o.storekeeper), description: t('roles.storekeeper'), icon: 'i-lucide-warehouse', type: 'checkbox', checked: user.value?.id === o.storekeeper.id, onSelect: switchTo(o.storekeeper.id) },
        ],
        [
          { type: 'label', label: t('userMenu.dentists') },
          ...o.dentists.map(d => ({
            label: ln(d),
            description: d.specialty ? t(`specialty.${d.specialty}`) : undefined,
            type: 'checkbox' as const,
            checked: user.value?.id === d.id,
            onSelect: switchTo(d.id),
          })),
        ],
      ]
    : []

  return [
    [{ type: 'label', label: ln(user.value), description: subtitle.value }],
    [
      { label: t('userMenu.switchRole'), icon: 'i-lucide-repeat', children: roleItems },
      {
        label: t('userMenu.language'),
        icon: 'i-lucide-languages',
        children: [[
          { label: 'العربية', type: 'checkbox', checked: locale.value === 'ar', onSelect: () => setLocale('ar') },
          { label: 'English', type: 'checkbox', checked: locale.value === 'en', onSelect: () => setLocale('en') },
        ]],
      },
      {
        label: t('userMenu.theme'),
        icon: 'i-lucide-sun-moon',
        children: [[
          { label: t('userMenu.light'), icon: 'i-lucide-sun', type: 'checkbox', checked: colorMode.preference === 'light', onSelect: () => { colorMode.preference = 'light' } },
          { label: t('userMenu.dark'), icon: 'i-lucide-moon', type: 'checkbox', checked: colorMode.preference === 'dark', onSelect: () => { colorMode.preference = 'dark' } },
          { label: t('userMenu.system'), icon: 'i-lucide-monitor', type: 'checkbox', checked: colorMode.preference === 'system', onSelect: () => { colorMode.preference = 'system' } },
        ]],
      },
    ],
    [
      { label: t('userMenu.settings'), icon: 'i-lucide-settings', to: '/settings' },
      { label: t('userMenu.resetDemo'), icon: 'i-lucide-rotate-ccw', onSelect: () => resetDemoData() },
    ],
    [{ label: t('userMenu.signOut'), icon: 'i-lucide-log-out', color: 'error', onSelect: () => signOut() }],
  ]
})
</script>

<template>
  <UDropdownMenu
    :items="items"
    :content="{ align: props.compact ? 'end' : 'center', collisionPadding: 12 }"
    :ui="{ content: props.compact ? 'w-64' : (props.collapsed ? 'w-64' : 'w-(--reka-dropdown-menu-trigger-width) min-w-60'), itemDescription: 'text-xs' }"
  >
    <UButton
      v-if="props.compact"
      color="neutral"
      variant="ghost"
      square
      :aria-label="ln(user)"
    >
      <UserAvatar :user="user" size="xs" />
    </UButton>
    <UButton
      v-else
      color="neutral"
      variant="ghost"
      block
      :square="props.collapsed"
      class="data-[state=open]:bg-elevated"
      :ui="{ trailingIcon: 'text-dimmed' }"
      :trailing-icon="props.collapsed ? undefined : 'i-lucide-chevrons-up-down'"
    >
      <UserAvatar :user="user" size="sm" />
      <span v-if="!props.collapsed" class="min-w-0 flex-1 text-start">
        <span class="block truncate text-sm font-medium text-highlighted">{{ ln(user) }}</span>
        <span class="block truncate text-xs text-muted">{{ subtitle }}</span>
      </span>
    </UButton>
  </UDropdownMenu>
</template>
