<script setup lang="ts">
import type { IssueRequestLine, StockMovement } from '~/types'
import ReturnModal from '~/components/issues/ReturnModal.vue'

definePageMeta({ roles: ['owner', 'storekeeper'] })

const route = useRoute()
const id = String(route.params.id)
const { t } = useI18n()
const { ln } = useLocalized()
const fmt = useFormat()
const notify = useNotify()
const confirm = useConfirm()
const prompt = usePrompt()
const lookups = useLookups()
const { can, isReadOnly } = usePermissions()
const returnModal = useOverlay().create(ReturnModal)

const { data: req, status, error, refresh } = useAsyncData(`request:${id}`, () => issuesService.getIssueRequestById(id))
const { data: movements, refresh: refreshMovements } = useAsyncData(
  `request:${id}:movements`,
  () => stockService.getMovements({ referenceId: id }),
  { default: () => [] as StockMovement[] },
)

const dentist = computed(() => lookups.user(req.value?.dentistId))
const handler = computed(() => lookups.user(req.value?.handledBy))
const isOpen = computed(() => req.value?.status === 'pending' || req.value?.status === 'approved')
const editable = computed(() => isOpen.value && can('requests.handle'))

/* ---------- Issue editor (pending / approved) ---------- */
const lines = ref<IssueLineState[]>([])
const linesLoading = ref(false)

async function loadEditor() {
  const r = req.value
  if (!r || !editable.value) {
    lines.value = []
    return
  }
  linesLoading.value = true
  try {
    const loaded = await Promise.all(r.lines.map(async (l) => {
      const [item, batches] = await Promise.all([itemsService.getItemById(l.itemId), itemsService.getBatches(l.itemId)])
      return createIssueLine({ key: l.id, item, batches, requested: l.requestedQty })
    }))
    lines.value = loaded
  }
  catch (e) {
    notify.error(e)
  }
  finally {
    linesLoading.value = false
  }
}
watch(() => [req.value?.id, req.value?.status, editable.value], loadEditor, { immediate: true })

const lineErrors = computed(() => lines.value.some(l => issueLineError(l) !== null))
const totalToIssue = computed(() => lines.value.reduce((s, l) => s + allocatedQty(l), 0))
const issueValue = computed(() => lines.value.reduce((sum, l) => sum + l.allocations.reduce((s, a) => {
  const cost = a.batchId ? l.batches.find(b => b.id === a.batchId)?.costPerUnit : l.item.unitCost
  return s + a.quantity * (cost ?? l.item.unitCost)
}, 0), 0))
const shortLines = computed(() => lines.value.filter(l => l.requested !== undefined && allocatedQty(l) < l.requested).length)
const canIssue = computed(() => !linesLoading.value && lines.value.length > 0 && !lineErrors.value && totalToIssue.value > 0)

const busy = ref<'approve' | 'issue' | 'reject' | null>(null)

async function refreshAll() {
  await Promise.all([refresh(), refreshMovements(), refreshNuxtData([PENDING_REQUESTS_KEY, NOTIFICATIONS_KEY])])
}

async function run(action: NonNullable<typeof busy.value>, fn: () => Promise<unknown>, success: string) {
  busy.value = action
  try {
    await fn()
    notify.success(success)
    await refreshAll()
  }
  catch (e) {
    notify.error(e)
    await refreshAll()
  }
  finally {
    busy.value = null
  }
}

function approve() {
  return run('approve', () => issuesService.approveIssueRequest(id), t('requests.approved', { number: req.value?.number }))
}

async function issue() {
  if (shortLines.value > 0) {
    const ok = await confirm({
      title: t('requests.partialTitle'),
      description: t('requests.partialDesc', { n: fmt.number(shortLines.value) }),
      confirmLabel: t('requests.issue'),
      color: 'warning',
      icon: 'i-lucide-triangle-alert',
    })
    if (!ok) return
  }
  await run(
    'issue',
    () => issuesService.issueIssueRequest(id, {
      lines: lines.value.map(l => ({ lineId: l.key, allocations: l.allocations.filter(a => a.quantity > 0) })),
    }),
    t('requests.issued', { number: req.value?.number }),
  )
}

async function reject() {
  const reason = await prompt({
    title: t('requests.rejectTitle', { number: req.value?.number }),
    description: t('requests.rejectDesc'),
    label: t('requests.rejectReason'),
    placeholder: t('requests.rejectPlaceholder'),
    confirmLabel: t('requests.reject'),
    color: 'error',
    required: true,
  })
  if (reason === null) return
  await run('reject', () => issuesService.rejectIssueRequest(id, reason), t('requests.rejected', { number: req.value?.number }))
}

