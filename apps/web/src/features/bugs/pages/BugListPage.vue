<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import BreadcrumbHeader from '../../../components/BreadcrumbHeader.vue';
import UserAvatar from '../../../components/UserAvatar.vue';
import StatusBadge from '../components/StatusBadge.vue';
import { computed, ref, watch } from 'vue';
import { bugStatusText } from '../constants';
import { failureReasonOptions, getFailureReasonLabel } from '../failure';
import type { Bug, BugFailureReason, BugListScope, BugStatus } from '../../../types/bugs';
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
  statusChange: [id: string, status: BugStatus];
  versionChange: [versionId: string];
}>();

type BoardColumnKey = 'todo' | 'processing' | 'done';

type BoardColumn = {
  key: BoardColumnKey;
  title: string;
  description: string;
  statuses: BugStatus[];
  targetStatuses: BugStatus[];
};

const boardColumns: BoardColumn[] = [
  {
    key: 'todo',
    title: '待办',
    description: '待处理、待验收和需要重试的问题',
    statuses: ['PENDING', 'PENDING_QA', 'QA_REJECTED', 'FAILED'],
    targetStatuses: ['PENDING', 'PENDING_QA'],
  },
  {
    key: 'processing',
    title: '处理中',
    description: 'Agent 或人工正在修复',
    statuses: ['PROCESSING'],
    targetStatuses: ['PROCESSING'],
  },
  {
    key: 'done',
    title: '完成',
    description: '已解决或已取消的问题',
    statuses: ['RESOLVED', 'CANCELED'],
    targetStatuses: ['RESOLVED', 'CANCELED'],
  },
];

const draggedBugId = ref('');
const dragOverColumn = ref<BoardColumnKey | ''>('');
const dragOverTarget = ref('');
const suppressClick = ref(false);
const statusOverrides = ref<Record<string, BugStatus>>({});

const effectiveBugs = computed(() => props.bugs.map((bug) => {
  const status = statusOverrides.value[bug.id];
  return status ? { ...bug, status } : bug;
}));

const bugsByColumn = computed(() => Object.fromEntries(
  boardColumns.map((column) => [column.key, effectiveBugs.value.filter((bug) => column.statuses.includes(bug.status))]),
) as Record<BoardColumnKey, Bug[]>);

const draggedBug = computed(() => effectiveBugs.value.find((bug) => bug.id === draggedBugId.value) || null);
const versionOptions = computed(() => props.projectVersions.map((version) => ({
  label: `${version.name} · ${version.targetBranch}`,
  value: version.id,
})));

const breadcrumbItems = computed(() => {
  if (!props.projectKey) {
    return [{ label: '项目管理', to: '/projects' }, { label: 'Bug 列表' }];
  }

  return [
    { label: '项目管理', to: '/projects' },
    { label: currentProjectName(), to: `/projects/${props.projectKey}` },
  ];
});

const draggedBugSourceColumnKey = computed(() => {
  if (!draggedBug.value) {
    return '';
  }

  return boardColumns.find((column) => column.statuses.includes(draggedBug.value?.status as BugStatus))?.key || '';
});

const scopeFilters: Array<{ label: string; value: BugListScope }> = [
  { label: '全部', value: 'ALL' },
  { label: '我报告的', value: 'REPORTED_BY_ME' },
  { label: '指派给我的', value: 'ASSIGNED_TO_ME' },
  { label: '待我验收', value: 'PENDING_QA_ME' },
];


watch(
  () => [props.bugs, props.isSubmitting] as const,
  () => {
    const nextOverrides = { ...statusOverrides.value };
    let changed = false;

    for (const [bugId, status] of Object.entries(nextOverrides)) {
      const bug = props.bugs.find((item) => item.id === bugId);
      if (!bug || bug.status === status || !props.isSubmitting) {
        delete nextOverrides[bugId];
        changed = true;
      }
    }

    if (changed) {
      statusOverrides.value = nextOverrides;
    }
  },
  { deep: true },
);

function currentProjectName() {
  return props.projects.find((project) => project.projectKey === props.projectKey)?.name || props.projectKey;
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

function canDragBug(bug: Bug) {
  return (bug.status !== 'PROCESSING' || bug.manualProcessing) && !props.isSubmitting;
}

function handleDragStart(event: DragEvent, bug: Bug) {
  if (!canDragBug(bug)) {
    event.preventDefault();
    return;
  }

  suppressClick.value = true;
  draggedBugId.value = bug.id;
  event.dataTransfer?.setData('text/plain', bug.id);
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.dropEffect = 'move';
  }
}

