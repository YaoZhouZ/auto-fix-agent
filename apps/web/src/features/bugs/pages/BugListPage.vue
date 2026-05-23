<script setup lang="ts">
import QaStatusBadge from '../components/QaStatusBadge.vue';
import StatusBadge from '../components/StatusBadge.vue';
import { formatDateTime } from '../formatters';
import type { Bug } from '../../../types/bugs';

defineProps<{
  bugs: Bug[];
  isLoading: boolean;
  isSubmitting: boolean;
}>();

const emit = defineEmits<{
  delete: [id: string];
  navigate: [hash: string];
}>();

function canDeleteBug(bug: Bug) {
  return bug.status !== 'PROCESSING';
}

function confirmDelete(bug: Bug) {
  if (!canDeleteBug(bug) || !window.confirm(`确认删除「${bug.title}」？相关 Agent 工作区也会一并清理。`)) {
    return;
  }

  emit('delete', bug.id);
}
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <div class="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 max-sm:flex-col max-sm:items-start">
      <div>
        <h1 class="text-xl text-slate-900 font-semibold">Bug 列表</h1>
        <p class="mt-1 text-sm text-slate-500">聚焦缺陷标题、处理状态、验收状态与提交时间。</p>
      </div>
      <button
        class="rounded-md bg-brand-600 px-4 py-2 text-sm text-white font-medium hover:bg-brand-700"
        type="button"
        @click="emit('navigate', '#/bugs/new')"
      >
        新建 Bug
      </button>
    </div>

    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载 Bug 列表...</div>
    <div v-else-if="bugs.length === 0" class="px-6 py-12 text-center">
      <p class="text-sm text-slate-500">暂无 Bug，提交第一条测试反馈后会显示在这里。</p>
      <button
        class="mt-4 rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 font-medium hover:bg-slate-50"
        type="button"
        @click="emit('navigate', '#/bugs/new')"
      >
        去提交 Bug
      </button>
    </div>

    <div v-else class="overflow-x-auto">
      <table class="min-w-full table-fixed divide-y divide-slate-200 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500 font-semibold uppercase tracking-wide">
          <tr>
            <th class="w-[56%] px-6 py-3 text-left">标题</th>
            <th class="w-[14%] px-6 py-3 text-left">状态</th>
            <th class="w-[16%] px-6 py-3 text-left">验收</th>
            <th class="w-[12%] px-6 py-3 text-left">创建时间</th>
            <th class="w-[2%] px-6 py-3 text-right">操作</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 bg-white">
          <tr v-for="bug in bugs" :key="bug.id" class="cursor-pointer hover:bg-slate-50" @click="emit('navigate', `#/bugs/${bug.id}`)">
            <td class="px-6 py-4 align-top">
              <div class="min-w-0">
                <span class="block truncate text-slate-900 font-medium">{{ bug.title }}</span>
                <span class="mt-1 block truncate text-xs text-slate-500">{{ bug.description }}</span>
              </div>
            </td>
            <td class="px-6 py-4 align-top"><StatusBadge :status="bug.status" /></td>
            <td class="px-6 py-4 align-top"><QaStatusBadge :status="bug.qaStatus" /></td>
            <td class="whitespace-nowrap px-6 py-4 align-top text-slate-500">{{ formatDateTime(bug.createdAt) }}</td>
            <td class="px-6 py-4 align-top">
              <div class="flex justify-end gap-1 whitespace-nowrap">
                <button
                  class="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                  type="button"
                  :title="canDeleteBug(bug) ? '删除 Bug' : '修复中不可删除'"
                  :aria-label="canDeleteBug(bug) ? '删除 Bug' : '修复中不可删除'"
                  :disabled="isSubmitting || !canDeleteBug(bug)"
                  @click.stop="confirmDelete(bug)"
                >
                  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M4.75 7h14.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                    <path d="M9.75 11v6M14.25 11v6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                    <path d="M6.75 7l.8 12.1A2 2 0 0 0 9.55 21h4.9a2 2 0 0 0 2-1.9L17.25 7" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
                    <path d="M9.25 7V5.75A1.75 1.75 0 0 1 11 4h2a1.75 1.75 0 0 1 1.75 1.75V7" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
                  </svg>
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
