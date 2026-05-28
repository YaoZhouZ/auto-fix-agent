<script setup lang="ts">
import { html as diffToHtml } from 'diff2html';
import 'diff2html/bundles/css/diff2html.min.css';
import { computed, nextTick, ref, watch } from 'vue';
import BaseButton from '../../../components/BaseButton.vue';
import BaseModal from '../../../components/BaseModal.vue';
import BreadcrumbHeader from '../../../components/BreadcrumbHeader.vue';
import { useMessage } from '../../../composables/useMessage';
import type { AuthUser } from '../../../types/auth';
import type { AgentRun, Bug } from '../../../types/bugs';
import AgentRunListPanel from '../components/AgentRunListPanel.vue';
import BugDeliveryInfoPanel from '../components/BugDeliveryInfoPanel.vue';
import BugDetailContentPanel from '../components/BugDetailContentPanel.vue';
import BugDetailHeaderCard from '../components/BugDetailHeaderCard.vue';
import BugDetailMetaPanel from '../components/BugDetailMetaPanel.vue';
import BugFailurePanel from '../components/BugFailurePanel.vue';
import BugManualHandoffAlert from '../components/BugManualHandoffAlert.vue';
import BugProjectContextPanel from '../components/BugProjectContextPanel.vue';
import BugQaPanel from '../components/BugQaPanel.vue';
import BugStageProgress from '../components/BugStageProgress.vue';
import {
  buildStageSteps,
  normalizeChangedFiles,
  renderMarkdownSummary,
} from '../bug-detail-utils';
import { formatDateTime } from '../formatters';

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
const message = useMessage();

const bugIdShort = computed(() => props.bug?.id.slice(0, 8) || '');
const isManualIntervention = computed(() => Boolean(props.bug?.manualProcessing));
const isAgentProcessing = computed(() => Boolean(props.bug && props.bug.status === 'PROCESSING' && !props.bug.manualProcessing));
const canStartAgent = computed(() => !isManualIntervention.value && (props.bug?.status === 'PENDING' || props.bug?.status === 'FAILED' || props.bug?.status === 'QA_REJECTED'));
const canEditBug = computed(() => props.bug?.status === 'PENDING' || props.bug?.status === 'FAILED' || props.bug?.status === 'QA_REJECTED');
const canCancelBug = computed(() => Boolean(props.bug && !isAgentProcessing.value && !['RESOLVED', 'CANCELED'].includes(props.bug.status)));
const canResolveManually = computed(() => Boolean(props.bug && !isAgentProcessing.value && !['RESOLVED', 'CANCELED'].includes(props.bug.status)));
const canDeleteBug = computed(() => Boolean(props.bug && !isAgentProcessing.value));
const canManageAssignee = computed(() => Boolean(props.currentUser) && props.users.length > 0 && !props.isSubmitting);
const canAcceptQa = computed(() => Boolean(
  props.bug
  && props.currentUser?.role === 'TESTER'
  && props.bug.status === 'PENDING_QA',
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
const agentSummaryHtml = computed(() => renderMarkdownSummary(props.bug?.agentSummary || ''));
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

function submitManualHandoff() {
  emit('handoff', handoffDetail.value.trim() || undefined);
}

function confirmQaAccept() {
  if (!props.bug) {
    return;
  }

  const confirmMessage = props.bug.manualProcessing
    ? '该 Bug 已移交人工处理，验收通过只会关闭 Bug，不会执行自动合并。确认继续？'
    : '系统将把当前修复分支合并到目标分支，合并成功后 Bug 自动关闭。确认继续？';
  if (!window.confirm(confirmMessage)) {
    return;
  }

  emit('qaAccept');
}

function confirmHandoffDelivery() {
  if (!props.bug) {
    return;
  }

  if (!window.confirm('该操作只会推送修复分支，不会合并目标分支；成功后本地工作区会被清理，后续发布、合并由开发人员人工处理。确认继续？')) {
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

function handleLogScroll(event: Event) {
  const target = event.currentTarget as HTMLElement;
  shouldFollowLogTail.value = target.scrollHeight - target.scrollTop - target.clientHeight <= 24;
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
        <BugDetailHeaderCard
          :bug="bug"
          :bug-id-short="bugIdShort"
          :is-manual-intervention="isManualIntervention"
          :can-start-agent="canStartAgent"
          :can-edit-bug="canEditBug"
          :can-cancel-bug="canCancelBug"
          :can-resolve-manually="canResolveManually"
          :can-delete-bug="canDeleteBug"
          :is-submitting="isSubmitting"
          @copy="copyText"
          @start-agent="emit('startAgent')"
          @resolve="emit('resolve')"
          @edit="emit('navigate', `/bugs/${bug.id}/edit`)"
          @cancel="emit('cancel')"
          @delete="emit('delete')"
        />

        <BugDetailMetaPanel
          :bug="bug"
          :users="users"
          :current-user="currentUser"
          :can-manage-assignee="canManageAssignee"
          :is-submitting="isSubmitting"
          @assign="emit('assign', $event)"
          @assign-to-me="emit('assignToMe')"
        />

        <BugStageProgress v-if="!isManualIntervention" :steps="qaStageSteps" />
        <BugDetailContentPanel :bug="bug" />
      </article>

      <aside class="grid min-w-0 max-w-full h-fit gap-5">
        <BugDeliveryInfoPanel :bug="bug" :is-manual-intervention="isManualIntervention" @copy="copyText" />
        <BugManualHandoffAlert v-if="isManualIntervention" :bug="bug" />
        <BugFailurePanel
          v-if="!isManualIntervention && (bug.status === 'FAILED' || bug.failureReason)"
          v-model="handoffDetail"
          :bug="bug"
          :is-submitting="isSubmitting"
          @handoff="submitManualHandoff"
        />
        <BugQaPanel
          v-model:qa-feedback="qaFeedback"
          :bug="bug"
          :agent-summary-html="agentSummaryHtml"
          :latest-changed-files="latestChangedFiles"
          :latest-successful-run="latestSuccessfulRun"
          :can-accept-qa="canAcceptQa"
          :can-handoff-delivery="canHandoffDelivery"
          :is-manual-intervention="isManualIntervention"
          :is-submitting="isSubmitting"
          @qa-accept="confirmQaAccept"
          @qa-reject="submitQaReject"
          @handoff-delivery="confirmHandoffDelivery"
          @open-diff="openRunDiff"
        />
        <BugProjectContextPanel :bug="bug" @copy="copyText" />
        <AgentRunListPanel :runs="bug.runs || []" @open-logs="openRunLogs" @open-diff="openRunDiff" />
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