/* ---------- Issued: lots + returns ---------- */
const { data: lotNumbers } = useAsyncData(
  `request:${id}:lots`,
  async () => {
    const r = req.value
    if (!r || r.status !== 'issued') return {}
    const itemIds = [...new Set(r.lines.filter(l => l.issuedQty > 0).map(l => l.itemId))]
    const lists = await Promise.all(itemIds.map(i => itemsService.getBatches(i, true)))
    return Object.fromEntries(lists.flat().map(b => [b.id, b.lotNumber])) as Record<string, string>
  },
  { watch: [() => req.value?.status], default: () => ({}) as Record<string, string> },
)
const batchList = computed(() => Object.entries(lotNumbers.value).map(([id, lotNumber]) => ({ id, lotNumber })))

function returnedQty(line: IssueRequestLine, batchId?: string | null): number {
  return movements.value
    .filter(m => m.type === 'return' && m.itemId === line.itemId && (batchId === undefined || m.batchId === batchId))
    .reduce((s, m) => s + m.quantity, 0)
}

function returnLots(line: IssueRequestLine) {
  return line.allocations
    .map(a => ({ batchId: a.batchId, lotNumber: a.batchId ? (lotNumbers.value[a.batchId] ?? null) : null, max: a.quantity - returnedQty(line, a.batchId) }))
    .filter(l => l.max > 0)
}

async function openReturn(line: IssueRequestLine) {
  const item = lookups.item(line.itemId)
  if (!item || !req.value) return
  const saved = await returnModal.open({ dentistId: req.value.dentistId, item, lots: returnLots(line), issueRequestId: id }).result
  if (saved) await refreshAll()
}
</script>

