<script setup lang="ts">
import type { Bug } from '../../../types/bugs';

defineProps<{
  bug: Bug;
}>();

const emit = defineEmits<{
  copy: [text: string | null | undefined, label: string];
}>();
</script>

<template>
  <section class="min-w-0 rounded-lg border border-slate-200 p-5">
    <h3 class="text-base text-slate-900 font-semibold">项目上下文</h3>
    <dl class="mt-4 grid gap-3">
      <div class="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
        <dt class="pt-1 text-xs text-slate-500 font-medium">仓库</dt>
        <dd class="flex min-w-0 items-start gap-2">
          <span class="min-w-0 flex-1 break-all font-mono text-xs text-slate-700 leading-5">{{ bug.repoUrl }}</span>
          <button
            type="button"
            class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-transparent text-slate-500 transition hover:bg-slate-100 hover:text-brand-600"
            title="复制仓库路径"
            aria-label="复制仓库路径"
            @click="emit('copy', bug.repoUrl, '仓库路径')"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" stroke="currentColor" stroke-width="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </dd>
      </div>
      <div class="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
        <dt class="pt-1 text-xs text-slate-500 font-medium">环境</dt>
        <dd class="whitespace-pre-wrap break-words text-sm text-slate-700 leading-6">{{ bug.environment }}</dd>
      </div>
    </dl>
  </section>
</template>
