<script setup lang="ts">
import StatusBadge from '../components/StatusBadge.vue';
import { formatDateTime } from '../formatters';
import type { Bug } from '../../../types/bugs';

defineProps<{
  bugs: Bug[];
  isLoading: boolean;
}>();

const emit = defineEmits<{
  navigate: [hash: string];
}>();
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
      <div>
        <h1 class="text-xl text-slate-900 font-semibold">Bug 列表</h1>
        <p class="mt-1 text-sm text-slate-500">查看测试反馈、当前状态和目标仓库分支。</p>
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
      <table class="min-w-full divide-y divide-slate-200 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500 font-semibold uppercase tracking-wide">
          <tr>
            <th class="px-6 py-3 text-left">标题</th>
            <th class="px-6 py-3 text-left">状态</th>
            <th class="px-6 py-3 text-left">项目</th>
            <th class="px-6 py-3 text-left">分支</th>
            <th class="px-6 py-3 text-left">创建时间</th>
            <th class="px-6 py-3 text-right">操作</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 bg-white">
          <tr v-for="bug in bugs" :key="bug.id" class="hover:bg-slate-50">
            <td class="max-w-md px-6 py-4">
              <button class="block text-left" type="button" @click="emit('navigate', `#/bugs/${bug.id}`)">
                <span class="block text-slate-900 font-medium">{{ bug.title }}</span>
                <span class="mt-1 line-clamp-1 block text-xs text-slate-500">{{ bug.description }}</span>
              </button>
            </td>
            <td class="px-6 py-4"><StatusBadge :status="bug.status" /></td>
            <td class="px-6 py-4 text-slate-600">{{ bug.projectKey }}</td>
            <td class="px-6 py-4 text-slate-600">{{ bug.targetBranch }}</td>
            <td class="px-6 py-4 text-slate-500">{{ formatDateTime(bug.createdAt) }}</td>
            <td class="px-6 py-4 text-right">
              <button class="text-sm text-brand-600 font-medium hover:text-brand-700" type="button" @click="emit('navigate', `#/bugs/${bug.id}`)">
                查看详情
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
