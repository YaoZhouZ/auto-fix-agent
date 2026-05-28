<script setup lang="ts">
import type { StageStep } from '../bug-detail-utils';

defineProps<{
  steps: StageStep[];
}>();

function stageClass(state: StageStep['state']) {
  if (state === 'done') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  }

  if (state === 'active') {
    return 'border-brand-200 bg-brand-50 text-brand-700';
  }

  if (state === 'failed') {
    return 'border-red-200 bg-red-50 text-red-700';
  }

  return 'border-slate-200 bg-slate-50 text-slate-400';
}
</script>

<template>
  <section class="mt-5 rounded-lg border border-slate-200 bg-white p-5">
    <div class="flex items-center justify-between gap-3">
      <h3 class="text-base text-slate-900 font-semibold">修复阶段进度</h3>
      <span class="text-xs text-slate-500">从工作区准备到自动合并</span>
    </div>
    <div class="mt-4 grid grid-cols-6 gap-2 max-xl:grid-cols-3 max-sm:grid-cols-2">
      <div
        v-for="step in steps"
        :key="step.label"
        class="rounded-lg border px-3 py-2 text-center text-xs font-medium"
        :class="stageClass(step.state)"
      >
        {{ step.label }}
      </div>
    </div>
  </section>
</template>
