<script setup lang="ts">
import { html as diffToHtml } from 'diff2html';
import 'diff2html/bundles/css/diff2html.min.css';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import BaseButton from '../../../components/BaseButton.vue';
import BaseSelect from '../../../components/BaseSelect.vue';
import BreadcrumbHeader from '../../../components/BreadcrumbHeader.vue';
import BaseModal from '../../../components/BaseModal.vue';
import UserAvatar from '../../../components/UserAvatar.vue';
import { useMessage } from '../../../composables/useMessage';
import { getFailureReasonHint, getFailureReasonLabel } from '../failure';
import StatusBadge from '../components/StatusBadge.vue';
import { formatDateTime } from '../formatters';
import type { AuthUser } from '../../../types/auth';
import type { AgentRun, Bug } from '../../../types/bugs';

const props = defineProps<{
  bug: Bug | null;
  isLoading: boolean;
  isSubmitting: boolean;
  users: AuthUser[];
  currentUser: AuthUser | null;
}>();

const emit = defineEmits<{
  cancel: [];
  delete: [];
  navigate: [hash: string];
  qaAccept: [];
  qaReject: [feedback: string];
  resolve: [];
  assign: [assigneeId: string | null];
  assignToMe: [];
  handoff: [detail?: string];
  handoffDelivery: [];
  startAgent: [];
}>();

const qaFeedback = ref('');
const selectedRunId = ref<string | null>(null);
const selectedDiffRunId = ref<string | null>(null);
const handoffDetail = ref('');
const logContentRef = ref<HTMLElement | null>(null);
const shouldFollowLogTail = ref(true);
const isActionMenuOpen = ref(false);
const actionMenuRef = ref<HTMLElement | null>(null);
const message = useMessage();

const assigneeOptions = computed(() => [
  { label: '未指派', value: '' },
  ...props.users.map((user) => ({
    label: `${user.displayName || user.username} · ${roleLabel(user.role)}`,
    value: user.id,
  })),
]);


const qaRejectTemplates = [
  { label: '仍未修复', text: '仍未修复：按照原复现步骤操作后，问题仍然存在。\n补充现象：' },
  { label: '出现新问题', text: '出现新问题：本轮修复后出现新的异常或回归。\n新问题表现：' },
  { label: '样式异常', text: '样式异常：页面布局、颜色、间距或响应式表现仍不符合预期。\n异常位置：' },
  { label: '补充复现', text: '复现步骤补充：\n1. \n2. \n实际结果：\n期望结果：' },
];
const bugIdShort = computed(() => props.bug?.id.slice(0, 8) || '');

