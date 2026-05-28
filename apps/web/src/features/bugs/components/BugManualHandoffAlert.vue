<script setup lang="ts">
import type { Bug } from '../../../types/bugs';

defineProps<{
  bug: Bug;
}>();
</script>

<template>
  <section class="min-w-0 rounded-lg border border-amber-100 bg-amber-50/60 p-4">
    <div class="flex items-start gap-3">
      <span class="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
        </svg>
      </span>
      <div class="min-w-0">
        <h3 class="text-sm text-amber-900 font-semibold">人工接管</h3>
        <p class="mt-1 text-sm text-amber-800 leading-6">修复分支已推送，后续发布/合并由研发处理；测试验收通过只关闭 Bug。</p>
        <p v-if="bug.failureDetail" class="mt-2 whitespace-pre-wrap break-words text-sm text-amber-800/90 leading-6">{{ bug.failureDetail }}</p>
      </div>
    </div>
  </section>
</template>
