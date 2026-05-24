<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseModal from '../../../components/BaseModal.vue';
import QaStatusBadge from '../components/QaStatusBadge.vue';
import { failureReasonOptions, getFailureReasonHint, getFailureReasonLabel } from '../failure';
import StatusBadge from '../components/StatusBadge.vue';
import { formatDateTime } from '../formatters';
import type { AuthUser } from '../../../types/auth';
import type { AgentRun, Bug, BugFailureReason } from '../../../types/bugs';

const props = defineProps<{
  bug: Bug | null;
  isLoading: boolean;
  isSubmitting: boolean;
  enableMockAgent: boolean;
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
  savePreviewUrl: [previewUrl: string];
  assign: [assigneeId: string | null];
  handoff: [reason: BugFailureReason, detail?: string];
  startAgent: [runner?: 'MOCK' | 'CODEX', mockResult?: 'SUCCESS' | 'FAILED'];
}>();

const qaFeedback = ref('');
const previewUrlInput = ref('');
const selectedRun = ref<AgentRun | null>(null);
const handoffReason = ref<BugFailureReason>('MANUAL_HANDOFF');
const handoffDetail = ref('');

const handoffReasonOptions = failureReasonOptions.filter((option): option is { label: string; value: BugFailureReason } => option.value !== 'ALL');

const qaRejectTemplates = [
  { label: '仍未修复', text: '仍未修复：按照原复现步骤操作后，问题仍然存在。\n补充现象：' },
  { label: '出现新问题', text: '出现新问题：本轮修复后出现新的异常或回归。\n新问题表现：' },
  { label: '样式异常', text: '样式异常：页面布局、颜色、间距或响应式表现仍不符合预期。\n异常位置：' },
  { label: '补充复现', text: '复现步骤补充：\n1. \n2. \n实际结果：\n期望结果：' },
];

const canStartAgent = computed(() => props.bug?.status === 'PENDING' || props.bug?.status === 'FAILED' || props.bug?.qaStatus === 'REJECTED');
const canEditBug = computed(() => props.bug?.status === 'PENDING' || props.bug?.status === 'FAILED');
const canCancelBug = computed(() => Boolean(props.bug && !['PROCESSING', 'RESOLVED', 'CANCELED'].includes(props.bug.status)));
const canResolveManually = computed(() => Boolean(props.bug && !['RESOLVED', 'PROCESSING', 'CANCELED'].includes(props.bug.status)));
const canDeleteBug = computed(() => Boolean(props.bug && props.bug.status !== 'PROCESSING'));
const canSubmitQaReject = computed(() => qaFeedback.value.trim().length > 0 && !props.isSubmitting);
const canEditPreviewUrl = computed(() => Boolean(props.bug && !['PROCESSING', 'CANCELED'].includes(props.bug.status)));
const canSubmitPreviewUrl = computed(() => previewUrlInput.value.trim().length > 0 && previewUrlInput.value.trim() !== (props.bug?.previewUrl || '') && !props.isSubmitting);
const canManageAssignee = computed(() => props.currentUser?.role === 'ADMIN' && props.users.length > 0 && !props.isSubmitting);
const qaStageSteps = computed(() => buildStageSteps(props.bug));
const isLogModalOpen = computed({
  get: () => selectedRun.value !== null,
  set: (value: boolean) => {
    if (!value) {
      selectedRun.value = null;
    }
  },
});

watch(
  () => props.bug,
  (bug) => {
    qaFeedback.value = '';
    previewUrlInput.value = bug?.previewUrl || '';
    handoffReason.value = bug?.failureReason || 'MANUAL_HANDOFF';
    handoffDetail.value = bug?.failureDetail || '';
  },
  { immediate: true },
);

function submitQaReject() {
  const feedback = qaFeedback.value.trim();
  if (!feedback) {
    return;
  }

  emit('qaReject', feedback);
}

function submitPreviewUrl() {
  const previewUrl = previewUrlInput.value.trim();
  if (!previewUrl) {
    return;
  }

  emit('savePreviewUrl', previewUrl);
}

function personName(user: AuthUser | null | undefined) {
  return user?.displayName || user?.username || '未记录';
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

function handleAssigneeChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  emit('assign', target.value || null);
}