const isManualIntervention = computed(() => Boolean(props.bug?.manualProcessing));
const canStartAgent = computed(() => !isManualIntervention.value && (props.bug?.status === 'PENDING' || props.bug?.status === 'FAILED' || props.bug?.status === 'QA_REJECTED'));
const canEditBug = computed(() => props.bug?.status === 'PENDING' || props.bug?.status === 'FAILED' || props.bug?.status === 'QA_REJECTED');
const isAgentProcessing = computed(() => Boolean(props.bug && props.bug.status === 'PROCESSING' && !props.bug.manualProcessing));
const canCancelBug = computed(() => Boolean(props.bug && !isAgentProcessing.value && !['RESOLVED', 'CANCELED'].includes(props.bug.status)));
const canResolveManually = computed(() => Boolean(props.bug && !isAgentProcessing.value && !['RESOLVED', 'CANCELED'].includes(props.bug.status)));
const canDeleteBug = computed(() => Boolean(props.bug && !isAgentProcessing.value));
const canSubmitQaReject = computed(() => qaFeedback.value.trim().length > 0 && !props.isSubmitting);
const canManageAssignee = computed(() => Boolean(props.currentUser) && props.users.length > 0 && !props.isSubmitting);
const canAcceptQa = computed(() => Boolean(
  props.bug
  && props.currentUser?.role === 'TESTER'
  && props.bug.status === 'PENDING_QA'
));
const canHandoffDelivery = computed(() => Boolean(
  props.bug
  && props.currentUser?.role === 'DEVELOPER'
  && props.bug.status === 'PENDING_QA'
  && !props.bug.manualProcessing
  && props.bug.branchName
  && props.bug.commitSha,
));
const breadcrumbItems = computed(() => {
  if (!props.bug) {
    return [{ label: '项目管理', to: '/projects' }, { label: 'Bug 详情' }];
  }

  return [
    { label: '项目管理', to: '/projects' },
    { label: props.bug.projectVersion?.project?.name || props.bug.projectKey, to: `/projects/${props.bug.projectKey}` },
    { label: 'Bug 详情' },
  ];
});
const qaStageSteps = computed(() => buildStageSteps(props.bug));
const latestSuccessfulRun = computed(() => props.bug?.runs?.find((run) => run.status === 'SUCCESS') || props.bug?.runs?.[0] || null);
const latestChangedFiles = computed(() => normalizeChangedFiles(latestSuccessfulRun.value?.changedFiles));
const selectedRun = computed(() => {
  if (!selectedRunId.value) {
    return null;
  }

  return props.bug?.runs?.find((run) => run.id === selectedRunId.value) || null;
});
const selectedDiffRun = computed(() => {
  if (!selectedDiffRunId.value) {
    return null;
  }

  return props.bug?.runs?.find((run) => run.id === selectedDiffRunId.value) || null;
});
const isLogModalOpen = computed({
  get: () => selectedRunId.value !== null,
  set: (value: boolean) => {
    if (!value) {
      selectedRunId.value = null;
    }
  },
});
const isDiffModalOpen = computed({
  get: () => selectedDiffRunId.value !== null,
  set: (value: boolean) => {
    if (!value) {
      selectedDiffRunId.value = null;
    }
  },
});
const selectedDiffHtml = computed(() => {
  const diffText = selectedDiffRun.value?.diffText;
  if (!diffText) {
    return '';
  }

  return diffToHtml(diffText, {
    drawFileList: true,
    matching: 'lines',
    outputFormat: 'side-by-side',
  });
});

onMounted(() => {
  document.addEventListener('click', handleDocumentClick);
});

onUnmounted(() => {
  document.removeEventListener('click', handleDocumentClick);
});

watch(
  () => props.bug,
  (bug) => {
    qaFeedback.value = '';
    handoffDetail.value = bug?.failureDetail || '';
  },
  { immediate: true },
);


watch(
  () => selectedRun.value?.logs,
  async () => {
    if (!isLogModalOpen.value || !shouldFollowLogTail.value) {
      return;
    }

    await nextTick();
    scrollLogToBottom();
  },
);

watch(
  () => selectedRunId.value,
  async (runId) => {
    shouldFollowLogTail.value = true;
    if (!runId) {
      return;
    }

    await nextTick();
    scrollLogToBottom();
  },
);

function submitQaReject() {
  const feedback = qaFeedback.value.trim();
  if (!feedback) {
    return;
  }

  emit('qaReject', feedback);
}

function personName(user: AuthUser | null | undefined) {
  return user?.displayName || user?.username || '未记录';
}

function toggleActionMenu() {
  isActionMenuOpen.value = !isActionMenuOpen.value;
}

function closeActionMenu() {
  isActionMenuOpen.value = false;
}

function roleLabel(role: AuthUser['role'] | undefined) {
  if (role === 'ADMIN') {
    return '管理员';
  }

  if (role === 'DEVELOPER') {
    return '研发';
  }

  if (role === 'TESTER') {
    return '测试';
  }

  return '未知角色';
}


function submitManualHandoff() {
  emit('handoff', handoffDetail.value.trim() || undefined);
}

function confirmQaAccept() {
  if (!props.bug) {
    return;
  }

  const message = props.bug.manualProcessing
    ? '该 Bug 已移交人工处理，验收通过只会关闭 Bug，不会执行自动合并。确认继续？'
    : '系统将把当前修复分支合并到目标分支，合并成功后 Bug 自动关闭。确认继续？';
  const confirmed = window.confirm(message);
  if (!confirmed) {
    return;
  }

  emit('qaAccept');
}


function confirmHandoffDelivery() {
  if (!props.bug) {
    return;
  }

  const confirmed = window.confirm('该操作只会推送修复分支，不会合并目标分支；成功后本地工作区会被清理，后续发布、合并由开发人员人工处理。确认继续？');
  if (!confirmed) {
    return;
  }

  emit('handoffDelivery');
}

