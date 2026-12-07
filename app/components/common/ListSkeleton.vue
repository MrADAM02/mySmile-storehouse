<script setup lang="ts">
withDefaults(defineProps<{ rows?: number, avatar?: boolean }>(), { rows: 6, avatar: false })
</script>

<template>
  <div class="divide-y divide-default" aria-busy="true">
    <div v-for="n in rows" :key="n" class="flex items-center gap-3 py-3">
      <USkeleton v-if="avatar" class="size-9 shrink-0 rounded-full" />
      <div class="flex-1 space-y-2">
        <USkeleton class="h-4 w-2/5" />
        <USkeleton class="h-3 w-3/5" />
      </div>
      <USkeleton class="h-6 w-16 rounded-full" />
    </div>
  </div>
</template>