function submitManualHandoff() {
  emit('handoff', handoffReason.value, handoffDetail.value.trim() || undefined);
}

function confirmQaAccept() {
  if (!props.bug) {
    return;
  }

  const confirmed = window.confirm('确认验收通过？通过后系统会自动合并修复分支到目标分支，合并成功后 Bug 将进入已完成状态。');
  if (!confirmed) {
    return;
  }

  emit('qaAccept');
}

function applyQaRejectTemplate(template: string) {
  if (!qaFeedback.value.trim()) {
    qaFeedback.value = template;
    return;
  }

  qaFeedback.value = `${qaFeedback.value.trim()}\n\n${template}`;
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
      state: bug?.status === 'PROCESSING' ? 'active' : runFailed ? 'failed' : runSuccess || bug?.qaStatus !== 'NOT_READY' ? 'done' : 'pending',
    },
    {
      label: '验证',
      state: runFailed ? 'failed' : runSuccess || bug?.qaStatus !== 'NOT_READY' ? 'done' : 'pending',
    },
    {
      label: '预览部署',
      state: bug?.previewUrl ? 'done' : bug?.qaStatus === 'PENDING_QA' ? 'active' : 'pending',
    },
    {
      label: '等待验收',
      state: bug?.qaStatus === 'PENDING_QA' ? 'active' : bug?.qaStatus === 'ACCEPTED' ? 'done' : bug?.qaStatus === 'REJECTED' ? 'failed' : 'pending',
    },
    {
      label: '自动合并',
      state: bug?.qaStatus === 'ACCEPTED' || bug?.status === 'RESOLVED' ? 'done' : 'pending',
    },
  ];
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

function runStageSummary(run: AgentRun) {
  const lines = run.logs
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && /任务|工作区|Codex|验证|预览|交付|失败|完成|合并|部署/.test(line));

  return lines.slice(-3).join('\n') || run.errorMessage || '暂无关键阶段摘要';
}

function confirmDelete() {
  if (!props.bug || !window.confirm(`确认删除「${props.bug.title}」？相关 Agent 工作区也会一并清理。`)) {
    return;
  }

  emit('delete');
}

