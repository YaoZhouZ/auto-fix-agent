<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import UserAvatar from '../../../components/UserAvatar.vue';
import QaStatusBadge from '../components/QaStatusBadge.vue';
import StatusBadge from '../components/StatusBadge.vue';
import { failureReasonOptions, getFailureReasonLabel } from '../failure';
import { formatDateTime } from '../formatters';
import type { Bug, BugFailureReason, BugListScope } from '../../../types/bugs';
import type { Project, ProjectVersion } from '../../../types/projects';

const props = defineProps<{
  bugs: Bug[];
  isLoading: boolean;
  isSubmitting: boolean;
  scope: BugListScope;
  failureReason: BugFailureReason | 'ALL';
  projects: Project[];
  projectKey: string;
  projectVersions: ProjectVersion[];
  versionId: string;
}>();

const emit = defineEmits<{
  delete: [id: string];
  navigate: [hash: string];
  scopeChange: [scope: BugListScope];
  failureReasonChange: [reason: BugFailureReason | 'ALL'];
  versionChange: [versionId: string];
}>();

const scopeFilters: Array<{ label: string; value: BugListScope }> = [
  { label: '全部', value: 'ALL' },
  { label: '我报告的', value: 'REPORTED_BY_ME' },
  { label: '指派给我的', value: 'ASSIGNED_TO_ME' },
  { label: '待我验收', value: 'PENDING_QA_ME' },
];

function currentProjectName() {
  return props.projects.find((project) => project.projectKey === props.projectKey)?.name || props.projectKey;
}

function currentVersionName() {
  return props.projectVersions.find((version) => version.id === props.versionId)?.name || '未选择版本';
}

function createBugPath() {
  const query = new URLSearchParams();
  if (props.projectKey) {
    query.set('projectKey', props.projectKey);
  }
  if (props.versionId) {
    query.set('versionId', props.versionId);
  }
  const queryString = query.toString();
  return `/bugs/new${queryString ? `?${queryString}` : ''}`;
}

function canDeleteBug(bug: Bug) {
  return bug.status !== 'PROCESSING';
}

function personName(user: Bug['reporter']) {
  return user?.displayName || user?.username || '未记录';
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
    <div class="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 max-lg:flex-col">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h1 class="text-xl text-slate-900 font-semibold">Bug 列表</h1>
          <span v-if="projectKey" class="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{{ currentProjectName() }}</span>
        </div>
        <p class="mt-1 text-sm text-slate-500">按个人流转视角快速定位待处理、待验收和历史反馈。</p>
        <div v-if="projectKey" class="mt-3 flex flex-wrap items-center gap-2">
          <span class="text-xs text-slate-500">当前版本</span>
          <select
            v-if="projectVersions.length > 0"
            class="min-w-44 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            :value="versionId"
            @change="emit('versionChange', ($event.target as HTMLSelectElement).value)"
          >
            <option v-for="version in projectVersions" :key="version.id" :value="version.id">
              {{ version.name }} · {{ version.targetBranch }}
            </option>
          </select>
          <span v-else class="rounded-md border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-500">该项目暂无版本</span>
          <span v-if="projectVersions.length > 0" class="text-xs text-slate-400">正在查看 {{ currentVersionName() }}</span>
        </div>
      </div>
      <div class="flex flex-wrap items-center justify-end gap-2 max-lg:justify-start">
        <div class="flex rounded-lg bg-slate-100 p-1">
          <button
            v-for="filter in scopeFilters"
            :key="filter.value"
            class="rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
            :class="props.scope === filter.value ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
            type="button"
            @click="emit('scopeChange', filter.value)"
          >
            {{ filter.label }}
          </button>
        </div>
        <select
          class="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          :value="failureReason"
          @change="emit('failureReasonChange', ($event.target as HTMLSelectElement).value as BugFailureReason | 'ALL')"
        >
          <option v-for="reason in failureReasonOptions" :key="reason.value" :value="reason.value">
            {{ reason.label }}
          </option>
        </select>
        <BaseButton variant="primary" @click="emit('navigate', createBugPath())">
          新建 Bug
        </BaseButton>
      </div>
    </div>

    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载 Bug 列表...</div>
    <div v-else-if="bugs.length === 0" class="px-6 py-12 text-center">
      <p class="text-sm text-slate-500">当前视图暂无 Bug，可切换筛选或提交第一条测试反馈。</p>
      <BaseButton class="mt-4" @click="emit('navigate', createBugPath())">
        去提交 Bug
      </BaseButton>
    </div>

    <div v-else class="overflow-x-auto">
      <table class="min-w-full table-fixed divide-y divide-slate-200 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500 font-semibold uppercase tracking-wide">
          <tr>
            <th class="w-[48%] px-6 py-3 text-left">标题</th>
            <th class="w-[16%] px-6 py-3 text-left">人员</th>
            <th class="w-[13%] px-6 py-3 text-left">状态</th>
            <th class="w-[13%] px-6 py-3 text-left">验收</th>
            <th class="w-[8%] px-6 py-3 text-left">创建时间</th>
            <th class="w-[2%] px-6 py-3 text-right">操作</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 bg-white">
          <tr v-for="bug in bugs" :key="bug.id" class="cursor-pointer hover:bg-slate-50" @click="emit('navigate', `/bugs/${bug.id}`)">
            <td class="px-6 py-4 align-top">
              <div class="min-w-0">
                <span class="block truncate text-slate-900 font-medium">{{ bug.title }}</span>
                <span class="mt-1 block truncate text-xs text-slate-500">{{ bug.description }}</span>
                <span v-if="bug.failureReason" class="mt-2 inline-flex rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">{{ getFailureReasonLabel(bug.failureReason) }}</span>
              </div>
            </td>
            <td class="px-6 py-4 align-top">
              <div class="grid gap-1.5 text-xs text-slate-500">
                <span class="flex min-w-0 items-center gap-1.5" :title="personName(bug.reporter)">
                  <UserAvatar :user="bug.reporter" size="sm" />
                  <span class="truncate">报：{{ personName(bug.reporter) }}</span>
                </span>
                <span class="flex min-w-0 items-center gap-1.5" :title="personName(bug.assignee)">
                  <UserAvatar :user="bug.assignee" size="sm" />
                  <span class="truncate">办：{{ personName(bug.assignee) }}</span>
                </span>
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
