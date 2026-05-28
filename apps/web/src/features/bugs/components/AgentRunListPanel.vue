<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import type { AgentRun } from '../../../types/bugs';
import { formatDateTime } from '../formatters';
import { runStageSummary } from '../bug-detail-utils';

defineProps<{
  runs: AgentRun[];
}>();

const emit = defineEmits<{
  openLogs: [run: AgentRun];
  openDiff: [run: AgentRun];
}>();

function runStatusClass(status: AgentRun['status']) {
  if (status === 'SUCCESS') {
    return 'text-emerald-300';
  }

  if (status === 'FAILED') {
    return 'text-red-300';
  }

  if (status === 'RUNNING') {
    return 'text-amber-300';
  }

  return 'text-slate-300';
}
</script>

<template>
  <section class="min-w-0 rounded-xl border border-slate-800 bg-slate-950 p-5 shadow-lg shadow-slate-900/10">
    <div class="flex items-center justify-between gap-3">
      <h3 class="text-base text-white font-semibold">Agent 执行记录</h3>
      <span class="rounded-full bg-slate-800 px-2.5 py-1 font-mono text-[11px] text-slate-400">{{ runs.length }} runs</span>
    </div>
    <div v-if="!runs.length" class="mt-3 text-sm text-slate-400">暂无执行记录。</div>
    <div v-else class="mt-4 grid min-w-0 gap-3">
      <div
        v-for="run in runs"
        :key="run.id"
        class="min-w-0 rounded-lg border border-slate-800 bg-slate-900/80 p-4 text-left font-mono transition hover:border-slate-700 hover:bg-slate-900"
        role="button"
        tabindex="0"
        @click="emit('openLogs', run)"
        @keydown.enter="emit('openLogs', run)"
      >
        <div class="flex items-center justify-between gap-3">
          <span class="text-xs font-semibold tracking-wide" :class="runStatusClass(run.status)">● {{ run.status }}</span>
          <span class="whitespace-nowrap text-xs text-slate-500">{{ formatDateTime(run.startedAt) }}</span>
        </div>
        <p v-if="run.errorMessage" class="mt-2 line-clamp-2 break-words text-xs text-red-300">{{ run.errorMessage }}</p>
        <p class="mt-2 whitespace-pre-wrap break-words text-xs text-slate-400 leading-5">{{ runStageSummary(run) }}</p>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <span class="text-xs text-brand-300">点击查看完整执行日志</span>
          <BaseButton
            v-if="run.diffText"
            size="sm"
            @click.stop="emit('openDiff', run)"
          >
            查看代码变更
          </BaseButton>
        </div>
      </div>
    </div>
  </section>
</template>
