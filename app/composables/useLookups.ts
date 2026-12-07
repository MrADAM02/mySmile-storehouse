import type { Id, Item, ItemCategory, User } from '~/types'

/**
 * Small reference data (users, items, categories) cached across pages so lists can show names
 * for the ids in DTOs. Refreshed by `refreshNuxtData()` (e.g. after a demo reset).
 */
export function useLookups() {
  const cached = (key: string, nuxtApp: ReturnType<typeof useNuxtApp>, ctx: { cause: string }) =>
    ctx.cause === 'refresh:manual' || ctx.cause === 'refresh:hook' ? undefined : nuxtApp.payload.data[key]

  const users = useAsyncData('lookup:users', () => authService.getUsers(), { default: () => [] as User[], getCachedData: cached })
  const items = useAsyncData('lookup:items', () => itemsService.getItems(), { default: () => [] as Item[], getCachedData: cached })
  const categories = useAsyncData('lookup:categories', () => itemsService.getCategories(), { default: () => [] as ItemCategory[], getCachedData: cached })

  const userMap = computed(() => new Map(users.data.value.map(u => [u.id, u])))
  const itemMap = computed(() => new Map(items.data.value.map(i => [i.id, i])))
  const categoryMap = computed(() => new Map(categories.data.value.map(c => [c.id, c])))

  return {
    users: users.data,
    items: items.data,
    categories: categories.data,
    dentists: computed(() => users.data.value.filter(u => u.role === 'dentist')),
    pending: computed(() => users.pending.value || items.pending.value || categories.pending.value),
    user: (id: Id | null | undefined) => (id ? userMap.value.get(id) : undefined),
    item: (id: Id | null | undefined) => (id ? itemMap.value.get(id) : undefined),
    category: (id: Id | null | undefined) => (id ? categoryMap.value.get(id) : undefined),
  }
}
