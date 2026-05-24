<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { listProjectVersionBugs } from '../../../api/projects';
import UserAvatar from '../../../components/UserAvatar.vue';
import QaStatusBadge from '../../bugs/components/QaStatusBadge.vue';
import StatusBadge from '../../bugs/components/StatusBadge.vue';
import { formatDateTime } from '../../bugs/formatters';
import type { Bug } from '../../../types/bugs';
import type { BugBoardStatus, VersionBugBoard } from '../../../types/projects';

const route = useRoute();
const router = useRouter();
const board = ref<VersionBugBoard | null>(null);
const isLoading = ref(false);
const errorMessage = ref('');

const statusFilters: Array<{ label: string; value: BugBoardStatus }> = [
  { label: '全部', value: 'ALL' },
  { label: '待修复', value: 'PENDING_FIX' },
  { label: '修复中', value: 'PROCESSING' },
  { label: '待验收', value: 'PENDING_QA' },
  { label: '验收不通过', value: 'QA_REJECTED' },
  { label: '需人工介入', value: 'FAILED' },
  { label: '已完成', value: 'RESOLVED' },
];

const activeStatus = computed<BugBoardStatus>(() => {
  const status = route.query.status;
  return typeof status === 'string' && statusFilters.some((item) => item.value === status) ? status as BugBoardStatus : 'ALL';
});

onMounted(() => {
  void loadBoard();
});

watch(() => [route.params.projectKey, route.params.versionId, route.query.status], () => {
  void loadBoard();
});

async function loadBoard() {
  const projectKey = currentProjectKey();
  const versionId = currentVersionId();
  if (!projectKey || !versionId) {
    void router.push('/projects');
    return;
  }

  isLoading.value = true;
  errorMessage.value = '';

  try {
    board.value = await listProjectVersionBugs(projectKey, versionId, activeStatus.value);
  } catch (error) {
    board.value = null;
    errorMessage.value = error instanceof Error ? error.message : '版本看板加载失败';
  } finally {
    isLoading.value = false;
  }
}

function currentProjectKey() {
  return typeof route.params.projectKey === 'string' ? route.params.projectKey : '';
}

function currentVersionId() {
  return typeof route.params.versionId === 'string' ? route.params.versionId : '';
}

function changeStatus(status: BugBoardStatus) {
  void router.push({
    path: route.path,
    query: status === 'ALL' ? {} : { status },
  });
}

function navigateTo(path: string) {
  void router.push(path);
}

