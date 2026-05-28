<script setup lang="ts">
import type { Bug } from '../../../types/bugs';
import { formatFileSize } from '../bug-detail-utils';

defineProps<{
  bug: Bug;
}>();

</script>

<template>
  <div class="mt-6 grid gap-6">
    <section class="min-w-0">
      <h3 class="text-base text-slate-900 font-semibold">缺陷描述</h3>
      <p class="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600 leading-7">{{ bug.description }}</p>
    </section>

    <section class="min-w-0 border-t border-slate-100 pt-5">
      <h3 class="text-base text-slate-900 font-semibold">复现步骤</h3>
      <p class="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600 leading-7">{{ bug.reproduceSteps }}</p>
    </section>

    <section v-if="bug.attachments?.length" class="min-w-0 rounded-xl bg-slate-50/80 p-5 ring-1 ring-black/5">
      <div class="flex items-center justify-between gap-3">
        <h3 class="text-base text-slate-900 font-semibold">问题附件</h3>
        <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-500">{{ bug.attachments.length }} 个文件</span>
      </div>
      <div class="mt-4 grid gap-2">
        <div
          v-for="attachment in bug.attachments"
          :key="attachment.id"
          class="min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5"
        >
          <div class="flex min-w-0 items-center justify-between gap-3">
            <span class="min-w-0 truncate text-sm text-slate-900 font-medium" :title="attachment.originalName">{{ attachment.originalName }}</span>
            <span class="shrink-0 text-xs text-slate-500">{{ formatFileSize(attachment.size) }}</span>
          </div>
          <div class="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>{{ attachment.mimeType || '未知类型' }}</span>
            <span class="min-w-0 truncate font-mono" :title="attachment.path">{{ attachment.path }}</span>
          </div>
        </div>
      </div>
      <p class="mt-3 text-xs text-slate-500">Agent Prompt 会携带服务器本地路径，便于 AI 读取截图、日志或录屏附件。</p>
    </section>

    <div class="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
      <section class="min-w-0 border-t border-slate-100 pt-5">
        <h3 class="text-base text-slate-900 font-semibold">期望结果</h3>
        <p class="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600 leading-7">{{ bug.expectedResult }}</p>
      </section>
      <section class="min-w-0 border-t border-slate-100 pt-5">
        <h3 class="text-base text-slate-900 font-semibold">实际结果</h3>
        <p class="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600 leading-7">{{ bug.actualResult }}</p>
      </section>
    </div>
  </div>
</template>
