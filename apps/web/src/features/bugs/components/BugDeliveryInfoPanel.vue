<script setup lang="ts">
import type { Bug } from '../../../types/bugs';
import { formatDateTime } from '../formatters';
import { personName } from '../bug-detail-utils';

defineProps<{
  bug: Bug;
  isManualIntervention: boolean;
}>();

const emit = defineEmits<{
  copy: [text: string | null | undefined, label: string];
}>();
</script>

<template>
  <section class="min-w-0 rounded-lg border border-slate-200 p-5">
    <h3 class="text-base text-slate-900 font-semibold">交付信息</h3>
    <dl class="mt-4 grid gap-4">
      <div>
        <dt class="text-xs text-slate-500 font-medium">修复分支</dt>
        <dd class="mt-2 flex min-w-0 items-center gap-2">
          <a
            v-if="isManualIntervention && bug.reviewUrl"
            class="min-w-0 flex-1 truncate text-sm text-brand-700 hover:text-brand-800"
            :href="bug.reviewUrl.startsWith('http') ? bug.reviewUrl : undefined"
            :target="bug.reviewUrl.startsWith('http') ? '_blank' : undefined"
            rel="noreferrer"
            :title="bug.reviewUrl"
          >
            {{ bug.branchName || bug.reviewUrl }}
          </a>
          <span v-else class="min-w-0 flex-1 truncate text-sm text-slate-700" :title="bug.branchName || ''">{{ bug.branchName || '暂无' }}</span>
          <button
            v-if="bug.branchName"
            type="button"
            class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-transparent text-slate-500 transition hover:bg-slate-100 hover:text-brand-600"
            title="复制修复分支"
            aria-label="复制修复分支"
            @click="emit('copy', bug.branchName, '修复分支')"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" stroke="currentColor" stroke-width="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </dd>
      </div>

      <div>
        <dt class="text-xs text-slate-500 font-medium">提交 SHA</dt>
        <dd class="mt-2 flex min-w-0 items-center gap-2">
          <span class="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-mono text-xs text-slate-700" :title="bug.commitSha || ''">{{ bug.commitSha || '暂无' }}</span>
          <button
            v-if="bug.commitSha"
            type="button"
            class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-transparent text-slate-500 transition hover:bg-slate-100 hover:text-brand-600"
            title="复制提交 SHA"
            aria-label="复制提交 SHA"
            @click="emit('copy', bug.commitSha, '提交 SHA')"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" stroke="currentColor" stroke-width="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </dd>
      </div>

      <div v-if="isManualIntervention">
        <dt class="text-xs text-slate-500 font-medium">操作人</dt>
        <dd class="mt-1 text-sm text-slate-700">{{ personName(bug.manualHandoffUser) }}</dd>
      </div>
      <div v-if="isManualIntervention">
        <dt class="text-xs text-slate-500 font-medium">操作时间</dt>
        <dd class="mt-1 text-sm text-slate-700">{{ bug.manualHandoffAt ? formatDateTime(bug.manualHandoffAt) : '暂无' }}</dd>
      </div>

      <div v-if="!isManualIntervention">
        <dt class="text-xs text-slate-500 font-medium">测试验收页面</dt>
        <dd class="mt-2">
          <a
            v-if="bug.previewUrl"
            class="inline-flex w-full items-center justify-center rounded-md bg-brand-600 px-4 py-2.5 text-sm text-white font-semibold hover:bg-brand-700"
            :href="bug.previewUrl"
            target="_blank"
            rel="noreferrer"
          >
            打开验收页面
          </a>
          <span v-else class="text-sm text-slate-500">{{ bug.status === 'RESOLVED' ? '验收完成，预览产物已清理' : '等待 Agent 生成验收链接' }}</span>
        </dd>
      </div>
    </dl>
  </section>
</template>