function personName(user: Bug['reporter']) {
  return user?.displayName || user?.username || '未记录';
}
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <div class="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 max-lg:flex-col">
      <div>
        <p class="text-xs text-slate-500 font-medium">版本 Bug 看板</p>
        <h1 class="mt-1 text-xl text-slate-900 font-semibold">{{ board ? `${board.project.name} / ${board.version.name}` : '版本看板' }}</h1>
        <p class="mt-1 text-sm text-slate-500">按版本聚合缺陷处理、验收和失败状态。</p>
      </div>
      <div class="flex gap-2">
        <BaseButton @click="navigateTo(`/projects/${currentProjectKey()}`)">返回项目</BaseButton>
        <BaseButton variant="primary" @click="navigateTo(`/bugs/new?projectKey=${currentProjectKey()}&versionId=${currentVersionId()}`)">提交 Bug</BaseButton>
      </div>
    </div>

    <div v-if="errorMessage" class="mx-6 mt-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ errorMessage }}</div>
    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载版本看板...</div>
    <div v-else-if="!board" class="px-6 py-12 text-center text-sm text-slate-500">未找到版本看板。</div>

    <div v-else class="grid gap-5 p-6">
      <dl class="grid grid-cols-6 gap-3 max-xl:grid-cols-3 max-sm:grid-cols-2">
        <div class="rounded-lg bg-slate-50 p-4"><dt class="text-xs text-slate-500 font-medium">总 Bug</dt><dd class="mt-1 text-2xl text-slate-900 font-semibold">{{ board.stats.total }}</dd></div>
        <div class="rounded-lg bg-amber-50 p-4"><dt class="text-xs text-amber-700 font-medium">待修复</dt><dd class="mt-1 text-2xl text-amber-900 font-semibold">{{ board.stats.pendingFix }}</dd></div>
        <div class="rounded-lg bg-blue-50 p-4"><dt class="text-xs text-blue-700 font-medium">修复中</dt><dd class="mt-1 text-2xl text-blue-900 font-semibold">{{ board.stats.processing }}</dd></div>
        <div class="rounded-lg bg-purple-50 p-4"><dt class="text-xs text-purple-700 font-medium">待验收</dt><dd class="mt-1 text-2xl text-purple-900 font-semibold">{{ board.stats.pendingQa }}</dd></div>
        <div class="rounded-lg bg-red-50 p-4"><dt class="text-xs text-red-700 font-medium">需人工介入</dt><dd class="mt-1 text-2xl text-red-900 font-semibold">{{ board.stats.failed }}</dd></div>
        <div class="rounded-lg bg-emerald-50 p-4"><dt class="text-xs text-emerald-700 font-medium">已完成</dt><dd class="mt-1 text-2xl text-emerald-900 font-semibold">{{ board.stats.resolved }}</dd></div>
      </dl>

      <div class="flex flex-wrap gap-2 rounded-lg bg-slate-100 p-1">
        <button
          v-for="filter in statusFilters"
          :key="filter.value"
          class="rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
          :class="activeStatus === filter.value ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
          type="button"
          @click="changeStatus(filter.value)"
        >
          {{ filter.label }}
        </button>
      </div>

      <div v-if="board.bugs.length === 0" class="rounded-lg border border-dashed border-slate-300 px-6 py-12 text-center text-sm text-slate-500">当前筛选暂无 Bug。</div>
      <div v-else class="overflow-x-auto rounded-lg border border-slate-200">
        <table class="min-w-full table-fixed divide-y divide-slate-200 text-sm">
          <thead class="bg-slate-50 text-xs text-slate-500 font-semibold uppercase tracking-wide">
            <tr>
              <th class="w-[42%] px-6 py-3 text-left">标题</th>
              <th class="w-[14%] px-6 py-3 text-left">状态</th>
              <th class="w-[14%] px-6 py-3 text-left">验收</th>
              <th class="w-[18%] px-6 py-3 text-left">人员</th>
              <th class="w-[12%] px-6 py-3 text-left">创建时间</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            <tr v-for="bug in board.bugs" :key="bug.id" class="cursor-pointer hover:bg-slate-50" @click="navigateTo(`/bugs/${bug.id}`)">
              <td class="px-6 py-4 align-top">
                <div class="min-w-0">
                  <span class="block truncate text-slate-900 font-medium">{{ bug.title }}</span>
                  <span class="mt-1 block truncate text-xs text-slate-500">{{ bug.description }}</span>
                </div>
              </td>
              <td class="px-6 py-4 align-top"><StatusBadge :status="bug.status" /></td>
              <td class="px-6 py-4 align-top"><QaStatusBadge :status="bug.qaStatus" /></td>
              <td class="px-6 py-4 align-top text-xs text-slate-500">
                <div class="grid gap-1.5">
                  <span class="flex min-w-0 items-center gap-1.5">
                    <UserAvatar :user="bug.reporter" size="sm" />
                    <span class="truncate">报：{{ personName(bug.reporter) }}</span>
                  </span>
                  <span class="flex min-w-0 items-center gap-1.5">
                    <UserAvatar :user="bug.assignee" size="sm" />
                    <span class="truncate">办：{{ personName(bug.assignee) }}</span>
                  </span>
                </div>
              </td>
              <td class="whitespace-nowrap px-6 py-4 align-top text-slate-500">{{ formatDateTime(bug.createdAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>