function handleDragEnd() {
  window.setTimeout(() => {
    draggedBugId.value = '';
    dragOverColumn.value = '';
    dragOverTarget.value = '';
    suppressClick.value = false;
  }, 0);
}

function canDropToColumn(column: BoardColumn) {
  return column.targetStatuses.length > 0 && !props.isSubmitting;
}

function canDropBugToStatus(bug: Bug, column: BoardColumn, status: BugStatus) {
  return canDropToColumn(column)
    && column.targetStatuses.includes(status)
    && bug.status !== status
    && (bug.status !== 'PROCESSING' || bug.manualProcessing);
}

function dropTargets(column: BoardColumn) {
  if (!draggedBug.value || draggedBugSourceColumnKey.value === column.key) {
    return [];
  }

  return column.targetStatuses.filter((status) => canDropBugToStatus(draggedBug.value as Bug, column, status));
}

function isDropCandidate(column: BoardColumn) {
  return dropTargets(column).length > 0;
}

function columnShellClass(column: BoardColumn) {
  if (dragOverColumn.value === column.key && isDropCandidate(column)) {
    return 'border-brand-400 bg-brand-50/60 ring-2 ring-brand-100';
  }

  if (isDropCandidate(column)) {
    return 'border-brand-300 bg-brand-50/40 ring-1 ring-brand-100 border-dashed';
  }

  return 'border-slate-200 bg-slate-50/80';
}

function dropKey(column: BoardColumn, status: BugStatus) {
  return `${column.key}:${status}`;
}

function dropTargetClass(column: BoardColumn, status: BugStatus) {
  const isActive = dragOverTarget.value === dropKey(column, status);

  if (status === 'CANCELED') {
    return isActive
      ? 'border-slate-400 bg-slate-100 text-slate-700 ring-2 ring-slate-200'
      : 'border-slate-300 bg-white/75 text-slate-600';
  }

  if (status === 'PENDING_QA') {
    return isActive
      ? 'border-blue-400 bg-blue-100 text-blue-800 ring-2 ring-blue-100'
      : 'border-blue-300 bg-white/75 text-blue-700';
  }

  if (status === 'PROCESSING') {
    return isActive
      ? 'border-amber-400 bg-amber-100 text-amber-800 ring-2 ring-amber-100'
      : 'border-amber-300 bg-white/75 text-amber-700';
  }

  return isActive
    ? 'border-brand-400 bg-brand-100 text-brand-800 ring-2 ring-brand-100'
    : 'border-brand-300 bg-white/75 text-brand-700';
}

function handleColumnDragOver(event: DragEvent, column: BoardColumn) {
  if (!isDropCandidate(column)) {
    dragOverColumn.value = '';
    return;
  }

  dragOverColumn.value = column.key;
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
}

function handleTargetDragOver(event: DragEvent, column: BoardColumn, status: BugStatus) {
  dragOverColumn.value = column.key;
  dragOverTarget.value = dropKey(column, status);
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
}

function navigateBug(bug: Bug) {
  if (suppressClick.value) {
    return;
  }

  emit('navigate', `/bugs/${bug.id}`);
}

function handleDropTarget(event: DragEvent, column: BoardColumn, status: BugStatus) {
  const bugId = event.dataTransfer?.getData('text/plain') || draggedBugId.value;
  draggedBugId.value = '';
  dragOverColumn.value = '';
  dragOverTarget.value = '';
  if (!bugId) {
    return;
  }

  const bug = props.bugs.find((item) => item.id === bugId);
  if (!bug || !canDropBugToStatus(bug, column, status)) {
    return;
  }

  statusOverrides.value = {
    ...statusOverrides.value,
    [bug.id]: status,
  };
  emit('statusChange', bug.id, status);
}