async function copyText(text: string | null | undefined, successLabel: string) {
  if (!text) {
    return;
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopyText(text);
    }
    message.showMessage(`已复制${successLabel}`, 'success');
  } catch {
    message.showMessage('复制失败，请手动复制', 'error');
  }
}

function fallbackCopyText(text: string) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', 'true');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

function applyQaRejectTemplate(template: string) {
  if (!qaFeedback.value.trim()) {
    qaFeedback.value = template;
    return;
  }

  qaFeedback.value = `${qaFeedback.value.trim()}\n\n${template}`;
}

function normalizeChangedFiles(value: unknown) {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  }

  if (typeof value === 'string') {
    try {
      return normalizeChangedFiles(JSON.parse(value));
    } catch {
      return value.split('\n').map((item) => item.trim()).filter(Boolean);
    }
  }

  return [];
}

function buildStageSteps(bug: Bug | null) {
  const hasRun = Boolean(bug?.runs?.length);
  const latestRun = bug?.runs?.[0];
  const runSuccess = latestRun?.status === 'SUCCESS';
  const runFailed = latestRun?.status === 'FAILED' || bug?.status === 'FAILED';

  return [
    {
      label: '准备工作区',
      state: hasRun ? 'done' : 'pending',
    },
    {
      label: 'Codex 修复',
      state: bug?.status === 'PROCESSING' ? 'active' : runFailed ? 'failed' : runSuccess || isDelivered(bug) ? 'done' : 'pending',
    },
    {
      label: '验证',
      state: runFailed ? 'failed' : runSuccess || isDelivered(bug) ? 'done' : 'pending',
    },
    {
      label: '预览部署',
      state: bug?.previewUrl ? 'done' : bug?.status === 'PENDING_QA' ? 'active' : 'pending',
    },
    {
      label: '等待验收',
      state: bug?.status === 'PENDING_QA' ? 'active' : bug?.status === 'RESOLVED' ? 'done' : bug?.status === 'QA_REJECTED' ? 'failed' : 'pending',
    },
    {
      label: '自动合并',
      state: bug?.status === 'RESOLVED' ? 'done' : 'pending',
    },
  ];
}


function isDelivered(bug: Bug | null) {
  return Boolean(bug && ['PENDING_QA', 'QA_REJECTED', 'RESOLVED'].includes(bug.status));
}

function stageClass(state: string) {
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

function formatFileSize(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }

  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function runStageSummary(run: AgentRun) {
  const lines = run.logs
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && /任务|工作区|Codex|验证|预览|交付|失败|完成|合并|部署/.test(line));

  return lines.slice(-3).join('\n') || run.errorMessage || '暂无关键阶段摘要';
}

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

function confirmDelete() {
  if (!props.bug || !window.confirm(`确认删除「${props.bug.title}」？相关 Agent 工作区也会一并清理。`)) {
    return;
  }

  emit('delete');
}


function handleLogScroll(event: Event) {
  const target = event.currentTarget as HTMLElement;
  shouldFollowLogTail.value = isScrolledNearBottom(target);
}

function isScrolledNearBottom(element: HTMLElement) {
  return element.scrollHeight - element.scrollTop - element.clientHeight <= 24;
}

function scrollLogToBottom() {
  const element = logContentRef.value;
  if (!element) {
    return;
  }

  element.scrollTop = element.scrollHeight;
}

function openRunLogs(run: AgentRun) {
  selectedRunId.value = run.id;
}

function openRunDiff(run: AgentRun) {
  selectedDiffRunId.value = run.id;
}

