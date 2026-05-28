<script setup lang="ts">
import { computed } from 'vue';
import BaseButton from '../../../components/BaseButton.vue';
import type { AgentRun, Bug } from '../../../types/bugs';

const props = defineProps<{
  bug: Bug;
  qaFeedback: string;
  agentSummaryHtml: string;
  latestChangedFiles: string[];
  latestSuccessfulRun: AgentRun | null;
  canAcceptQa: boolean;
  canHandoffDelivery: boolean;
  isManualIntervention: boolean;
  isSubmitting: boolean;
}>();

const emit = defineEmits<{
  'update:qaFeedback': [value: string];
  qaAccept: [];
  qaReject: [];
  handoffDelivery: [];
  openDiff: [run: AgentRun];
}>();

const canSubmitQaReject = computed(() => props.qaFeedback.trim().length > 0 && !props.isSubmitting);

const qaRejectTemplates = [
  { label: '仍未修复', text: '仍未修复：按照原复现步骤操作后，问题仍然存在。\n补充现象：' },
  { label: '出现新问题', text: '出现新问题：本轮修复后出现新的异常或回归。\n新问题表现：' },
  { label: '样式异常', text: '样式异常：页面布局、颜色、间距或响应式表现仍不符合预期。\n异常位置：' },
  { label: '补充复现', text: '复现步骤补充：\n1. \n2. \n实际结果：\n期望结果：' },
];

function applyQaRejectTemplate(template: string) {
  const current = props.qaFeedback.trim();
  emit('update:qaFeedback', current ? `${current}\n\n${template}` : template);
}

function updateQaFeedback(event: Event) {
  emit('update:qaFeedback', (event.target as HTMLTextAreaElement).value);
}
</script>

<template>
  <section class="min-w-0 rounded-lg border border-slate-200 p-5">
    <div class="flex items-center justify-between gap-3">
      <h3 class="text-base text-slate-900 font-semibold">测试验收</h3>
    </div>

    <p v-if="bug.qaFeedback" class="mt-4 whitespace-pre-wrap break-words rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700 leading-6">
      {{ bug.qaFeedback }}
    </p>
    <div v-if="bug.agentSummary && bug.status === 'QA_REJECTED'" class="mt-4 rounded-md border border-amber-100 bg-amber-50 px-3 py-2" v-html="agentSummaryHtml" />

    <div v-if="bug.status === 'PENDING_QA'" class="mt-4 grid gap-3">
      <div v-if="bug.agentSummary" class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <p class="text-xs text-slate-500 font-medium">Agent 修复摘要</p>
        <div class="mt-2 prose prose-sm max-w-none prose-p:my-2 prose-p:text-slate-700 prose-strong:text-slate-900 prose-code:rounded prose-code:bg-slate-100 prose-code:px-1.5 prose-code:py-0.5 prose-code:font-mono prose-code:text-pink-600 prose-pre:my-3 prose-pre:overflow-auto prose-pre:rounded-lg prose-pre:bg-slate-950 prose-pre:px-3 prose-pre:py-2 prose-pre:text-slate-100" v-html="agentSummaryHtml" />
      </div>

      <div v-if="latestChangedFiles.length" class="rounded-lg border border-slate-200 bg-white px-3 py-2">
        <p class="text-xs text-slate-500 font-medium">修改文件</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <span
            v-for="file in latestChangedFiles"
            :key="file"
            class="inline-flex max-w-full items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600"
            :title="file"
          >
            <svg class="h-3.5 w-3.5 shrink-0 text-brand-500" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M7 3h7l4 4v14H7V3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
              <path d="M14 3v5h5" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
            </svg>
            <span class="truncate">{{ file }}</span>
          </span>
        </div>
      </div>

      <BaseButton v-if="latestSuccessfulRun?.diffText" @click="emit('openDiff', latestSuccessfulRun)">
        查看代码变更
      </BaseButton>
      <BaseButton
        v-if="canHandoffDelivery"
        variant="primary"
        :disabled="isSubmitting"
        @click="emit('handoffDelivery')"
      >
        推送修复分支
      </BaseButton>
      <BaseButton
        v-else-if="canAcceptQa"
        variant="success"
        :disabled="isSubmitting || (!isManualIntervention && !bug.previewUrl)"
        @click="emit('qaAccept')"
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
          :value="qaFeedback"
          class="min-h-28 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          :placeholder="isManualIntervention ? '请输入验收不通过原因，人工处理场景不会自动重新触发 AI。' : '请选择模板或输入验收不通过原因，Agent 下次会参考该反馈继续修复。'"
          @input="updateQaFeedback"
        />
        <BaseButton variant="danger" :disabled="!canSubmitQaReject" @click="emit('qaReject')">
          {{ isManualIntervention ? '验收不通过，退回人工处理' : '验收不通过，进入下一轮修复' }}
        </BaseButton>
        <p v-if="bug.previewUrl" class="text-xs text-slate-500">
          验收页面已在上方“交付信息”中提供。
        </p>
      </template>
    </div>
    <p v-else class="mt-3 text-sm text-slate-500">交付后会进入测试验收，未通过时可携带反馈重新触发 Agent。</p>
  </section>
</template>