function canDeleteBug(bug: Bug) {
  return bug.status !== 'PROCESSING' || bug.manualProcessing;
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
    <BreadcrumbHeader
      :items="breadcrumbItems"
      :select-options="projectKey ? versionOptions : []"
      :select-value="versionId"
      :select-placeholder="projectVersions.length > 0 ? undefined : '暂无版本'"
      description="按个人流转视角快速定位待处理、待验收和历史反馈。"
      @navigate="emit('navigate', $event)"
      @select-change="emit('versionChange', $event)"
    >
      <template #actions>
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
        <BaseButton variant="primary" @click="emit('navigate', createBugPath())">
          新建 Bug
        </BaseButton>
      </template>
    </BreadcrumbHeader>

    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载 Bug 列表...</div>
    <div v-else-if="bugs.length === 0" class="px-6 py-12 text-center">
      <p class="text-sm text-slate-500">当前视图暂无 Bug，可切换筛选或提交第一条测试反馈。</p>
      <BaseButton class="mt-4" @click="emit('navigate', createBugPath())">
        去提交 Bug
      </BaseButton>
    </div>

    <div v-else class="grid gap-4 p-5 lg:grid-cols-3">
      <section
        v-for="column in boardColumns"
        :key="column.key"
        class="flex min-h-[420px] max-h-[calc(100vh-220px)] min-w-0 flex-col rounded-xl border transition-colors duration-150"
        :class="columnShellClass(column)"
        @dragover.prevent="handleColumnDragOver($event, column)"
        @dragleave="dragOverColumn = ''; dragOverTarget = ''"
      >
        <header class="border-b border-slate-200 px-4 py-3">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm text-slate-900 font-semibold">{{ column.title }}</h2>
            <span class="rounded-full bg-white px-2 py-0.5 text-xs text-slate-500 ring-1 ring-slate-200">{{ bugsByColumn[column.key].length }}</span>
          </div>
          <p class="mt-1 text-xs text-slate-500">{{ column.description }}</p>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <span
              v-for="status in column.statuses"
              :key="status"
              class="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-500 ring-1 ring-slate-200"
            >
              {{ bugStatusText[status] }}
            </span>
          </div>
        </header>

        <div class="grid gap-3 overflow-y-auto p-3">
          <div v-if="isDropCandidate(column)" class="grid gap-2">
            <div
              v-for="targetStatus in dropTargets(column)"
              :key="targetStatus"
              class="min-h-24 flex items-center justify-center rounded-lg border border-dashed px-4 py-5 text-center text-sm font-medium transition-colors"
              :class="dropTargetClass(column, targetStatus)"
              @dragover.stop.prevent="handleTargetDragOver($event, column, targetStatus)"
              @dragleave.stop="dragOverTarget = ''"
              @drop.stop.prevent="handleDropTarget($event, column, targetStatus)"
            >
              {{ dragOverTarget === dropKey(column, targetStatus) ? `松开变为${bugStatusText[targetStatus]}` : `拖到这里变为${bugStatusText[targetStatus]}` }}
            </div>
          </div>

          <article
            v-for="bug in bugsByColumn[column.key]"
            :key="bug.id"
            class="group rounded-lg border p-4 shadow-sm transition hover:border-brand-200 hover:shadow-md"
            :class="[
              bug.status === 'CANCELED' ? 'border-slate-200 bg-slate-100/70 opacity-75' : 'border-slate-200 bg-white',
              draggedBugId === bug.id ? 'opacity-50' : '',
              canDragBug(bug) ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
            ]"
            role="button"
            tabindex="0"
            :draggable="canDragBug(bug)"
            @click="navigateBug(bug)"
            @keydown.enter="emit('navigate', `/bugs/${bug.id}`)"
            @dragstart="handleDragStart($event, bug)"
            @dragend="handleDragEnd"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-1.5">
                  <StatusBadge :status="bug.status" />
                  <span v-if="bug.manualProcessing" class="rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">人工处理</span>
                  <span v-else-if="bug.failureReason" class="rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">{{ getFailureReasonLabel(bug.failureReason) }}</span>
                </div>
                <h3
                  class="mt-2 line-clamp-1 text-sm font-semibold"
                  :class="bug.status === 'CANCELED' ? 'text-slate-500 line-through group-hover:text-slate-500' : 'text-slate-900 group-hover:text-brand-700'"
                >
                  {{ bug.title }}
                </h3>
                <p
                  class="mt-1 line-clamp-1 text-xs leading-5"
                  :class="bug.status === 'CANCELED' ? 'text-slate-400 line-through' : 'text-slate-500'"
                >
                  {{ bug.description }}
                </p>
              </div>
              <button
                class="h-8 w-8 inline-flex shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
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

            <div class="mt-3 flex min-w-0 items-center gap-1.5 border-t border-slate-100 pt-3" :title="personName(bug.assignee)">
              <UserAvatar :user="bug.assignee" size="sm" />
              <span class="truncate text-xs text-slate-500">经办：{{ personName(bug.assignee) }}</span>
            </div>
          </article>

          <div v-if="bugsByColumn[column.key].length === 0" class="rounded-lg border border-dashed border-slate-200 bg-white/70 px-3 py-6 text-center text-xs text-slate-400">
            暂无 {{ column.title }} Bug
          </div>
        </div>
      </section>
    </div>
  </section>
</template>
