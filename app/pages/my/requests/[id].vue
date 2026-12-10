<script setup lang="ts">
definePageMeta({ roles: ['dentist'] })

const route = useRoute()
const id = String(route.params.id)
const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const notify = useNotify()
const confirm = useConfirm()
const lookups = useLookups()

const { data: req, status, error, refresh } = useAsyncData(`my-request:${id}`, () => issuesService.getIssueRequestById(id))

interface Step { title: string, time?: string, detail?: string, icon: string, tone: 'done' | 'current' | 'upcoming' | 'error' | 'muted' }

// Status timeline: submitted → storehouse decision → (issued).
const steps = computed<Step[]>(() => {
  const r = req.value
  if (!r) return []
  const handler = ln(lookups.user(r.handledBy))
  const list: Step[] = [{ title: t('myRequests.steps.submitted'), time: fmt.dateTime(r.requestedAt), icon: 'i-lucide-send', tone: 'done' }]
  switch (r.status) {
    case 'pending':
      list.push({ title: t('myRequests.steps.waiting'), detail: t('myRequests.steps.waitingDesc'), icon: 'i-lucide-clock', tone: 'current' })
      list.push({ title: t('myRequests.steps.issued'), icon: 'i-lucide-package-check', tone: 'upcoming' })
      break
    case 'approved':
      list.push({ title: t('myRequests.steps.approved'), time: r.handledAt ? fmt.dateTime(r.handledAt) : undefined, detail: t('myRequests.readyHint'), icon: 'i-lucide-check', tone: 'current' })
      list.push({ title: t('myRequests.steps.issued'), icon: 'i-lucide-package-check', tone: 'upcoming' })
      break
    case 'issued':
      list.push({ title: t('myRequests.steps.issued'), time: r.handledAt ? fmt.dateTime(r.handledAt) : undefined, detail: handler ? t('movements.by', { name: handler }) : undefined, icon: 'i-lucide-package-check', tone: 'done' })
      break
    case 'rejected':
      list.push({ title: t('myRequests.steps.rejected'), time: r.handledAt ? fmt.dateTime(r.handledAt) : undefined, detail: r.rejectionReason ?? undefined, icon: 'i-lucide-x', tone: 'error' })
      break
    case 'cancelled':
      list.push({ title: t('myRequests.steps.cancelled'), time: r.handledAt ? fmt.dateTime(r.handledAt) : undefined, icon: 'i-lucide-ban', tone: 'muted' })
      break
  }
  return list
})

const toneClass: Record<Step['tone'], string> = {
  done: 'bg-success text-inverted',
  current: 'bg-primary text-inverted ring-4 ring-primary/20',
  upcoming: 'bg-elevated text-dimmed',
  error: 'bg-error text-inverted',
  muted: 'bg-accented text-muted',
}

const partial = computed(() => req.value?.status === 'issued' && req.value.lines.some(l => l.issuedQty < l.requestedQty))

const cancelling = ref(false)
async function cancel() {
  const ok = await confirm({
    title: t('myRequests.cancelTitle', { number: req.value?.number }),
    description: t('myRequests.cancelDesc'),
    confirmLabel: t('myRequests.cancel'),
    color: 'error',
    icon: 'i-lucide-ban',
  })
  if (!ok) return
  cancelling.value = true
  try {
    await issuesService.cancelIssueRequest(id)
    notify.success(t('myRequests.cancelled', { number: req.value?.number }))
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    cancelling.value = false
    await refresh()
  }
}
</script>