function openRunLogs(run: AgentRun) {
  selectedRun.value = run;
}
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <div class="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 max-sm:flex-col max-sm:items-start">
      <div>
        <h1 class="text-xl text-slate-900 font-semibold">Bug 详情</h1>
        <p class="mt-1 text-sm text-slate-500">查看缺陷上下文、Agent 执行、代码交付与测试验收状态。</p>
      </div>
      <button
        class="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 font-medium hover:bg-slate-50"
        type="button"
        @click="emit('navigate', '/bugs')"
      >
        返回列表
      </button>
    </div>

    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载 Bug 详情...</div>
    <div v-else-if="!bug" class="px-6 py-12 text-center text-sm text-slate-500">未找到该 Bug。</div>

    <div v-else class="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,360px)] gap-6 p-6 max-xl:grid-cols-1">
      <article class="min-w-0">
        <div class="grid grid-cols-[minmax(0,1fr)_220px] gap-5 max-lg:grid-cols-1">
          <div class="min-w-0 rounded-lg border border-slate-200 bg-white p-5">
            <div class="flex min-w-0 flex-wrap items-center gap-3">
              <StatusBadge :status="bug.status" />
              <QaStatusBadge :status="bug.qaStatus" />
              <span class="min-w-0 truncate text-xs text-slate-500">{{ bug.id }}</span>
            </div>
            <h2 class="mt-3 break-words text-2xl text-slate-900 font-semibold leading-9">{{ bug.title }}</h2>
          </div>

          <aside class="h-fit rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div class="grid gap-2">
              <button
                v-if="canStartAgent"
                class="w-full rounded-md bg-brand-600 px-4 py-2.5 text-sm text-white font-medium hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                :disabled="isSubmitting"
                @click="emit('startAgent')"
              >
                开始自动修复
              </button>
              <button
                v-if="canEditBug"
                class="w-full rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-700 font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                :disabled="isSubmitting"
                @click="emit('navigate', `/bugs/${bug.id}/edit`)"
              >
                编辑
              </button>
              <button
                v-if="canCancelBug"
                class="w-full rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-700 font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                :disabled="isSubmitting"
                @click="emit('cancel')"
              >
                关闭 Bug
              </button>
              <button
                v-if="canResolveManually"
                class="w-full rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-700 font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                :disabled="isSubmitting"
                @click="emit('resolve')"
              >
                标记解决
              </button>
              <button
                v-if="canDeleteBug"
                class="w-full rounded-md border border-red-200 bg-white px-4 py-2.5 text-sm text-red-700 font-medium hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                type="button"
                :disabled="isSubmitting"
                @click="confirmDelete"
              >
                删除 Bug
              </button>
            </div>

            <div v-if="enableMockAgent && canStartAgent" class="mt-3 border-t border-slate-200 pt-3">
              <p class="mb-2 text-xs text-slate-500">开发调试</p>
              <div class="grid grid-cols-2 gap-2">
                <button
                  class="rounded-md border border-amber-200 bg-white px-3 py-2 text-xs text-amber-700 font-medium hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-60"
                  type="button"
                  :disabled="isSubmitting"
                  @click="emit('startAgent', 'MOCK', 'SUCCESS')"
                >
                  Mock 成功
                </button>
                <button
                  class="rounded-md border border-red-200 bg-white px-3 py-2 text-xs text-red-700 font-medium hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                  type="button"
                  :disabled="isSubmitting"
                  @click="emit('startAgent', 'MOCK', 'FAILED')"
                >
                  Mock 失败
                </button>
              </div>
            </div>
          </aside>
        </div>

        <dl class="mt-5 grid grid-cols-3 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
          <div class="rounded-lg bg-slate-50 p-4">
            <dt class="text-xs text-slate-500 font-medium">报告人</dt>
            <dd class="mt-1 truncate text-sm text-slate-900 font-semibold" :title="personName(bug.reporter)">{{ personName(bug.reporter) }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-4">
            <dt class="text-xs text-slate-500 font-medium">经办人</dt>
            <dd class="mt-1">
              <select
                v-if="canManageAssignee"
                class="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
                :value="bug.assigneeId || ''"
                :disabled="isSubmitting"
                @change="handleAssigneeChange"
              >
                <option value="">未指派</option>
                <option v-for="user in users" :key="user.id" :value="user.id">
                  {{ user.displayName || user.username }} · {{ roleLabel(user.role) }}
                </option>
              </select>
              <span v-else class="block truncate text-sm text-slate-900 font-semibold" :title="personName(bug.assignee)">{{ personName(bug.assignee) }}</span>
            </dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-4">
            <dt class="text-xs text-slate-500 font-medium">项目</dt>
            <dd class="mt-1 truncate text-sm text-slate-900 font-semibold">{{ bug.projectVersion?.project?.name || bug.projectKey }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-4">
            <dt class="text-xs text-slate-500 font-medium">项目版本</dt>
            <dd class="mt-1 truncate text-sm text-slate-900 font-semibold">{{ bug.projectVersion?.name || '未绑定版本' }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-4">
            <dt class="text-xs text-slate-500 font-medium">目标分支</dt>
            <dd class="mt-1 truncate text-sm text-slate-900 font-semibold">{{ bug.targetBranch }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-4">
            <dt class="text-xs text-slate-500 font-medium">重试次数</dt>
            <dd class="mt-1 text-sm text-slate-900 font-semibold">{{ bug.retryCount }} / {{ bug.maxRetries }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-4">
            <dt class="text-xs text-slate-500 font-medium">创建时间</dt>
            <dd class="mt-1 whitespace-nowrap text-sm text-slate-900 font-semibold">{{ formatDateTime(bug.createdAt) }}</dd>
          </div>
        </dl>

        <section class="mt-5 rounded-lg border border-slate-200 bg-white p-5">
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

        <div class="mt-6 grid gap-5">
          <section class="min-w-0 rounded-lg border border-slate-200 p-5">
            <h3 class="text-base text-slate-900 font-semibold">缺陷描述</h3>
            <p class="mt-3 whitespace-pre-wrap break-words text-sm text-slate-600 leading-6">{{ bug.description }}</p>
          </section>
          <section class="min-w-0 rounded-lg border border-slate-200 p-5">
            <h3 class="text-base text-slate-900 font-semibold">复现步骤</h3>
            <p class="mt-3 whitespace-pre-wrap break-words text-sm text-slate-600 leading-6">{{ bug.reproduceSteps }}</p>
          </section>
          <div class="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
            <section class="min-w-0 rounded-lg border border-slate-200 p-5">
              <h3 class="text-base text-slate-900 font-semibold">期望结果</h3>
              <p class="mt-3 whitespace-pre-wrap break-words text-sm text-slate-600 leading-6">{{ bug.expectedResult }}</p>
            </section>
            <section class="min-w-0 rounded-lg border border-slate-200 p-5">
              <h3 class="text-base text-slate-900 font-semibold">实际结果</h3>
              <p class="mt-3 whitespace-pre-wrap break-words text-sm text-slate-600 leading-6">{{ bug.actualResult }}</p>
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
              <dd class="mt-1 max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-sm text-slate-700" :title="bug.branchName || ''">{{ bug.branchName || '暂无' }}</dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500 font-medium">提交 SHA</dt>
              <dd class="mt-1 max-w-full overflow-hidden text-ellipsis whitespace-nowrap font-mono text-xs text-slate-700" :title="bug.commitSha || ''">{{ bug.commitSha || '暂无' }}</dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500 font-medium">代码 Review / PR 创建链接</dt>
              <dd class="mt-1 max-w-full overflow-hidden text-ellipsis whitespace-nowrap text-sm" :title="bug.reviewUrl || bug.prUrl || ''">
                <a v-if="bug.reviewUrl || bug.prUrl" class="text-brand-600 hover:text-brand-700" :href="bug.reviewUrl || bug.prUrl || undefined" target="_blank" rel="noreferrer">
                  {{ bug.reviewUrl || bug.prUrl }}
                </a>
                <span v-else class="text-slate-500">暂无</span>
              </dd>
            </div>
            <div>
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
                <span v-else class="text-sm text-amber-600">等待生成或填写验收链接</span>
              </dd>
              <form v-if="canEditPreviewUrl" class="mt-3 grid gap-2" @submit.prevent="submitPreviewUrl">
                <input
                  v-model.trim="previewUrlInput"
                  class="rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                  placeholder="https://staging.example.com/bug/123"
                  type="url"
                />
                <button
                  class="rounded-md border border-brand-200 px-3 py-2 text-sm text-brand-700 font-medium hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-60"
                  type="submit"
                  :disabled="!canSubmitPreviewUrl"
                >
                  {{ bug.previewUrl ? '更新验收链接' : '保存验收链接' }}
                </button>
              </form>
            </div>
          </dl>
        </section>

        <section v-if="bug.status === 'FAILED' || bug.failureReason" class="min-w-0 rounded-lg border border-red-100 bg-red-50/40 p-5">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-base text-red-900 font-semibold">失败诊断</h3>
            <span class="rounded-full bg-white px-2.5 py-1 text-xs text-red-700 font-medium">{{ getFailureReasonLabel(bug.failureReason) }}</span>
          </div>
          <p class="mt-3 text-sm text-red-700 leading-6">{{ getFailureReasonHint(bug.failureReason) }}</p>
          <p v-if="bug.failureDetail" class="mt-3 whitespace-pre-wrap break-words rounded-md bg-white px-3 py-2 text-sm text-red-700 leading-6">{{ bug.failureDetail }}</p>
          <div class="mt-4 grid gap-3 border-t border-red-100 pt-4">
            <p class="text-xs text-red-700 font-medium">转人工处理</p>
            <select
              v-model="handoffReason"
              class="rounded-md border border-red-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
            >
              <option v-for="reason in handoffReasonOptions" :key="reason.value" :value="reason.value">{{ reason.label }}</option>
            </select>
            <textarea
              v-model="handoffDetail"
              class="min-h-20 rounded-md border border-red-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
              placeholder="补充人工处理说明，例如权限缺失、冲突文件、构建失败命令等。"
            />
            <button
              class="rounded-md border border-red-200 bg-white px-4 py-2 text-sm text-red-700 font-medium hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              :disabled="isSubmitting"
              @click="submitManualHandoff"
            >
              标记转人工处理
            </button>
          </div>
        </section>

        <section class="min-w-0 rounded-lg border border-slate-200 p-5">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-base text-slate-900 font-semibold">测试验收</h3>
            <QaStatusBadge :status="bug.qaStatus" />
          </div>
          <p v-if="bug.qaFeedback" class="mt-4 whitespace-pre-wrap break-words rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700 leading-6">
            {{ bug.qaFeedback }}
          </p>
          <div v-if="bug.agentSummary && bug.qaStatus === 'REJECTED'" class="mt-4 whitespace-pre-wrap break-words rounded-md border border-amber-100 bg-amber-50 px-3 py-2 text-sm text-amber-800 leading-6">
            {{ bug.agentSummary }}
          </div>
          <div v-if="bug.qaStatus === 'PENDING_QA'" class="mt-4 grid gap-3">
            <a
              v-if="bug.previewUrl"
              class="inline-flex items-center justify-center rounded-md bg-brand-600 px-4 py-2.5 text-sm text-white font-semibold hover:bg-brand-700"
              :href="bug.previewUrl"
              target="_blank"
              rel="noreferrer"
            >
              打开验收页面
            </a>
            <button
              class="rounded-md bg-emerald-600 px-4 py-2 text-sm text-white font-medium hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              :disabled="isSubmitting"
              @click="confirmQaAccept"
            >
              验收通过并自动合并
            </button>
            <div class="rounded-lg bg-slate-50 p-3">
              <p class="text-xs text-slate-500 font-medium">验收不通过反馈模板</p>
              <div class="mt-2 flex flex-wrap gap-2">
                <button
                  v-for="template in qaRejectTemplates"
                  :key="template.label"
                  class="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-600 hover:border-brand-200 hover:text-brand-700"
                  type="button"
                  @click="applyQaRejectTemplate(template.text)"
                >
                  {{ template.label }}
                </button>
              </div>
            </div>
            <textarea
              v-model="qaFeedback"
              class="min-h-28 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              placeholder="请选择模板或输入验收不通过原因，Agent 下次会参考该反馈继续修复。"
            />
            <button
              class="rounded-md border border-red-200 px-4 py-2 text-sm text-red-700 font-medium hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              :disabled="!canSubmitQaReject"
              @click="submitQaReject"
            >
              验收不通过，进入下一轮修复
            </button>
          </div>
          <p v-else class="mt-3 text-sm text-slate-500">交付后会进入测试验收，未通过时可携带反馈重新触发 Agent。</p>
        </section>

        <section class="min-w-0 rounded-lg border border-slate-200 p-5">
          <h3 class="text-base text-slate-900 font-semibold">项目上下文</h3>
          <dl class="mt-4 grid gap-4">
            <div>
              <dt class="text-xs text-slate-500 font-medium">仓库</dt>
              <dd class="mt-1 max-h-20 overflow-auto break-all text-sm text-slate-700">{{ bug.repoUrl }}</dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500 font-medium">环境</dt>
              <dd class="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{{ bug.environment }}</dd>
            </div>
          </dl>
        </section>

        <section class="min-w-0 rounded-lg border border-slate-200 p-5">
          <h3 class="text-base text-slate-900 font-semibold">Agent 执行记录</h3>
          <div v-if="!bug.runs?.length" class="mt-3 text-sm text-slate-500">暂无执行记录。</div>
          <div v-else class="mt-4 grid min-w-0 gap-3">
            <button
              v-for="run in bug.runs"
              :key="run.id"
              class="min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-4 text-left hover:border-brand-200 hover:bg-brand-50/40"
              type="button"
              @click="openRunLogs(run)"
            >
              <div class="flex items-center justify-between gap-3">
                <span class="text-sm text-slate-900 font-medium">{{ run.status }}</span>
                <span class="whitespace-nowrap text-xs text-slate-500">{{ formatDateTime(run.startedAt) }}</span>
              </div>
              <p v-if="run.errorMessage" class="mt-2 line-clamp-2 break-words text-xs text-red-600">{{ run.errorMessage }}</p>
              <p class="mt-2 whitespace-pre-wrap break-words text-xs text-slate-500">{{ runStageSummary(run) }}</p>
              <p class="mt-2 text-xs text-brand-600">点击查看完整执行日志</p>
            </button>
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
        <pre class="max-h-[68vh] overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-950 p-4 text-xs text-slate-100 leading-5">{{ selectedRun.logs || '暂无日志' }}</pre>
      </div>
    </BaseModal>
  </section>
</template>