function handleDocumentClick(event: MouseEvent) {
  if (!isActionMenuOpen.value) {
    return;
  }

  const target = event.target;
  if (target instanceof Node && actionMenuRef.value?.contains(target)) {
    return;
  }

  closeActionMenu();
}
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <BreadcrumbHeader
      :items="breadcrumbItems"
      description="查看缺陷上下文、Agent 执行、代码交付与测试验收状态。"
      @navigate="emit('navigate', $event)"
    >
      <template #actions>
        <BaseButton @click="emit('navigate', '__back__')">
          返回列表
        </BaseButton>
      </template>
    </BreadcrumbHeader>

    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载 Bug 详情...</div>
    <div v-else-if="!bug" class="px-6 py-12 text-center text-sm text-slate-500">未找到该 Bug。</div>

    <div v-else class="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,360px)] gap-6 p-6 max-xl:grid-cols-1">
      <article class="min-w-0">
        <div class="min-w-0 rounded-lg border border-slate-200 bg-white p-5">
          <div class="flex min-w-0 flex-wrap items-center gap-3">
            <StatusBadge :status="bug.status" />
            <span v-if="isManualIntervention" class="rounded-full bg-amber-50 px-2.5 py-1 text-xs text-amber-700 font-medium ring-1 ring-amber-200">人工处理</span>
            <span class="group inline-flex min-w-0 items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-500" :title="bug.id">
              #{{ bugIdShort }}
              <button
                class="inline-flex h-4 w-4 items-center justify-center text-slate-400 opacity-0 transition group-hover:opacity-100 hover:text-slate-700"
                type="button"
                title="复制 Bug ID"
                aria-label="复制 Bug ID"
                @click.stop="copyText(bug.id, 'Bug ID')"
              >
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" stroke="currentColor" stroke-width="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </span>
          </div>
          <h2 class="mt-3 break-words text-2xl text-slate-900 font-semibold leading-9">{{ bug.title }}</h2>
          <div class="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <BaseButton v-if="canStartAgent" variant="primary" :disabled="isSubmitting" @click="emit('startAgent')">
              开始自动修复
            </BaseButton>
            <BaseButton v-if="!canStartAgent && canResolveManually" variant="primary" :disabled="isSubmitting" @click="emit('resolve')">
              标记解决
            </BaseButton>
            <BaseButton v-if="canEditBug" :disabled="isSubmitting" @click="emit('navigate', `/bugs/${bug.id}/edit`)">
              编辑
            </BaseButton>
            <BaseButton v-if="canCancelBug" variant="ghost" :disabled="isSubmitting" @click="emit('cancel')">
              关闭 Bug
            </BaseButton>
            <div v-if="canDeleteBug" ref="actionMenuRef" class="relative">
              <button
                class="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-300"
                type="button"
                :aria-expanded="isActionMenuOpen"
                aria-haspopup="menu"
                title="更多操作"
                @click.stop="toggleActionMenu"
              >
                <svg class="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="5" cy="12" r="1.8" />
                  <circle cx="12" cy="12" r="1.8" />
                  <circle cx="19" cy="12" r="1.8" />
                </svg>
              </button>
              <div
                v-if="isActionMenuOpen"
                class="absolute right-0 top-full z-30 mt-2 w-40 rounded-xl border border-slate-200/70 bg-white p-1.5 shadow-xl shadow-slate-900/10 ring-1 ring-black/5"
                role="menu"
                @click.stop
              >
                <button
                  class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-500 transition hover:bg-red-50/80 disabled:cursor-not-allowed disabled:opacity-50"
                  type="button"
                  :disabled="isSubmitting"
                  @click="closeActionMenu(); confirmDelete()"
                >
                  <svg class="h-4 w-4 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M4 7h16" />
                    <path d="M10 11v6" />
                    <path d="M14 11v6" />
                    <path d="M6 7l1 13h10l1-13" />
                    <path d="M9 7V4h6v3" />
                  </svg>
                  删除 Bug
                </button>
              </div>
            </div>
          </div>
        </div>

        <dl class="mt-5 grid grid-cols-3 gap-x-6 gap-y-5 rounded-xl bg-slate-50/80 p-5 ring-1 ring-black/5 max-lg:grid-cols-2 max-sm:grid-cols-1">
          <div>
            <dt class="text-xs text-slate-500 font-medium">报告人</dt>
            <dd class="mt-2 flex min-w-0 items-center gap-2" :title="personName(bug.reporter)">
              <UserAvatar :user="bug.reporter" size="sm" />
              <span class="truncate text-sm text-slate-900 font-semibold">{{ personName(bug.reporter) }}</span>
            </dd>
          </div>
          <div>
            <dt class="flex items-center justify-between gap-2 text-xs text-slate-500 font-medium">
              <span>经办人</span>
              <button
                v-if="currentUser && canManageAssignee"
                type="button"
                class="rounded-md px-2 py-0.5 text-xs text-brand-600 font-medium transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent"
                :disabled="isSubmitting || bug.assigneeId === currentUser.id"
                @click="emit('assignToMe')"
              >
                分配给我
              </button>
            </dt>
            <dd class="mt-2">
              <div v-if="canManageAssignee" class="flex min-w-0 items-center gap-2">
                <UserAvatar :user="bug.assignee" size="sm" />
                <BaseSelect
                  class="min-w-34 flex-1"
                  size="sm"
                  :model-value="bug.assigneeId || ''"
                  :options="assigneeOptions"
                  :disabled="isSubmitting"
                  @change="emit('assign', $event || null)"
                />
              </div>
              <span v-else class="flex min-w-0 items-center gap-2" :title="personName(bug.assignee)">
                <UserAvatar :user="bug.assignee" size="sm" />
                <span class="truncate text-sm text-slate-900 font-semibold">{{ personName(bug.assignee) }}</span>
              </span>
            </dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500 font-medium">项目</dt>
            <dd class="mt-1 truncate text-sm text-slate-900 font-semibold">{{ bug.projectVersion?.project?.name || bug.projectKey }}</dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500 font-medium">项目版本</dt>
            <dd class="mt-1 truncate text-sm text-slate-900 font-semibold">{{ bug.projectVersion?.name || '未绑定版本' }}</dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500 font-medium">目标分支</dt>
            <dd class="mt-1 truncate text-sm text-slate-900 font-semibold">{{ bug.targetBranch }}</dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500 font-medium">重试次数</dt>
            <dd class="mt-1 text-sm text-slate-900 font-semibold">{{ bug.retryCount }} / {{ bug.maxRetries }}</dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500 font-medium">创建时间</dt>
            <dd class="mt-1 whitespace-nowrap text-sm text-slate-900 font-semibold">{{ formatDateTime(bug.createdAt) }}</dd>
          </div>
        </dl>

        <section v-if="!isManualIntervention" class="mt-5 rounded-lg border border-slate-200 bg-white p-5">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-base text-slate-900 font-semibold">修复阶段进度</h3>
            <span class="text-xs text-slate-500">从工作区准备到自动合并</span>
          </div>
          <div class="mt-4 grid grid-cols-6 gap-2 max-xl:grid-cols-3 max-sm:grid-cols-2">
            <div
              v-for="step in qaStageSteps"
              :key="step.label"
              class="rounded-lg border px-3 py-2 text-center text-xs font-medium"
              :class="stageClass(step.state)"
            >
              {{ step.label }}
            </div>
          </div>
        </section>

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
      </article>

      <aside class="grid min-w-0 max-w-full h-fit gap-5">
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
                  @click="copyText(bug.branchName, '修复分支')"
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
                  @click="copyText(bug.commitSha, '提交 SHA')"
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

        <section v-if="isManualIntervention" class="min-w-0 rounded-lg border border-amber-100 bg-amber-50/60 p-4">
          <div class="flex items-start gap-3">
            <span class="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
                <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
              </svg>
            </span>
            <div class="min-w-0">
              <h3 class="text-sm text-amber-900 font-semibold">人工接管</h3>
              <p class="mt-1 text-sm text-amber-800 leading-6">修复分支已推送，后续发布/合并由研发处理；测试验收通过只关闭 Bug。</p>
              <p v-if="bug.failureDetail" class="mt-2 whitespace-pre-wrap break-words text-sm text-amber-800/90 leading-6">{{ bug.failureDetail }}</p>
            </div>
          </div>
        </section>

        <section v-if="!isManualIntervention && (bug.status === 'FAILED' || bug.failureReason)" class="min-w-0 rounded-lg border border-red-100 bg-red-50/40 p-5">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-base text-red-900 font-semibold">失败诊断</h3>
            <span class="rounded-full bg-white px-2.5 py-1 text-xs text-red-700 font-medium">{{ getFailureReasonLabel(bug.failureReason) }}</span>
          </div>
          <p class="mt-3 text-sm text-red-700 leading-6">{{ getFailureReasonHint(bug.failureReason) }}</p>
          <p v-if="bug.failureDetail" class="mt-3 whitespace-pre-wrap break-words rounded-md bg-white px-3 py-2 text-sm text-red-700 leading-6">{{ bug.failureDetail }}</p>
          <div class="mt-4 grid gap-3 border-t border-red-100 pt-4">
            <p class="text-xs text-red-700 font-medium">人工处理</p>
            <textarea
              v-model="handoffDetail"
              class="min-h-20 rounded-md border border-red-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
              placeholder="补充处理说明，例如权限缺失、冲突文件、构建失败命令等。"
            />
            <BaseButton variant="danger" :disabled="isSubmitting" @click="submitManualHandoff">
              标记为人工处理
            </BaseButton>
          </div>
        </section>

        <section class="min-w-0 rounded-lg border border-slate-200 p-5">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-base text-slate-900 font-semibold">测试验收</h3>
          </div>
          <p v-if="bug.qaFeedback" class="mt-4 whitespace-pre-wrap break-words rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700 leading-6">
            {{ bug.qaFeedback }}
          </p>
          <div v-if="bug.agentSummary && bug.status === 'QA_REJECTED'" class="mt-4 whitespace-pre-wrap break-words rounded-md border border-amber-100 bg-amber-50 px-3 py-2 text-sm text-amber-800 leading-6">
            {{ bug.agentSummary }}
          </div>
          <div v-if="bug.status === 'PENDING_QA'" class="mt-4 grid gap-3">
            <div v-if="bug.agentSummary" class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <p class="text-xs text-slate-500 font-medium">Agent 修复摘要</p>
              <p class="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700 leading-6">{{ bug.agentSummary }}</p>
            </div>
            <div v-if="latestChangedFiles.length" class="rounded-lg border border-slate-200 bg-white px-3 py-2">
              <p class="text-xs text-slate-500 font-medium">修改文件</p>
              <div class="mt-2 flex flex-wrap gap-2">
                <span v-for="file in latestChangedFiles" :key="file" class="max-w-full truncate rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600" :title="file">{{ file }}</span>
              </div>
            </div>
            <BaseButton v-if="latestSuccessfulRun?.diffText" @click="openRunDiff(latestSuccessfulRun)">
              查看代码变更
            </BaseButton>
            <a
              v-if="bug.previewUrl"
              class="inline-flex items-center justify-center rounded-md bg-brand-600 px-4 py-2.5 text-sm text-white font-semibold hover:bg-brand-700"
              :href="bug.previewUrl"
              target="_blank"
              rel="noreferrer"
            >
              打开验收页面
            </a>
            <BaseButton
              v-if="canHandoffDelivery"
              variant="primary"
              :disabled="isSubmitting"
              @click="confirmHandoffDelivery"
            >
              推送修复分支
            </BaseButton>
            <BaseButton
              v-else-if="canAcceptQa"
              variant="success"
              :disabled="isSubmitting || (!isManualIntervention && !bug.previewUrl)"
              @click="confirmQaAccept"
            >
              {{ isManualIntervention ? '验收通过并关闭 Bug' : '验收通过并合并代码' }}
            </BaseButton>
            <p v-else class="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-500">
              当前角色无可用的验收操作。
            </p>
            <template v-if="canAcceptQa">
              <div class="rounded-lg bg-slate-50 p-3">
                <p class="text-xs text-slate-500 font-medium">验收不通过反馈模板</p>
                <div class="mt-2 flex flex-wrap gap-2">
                  <BaseButton
                    v-for="template in qaRejectTemplates"
                    :key="template.label"
                    size="sm"
                    @click="applyQaRejectTemplate(template.text)"
                  >
                    {{ template.label }}
                  </BaseButton>
                </div>
              </div>
              <textarea
                v-model="qaFeedback"
                class="min-h-28 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                :placeholder="isManualIntervention ? '请输入验收不通过原因，人工处理场景不会自动重新触发 AI。' : '请选择模板或输入验收不通过原因，Agent 下次会参考该反馈继续修复。'"
              />
              <BaseButton variant="danger" :disabled="!canSubmitQaReject" @click="submitQaReject">
                {{ isManualIntervention ? '验收不通过，退回人工处理' : '验收不通过，进入下一轮修复' }}
              </BaseButton>
            </template>
          </div>
          <p v-else class="mt-3 text-sm text-slate-500">交付后会进入测试验收，未通过时可携带反馈重新触发 Agent。</p>
        </section>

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
                  @click="copyText(bug.repoUrl, '仓库路径')"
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

        <section class="min-w-0 rounded-xl border border-slate-800 bg-slate-950 p-5 shadow-lg shadow-slate-900/10">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-base text-white font-semibold">Agent 执行记录</h3>
            <span class="rounded-full bg-slate-800 px-2.5 py-1 font-mono text-[11px] text-slate-400">{{ bug.runs?.length || 0 }} runs</span>
          </div>
          <div v-if="!bug.runs?.length" class="mt-3 text-sm text-slate-400">暂无执行记录。</div>
          <div v-else class="mt-4 grid min-w-0 gap-3">
            <div
              v-for="run in bug.runs"
              :key="run.id"
              class="min-w-0 rounded-lg border border-slate-800 bg-slate-900/80 p-4 text-left font-mono transition hover:border-slate-700 hover:bg-slate-900"
              role="button"
              tabindex="0"
              @click="openRunLogs(run)"
              @keydown.enter="openRunLogs(run)"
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
                  @click.stop="openRunDiff(run)"
                >
                  查看代码变更
                </BaseButton>
              </div>
            </div>
          </div>
        </section>
      </aside>
    </div>
    <BaseModal v-model="isLogModalOpen" title="Agent 执行日志" width-class="max-w-5xl">
      <div v-if="selectedRun" class="grid gap-4">
        <dl class="grid grid-cols-3 gap-3 rounded-lg bg-slate-50 p-4 text-sm max-md:grid-cols-1">
          <div>
            <dt class="text-xs text-slate-500 font-medium">状态</dt>
            <dd class="mt-1 text-slate-900 font-semibold">{{ selectedRun.status }}</dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500 font-medium">开始时间</dt>
            <dd class="mt-1 text-slate-900 font-semibold">{{ formatDateTime(selectedRun.startedAt) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500 font-medium">结束时间</dt>
            <dd class="mt-1 text-slate-900 font-semibold">{{ selectedRun.finishedAt ? formatDateTime(selectedRun.finishedAt) : '未结束' }}</dd>
          </div>
        </dl>
        <p v-if="selectedRun.errorMessage" class="whitespace-pre-wrap break-words rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
          {{ selectedRun.errorMessage }}
        </p>
        <pre ref="logContentRef" class="max-h-[68vh] overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-950 p-4 text-xs text-slate-100 leading-5" @scroll="handleLogScroll">{{ selectedRun.logs || '暂无日志' }}</pre>
      </div>
    </BaseModal>
    <BaseModal v-model="isDiffModalOpen" title="代码变更预览" width-class="max-w-7xl">
      <div v-if="selectedDiffRun" class="grid gap-4">
        <dl class="grid grid-cols-4 gap-3 rounded-lg bg-slate-50 p-4 text-sm max-lg:grid-cols-2 max-sm:grid-cols-1">
          <div>
            <dt class="text-xs text-slate-500 font-medium">状态</dt>
            <dd class="mt-1 text-slate-900 font-semibold">{{ selectedDiffRun.status }}</dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500 font-medium">修复分支</dt>
            <dd class="mt-1 truncate text-slate-900 font-semibold" :title="selectedDiffRun.branchName">{{ selectedDiffRun.branchName }}</dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500 font-medium">开始时间</dt>
            <dd class="mt-1 text-slate-900 font-semibold">{{ formatDateTime(selectedDiffRun.startedAt) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-slate-500 font-medium">Diff 状态</dt>
            <dd class="mt-1 text-slate-900 font-semibold">{{ selectedDiffRun.diffTooLarge ? '变更过大，已截断' : '完整快照' }}</dd>
          </div>
        </dl>
        <p v-if="selectedDiffRun.diffTooLarge" class="rounded-md border border-amber-100 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          本次代码变更超过平台保存上限，页面仅展示提示信息；请在本地检出修复分支查看完整 diff。
        </p>
        <div
          v-if="selectedDiffHtml"
          class="max-h-[72vh] overflow-auto rounded-lg border border-slate-200 bg-white p-3 text-sm"
          v-html="selectedDiffHtml"
        />
        <p v-else class="rounded-md bg-slate-50 px-3 py-8 text-center text-sm text-slate-500">暂无代码变更快照。</p>
      </div>
    </BaseModal>
  </section>
</template>