<template>
  <AppPage :title="req?.number ?? t('nav.myRequests')" back="/my/requests">
    <template v-if="req?.status === 'issued'" #actions>
      <UButton :to="`/print/issue/${req.id}`" color="neutral" variant="ghost" icon="i-lucide-printer" :aria-label="t('print.printSlip')" />
    </template>
    <UEmpty
      v-if="error"
      icon="i-lucide-file-x"
      :title="t('errors.notFound')"
      :actions="[{ label: t('common.back'), to: '/my/requests', icon: 'i-lucide-arrow-left' }]"
      variant="naked"
    />

    <div v-else-if="!req && status === 'pending'" class="space-y-4">
      <USkeleton class="h-40 w-full rounded-xl" />
      <ListSkeleton :rows="3" />
    </div>

    <div v-else-if="req" class="mx-auto max-w-2xl space-y-6">
      <UCard>
        <div class="flex items-center gap-2">
          <span class="ltr-nums font-semibold text-highlighted">{{ req.number }}</span>
          <StatusBadge kind="request" :value="req.status" class="ms-auto" />
        </div>

        <!-- Timeline -->
        <ol class="mt-5 space-y-0">
          <li v-for="(s, i) in steps" :key="i" class="relative flex gap-3 pb-5 last:pb-0">
            <span v-if="i < steps.length - 1" class="absolute start-4 top-8 -ms-px h-[calc(100%-2rem)] w-0.5 bg-accented" aria-hidden="true" />
            <span class="relative flex size-8 shrink-0 items-center justify-center rounded-full" :class="toneClass[s.tone]">
              <UIcon :name="s.icon" class="size-4" />
            </span>
            <div class="min-w-0 pt-1">
              <p class="text-sm font-medium" :class="s.tone === 'upcoming' ? 'text-dimmed' : 'text-highlighted'">
                {{ s.title }}
              </p>
              <p v-if="s.time" class="text-xs text-muted">
                {{ s.time }}
              </p>
              <p v-if="s.detail" class="mt-0.5 text-sm" :class="s.tone === 'error' ? 'text-error' : 'text-toned'">
                {{ s.detail }}
              </p>
            </div>
          </li>
        </ol>

        <blockquote v-if="req.note" class="mt-5 rounded-md border-s-4 border-primary/40 bg-elevated/50 px-3 py-2 text-sm text-toned">
          <span class="block text-xs text-muted">{{ t('myRequests.yourNote') }}</span>
          {{ req.note }}
        </blockquote>
      </UCard>

      <section class="space-y-2">
        <h2 class="font-semibold text-highlighted">
          {{ t('requests.lineItems') }}
        </h2>
        <UAlert
          v-if="partial"
          color="warning"
          variant="subtle"
          icon="i-lucide-triangle-alert"
          :description="t('myRequests.partialNote')"
        />
        <ul class="divide-y divide-default rounded-lg border border-default">
          <li v-for="line in req.lines" :key="line.id" class="flex items-center gap-3 px-4 py-3">
            <ItemThumb :item="lookups.item(line.itemId)" size="sm" />
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-highlighted">
                {{ ln(lookups.item(line.itemId)) }}
              </p>
              <p class="text-xs text-muted">
                {{ t(`units.${lookups.item(line.itemId)?.unit ?? 'piece'}`) }}
              </p>
            </div>
            <div class="text-end text-sm">
              <p class="text-muted">
                {{ t('issue.requested') }} <b class="text-highlighted">{{ fmt.number(line.requestedQty) }}</b>
              </p>
              <p v-if="req.status === 'issued'" :class="line.issuedQty < line.requestedQty ? 'text-warning' : 'text-success'">
                {{ t('requests.issuedQty') }} <b>{{ fmt.number(line.issuedQty) }}</b>
              </p>
            </div>
          </li>
        </ul>
      </section>

      <div class="flex flex-wrap gap-2">
        <UButton
          v-if="req.status === 'pending'"
          color="error"
          variant="soft"
          icon="i-lucide-ban"
          :label="t('myRequests.cancel')"
          :loading="cancelling"
          @click="cancel"
        />
        <UButton
          :to="`/my/request?from=${req.id}`"
          color="neutral"
          variant="outline"
          icon="i-lucide-repeat"
          :label="t('myRequests.again')"
          class="ms-auto"
        />
      </div>
    </div>
  </AppPage>
</template>
