<script setup lang="ts">
import type { User } from '~/types'

const props = withDefaults(defineProps<{ user: User | null | undefined, size?: 'xs' | 'sm' | 'md' | 'lg' }>(), { size: 'sm' })
const { ln } = useLocalized()
const roleTone: Record<User['role'], string> = {
  owner: 'bg-secondary/15 text-secondary',
  storekeeper: 'bg-primary/15 text-primary',
  dentist: 'bg-info/15 text-info',
}
</script>

<template>
  <UAvatar
    :text="props.user ? initialsOf(ln(props.user)) : '?'"
    :alt="ln(props.user)"
    :size="props.size"
    :ui="{ root: props.user ? roleTone[props.user.role] : '', fallback: 'font-semibold text-inherit' }"
  />
</template>