<template>
  <AppPage :title="req?.number ?? t('nav.requests')" back="/requests" :read-only="isReadOnly">
    <template v-if="req?.status === 'issued'" #actions>
      <UButton :to="`/print/issue/${id}`" color="neutral" variant="outline" icon="i-lucide-printer" :label="t('print.printSlip')" :aria-label="t('print.printSlip')" :ui="{ label: 'hidden sm:inline' }" />
    </template>
    <UEmpty
      v-if="error"
      icon="i-lucide-file-x"
      :title="t('errors.notFound')"
      :actions="[{ label: t('common.back'), to: '/requests', icon: 'i-lucide-arrow-left' }]"
      variant="naked"
    />

    <div v-else-if="!req && status === 'pending'" class="space-y-4">
      <USkeleton class="h-32 w-full rounded-xl" />
      <ListSkeleton :rows="3" />
    </div>

    <div v-else-if="req" class="space-y-6">
      <!-- Header -->
      <UCard>
        <div class="flex flex-wrap items-start gap-4">
          <UserAvatar :user="dentist" size="lg" />
          <div class="min-w-0 flex-1">
            <p class="text-lg font-semibold text-highlighted">
              {{ ln(dentist) }}
            </p>
            <p class="text-sm text-muted">
              {{ dentist?.specialty ? t(`specialty.${dentist.specialty}`) : '' }}
            </p>
          </div>
          <StatusBadge kind="request" :value="req.status" size="lg" />
        </div>

        <dl class="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          <div>
            <dt class="text-xs text-muted">
              {{ t('requests.number') }}
            </dt>
            <dd class="ltr-nums font-medium text-highlighted">
              {{ req.number }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-muted">
              {{ t('requests.requestedAt') }}
            </dt>
            <dd class="font-medium text-highlighted">
              {{ fmt.dateTime(req.requestedAt) }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-muted">
              {{ t('requests.itemsCount') }}
            </dt>
            <dd class="font-medium text-highlighted">
              {{ fmt.number(req.lines.length) }}
            </dd>
          </div>
          <div v-if="req.handledAt">
            <dt class="text-xs text-muted">
              {{ t('requests.handledBy') }}
            </dt>
            <dd class="font-medium text-highlighted">
              {{ ln(handler) }} · <span class="font-normal text-muted">{{ fmt.dateTime(req.handledAt) }}</span>
            </dd>
          </div>
        </dl>

        <blockquote v-if="req.note" class="mt-4 rounded-md border-s-4 border-primary/40 bg-elevated/50 px-3 py-2 text-sm text-toned">
          <span class="block text-xs text-muted">{{ t('requests.dentistNote') }}</span>
          {{ req.note }}
        </blockquote>

        <UAlert
          v-if="req.status === 'rejected' && req.rejectionReason"
          class="mt-4"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-x"
          :title="t('requests.rejectionReason')"
          :description="req.rejectionReason"
        />
      </UCard>

      <!-- Storekeeper: issue with FEFO -->
      <section v-if="editable" class="space-y-3">
        <div>
          <h2 class="font-semibold text-highlighted">
            {{ t('requests.issueLines') }}
          </h2>
          <p class="text-sm text-muted">
            {{ t('requests.issueHint') }}
          </p>
        </div>

        <ListSkeleton v-if="linesLoading && lines.length === 0" :rows="req.lines.length" />
        <template v-else>
          <IssueLineEditor v-for="(l, i) in lines" :key="l.key" v-model="lines[i]!" />
        </template>

        <div class="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-2 border-t border-default bg-default/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
          <div class="me-auto text-sm">
            <p class="text-muted">
              {{ t('requests.toIssue', { n: fmt.number(totalToIssue) }) }}
            </p>
            <p class="font-semibold text-highlighted tabular-nums">
              {{ fmt.money(issueValue) }}
            </p>
          </div>
          <UButton
            color="error"
            variant="soft"
            icon="i-lucide-x"
            :label="t('requests.reject')"
            :loading="busy === 'reject'"
            :disabled="!!busy"
            @click="reject"
          />
          <UButton
            v-if="req.status === 'pending'"
            color="neutral"
            variant="outline"
            icon="i-lucide-check"
            :label="t('requests.approve')"
            :loading="busy === 'approve'"
            :disabled="!!busy"
            class="hidden sm:inline-flex"
            @click="approve"
          />
          <UButton
            icon="i-lucide-hand-helping"
            :label="req.status === 'pending' ? t('requests.approveAndIssue') : t('requests.issue')"
            :loading="busy === 'issue'"
            :disabled="!!busy || !canIssue"
            @click="issue"
          />
        </div>
      </section>

      <!-- Read-only lines (owner, or handled requests) -->
      <section v-else class="space-y-3">
        <h2 class="font-semibold text-highlighted">
          {{ t('requests.lineItems') }}
        </h2>
        <ul class="divide-y divide-default rounded-lg border border-default">
          <li v-for="line in req.lines" :key="line.id" class="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <ItemThumb :item="lookups.item(line.itemId)" size="sm" />
            <div class="min-w-0 flex-1">
              <p class="font-medium text-highlighted">
                {{ ln(lookups.item(line.itemId)) }}
              </p>
              <p class="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
                <span>{{ t('issue.requested') }}: <b class="text-default">{{ fmt.number(line.requestedQty) }}</b></span>
                <span v-if="req.status === 'issued'">{{ t('requests.issuedQty') }}: <b :class="line.issuedQty < line.requestedQty ? 'text-warning' : 'text-default'">{{ fmt.number(line.issuedQty) }}</b></span>
                <span v-if="returnedQty(line) > 0">{{ t('requests.returnedQty') }}: <b class="text-default">{{ fmt.number(returnedQty(line)) }}</b></span>
                <span>{{ t(`units.${lookups.item(line.itemId)?.unit ?? 'piece'}`) }}</span>
              </p>
              <div v-if="line.allocations.some(a => a.batchId)" class="mt-1.5 flex flex-wrap gap-1.5">
                <UBadge
                  v-for="a in line.allocations.filter(x => x.batchId)"
                  :key="a.batchId!"
                  color="neutral"
                  variant="outline"
                  size="sm"
                  icon="i-lucide-layers"
                  class="ltr-nums"
                  :label="`${lotNumbers[a.batchId!] ?? '…'} × ${fmt.number(a.quantity)}`"
                />
              </div>
            </div>
            <UButton
              v-if="req.status === 'issued' && can('requests.handle') && returnLots(line).length > 0"
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-undo-2"
              :label="t('returns.record')"
              @click="openReturn(line)"
            />
          </li>
        </ul>
      </section>

      <!-- Ledger trail for this request -->
      <section v-if="movements.length > 0" class="space-y-2">
        <h2 class="font-semibold text-highlighted">
          {{ t('requests.activity') }}
        </h2>
        <MovementList :movements="movements" :batches="batchList" />
      </section>
    </div>
  </AppPage>
</template>
