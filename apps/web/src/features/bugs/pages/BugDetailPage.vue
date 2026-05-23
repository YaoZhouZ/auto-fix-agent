<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import QaStatusBadge from '../components/QaStatusBadge.vue';
import StatusBadge from '../components/StatusBadge.vue';
import { formatDateTime } from '../formatters';
import type { Bug } from '../../../types/bugs';

const props = defineProps<{
  bug: Bug | null;
  isLoading: boolean;
  isSubmitting: boolean;
}>();

const emit = defineEmits<{
  navigate: [hash: string];
  qaAccept: [];
  qaReject: [feedback: string];
  resolve: [];
  startAgent: [runner: 'MOCK' | 'CODEX', mockResult?: 'SUCCESS' | 'FAILED'];
}>();

const qaFeedback = ref('');

const canStartAgent = computed(() => props.bug?.status === 'PENDING' || props.bug?.status === 'FAILED');
const canResolveManually = computed(() => Boolean(props.bug && !['RESOLVED', 'PROCESSING', 'CANCELED'].includes(props.bug.status)));
const canSubmitQaReject = computed(() => qaFeedback.value.trim().length > 0 && !props.isSubmitting);

watch(
  () => props.bug?.id,
  () => {
    qaFeedback.value = '';
  },
);

function submitQaReject() {
  const feedback = qaFeedback.value.trim();
  if (!feedback) {
    return;
  }

  emit('qaReject', feedback);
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
        @click="emit('navigate', '#/bugs')"
      >
        返回列表
      </button>
    </div>

    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载 Bug 详情...</div>
    <div v-else-if="!bug" class="px-6 py-12 text-center text-sm text-slate-500">未找到该 Bug。</div>

    <div v-else class="grid grid-cols-[minmax(0,1fr)_360px] gap-6 p-6 max-xl:grid-cols-1">
      <article class="min-w-0">
        <div class="flex items-start justify-between gap-4 max-lg:flex-col">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-3">
              <StatusBadge :status="bug.status" />
              <QaStatusBadge :status="bug.qaStatus" />
              <span class="text-xs text-slate-500">{{ bug.id }}</span>
            </div>
            <h2 class="mt-3 text-2xl text-slate-900 font-semibold">{{ bug.title }}</h2>
          </div>
          <div class="flex shrink-0 flex-wrap gap-2">
            <button
              v-if="canStartAgent"
              class="rounded-md bg-brand-600 px-4 py-2 text-sm text-white font-medium hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              :disabled="isSubmitting"
              @click="emit('startAgent', 'MOCK', 'SUCCESS')"
            >
              启动 Mock Agent
            </button>
            <button
              v-if="canStartAgent"
              class="rounded-md border border-red-200 px-4 py-2 text-sm text-red-700 font-medium hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              :disabled="isSubmitting"
              @click="emit('startAgent', 'MOCK', 'FAILED')"
            >
              模拟失败
            </button>
            <button
              v-if="canStartAgent"
              class="rounded-md border border-brand-200 px-4 py-2 text-sm text-brand-700 font-medium hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              :disabled="isSubmitting"
              @click="emit('startAgent', 'CODEX')"
            >
              真实 Codex 执行
            </button>
            <button
              v-if="canResolveManually"
              class="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              :disabled="isSubmitting"
              @click="emit('resolve')"
            >
              标记解决
            </button>
          </div>
        </div>

        <dl class="mt-6 grid grid-cols-4 gap-4 max-lg:grid-cols-2 max-sm:grid-cols-1">
          <div class="rounded-lg bg-slate-50 p-4">
            <dt class="text-xs text-slate-500 font-medium">项目</dt>
            <dd class="mt-1 text-sm text-slate-900 font-semibold">{{ bug.projectKey }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-4">
            <dt class="text-xs text-slate-500 font-medium">目标分支</dt>
            <dd class="mt-1 text-sm text-slate-900 font-semibold">{{ bug.targetBranch }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-4">
            <dt class="text-xs text-slate-500 font-medium">重试次数</dt>
            <dd class="mt-1 text-sm text-slate-900 font-semibold">{{ bug.retryCount }} / {{ bug.maxRetries }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-4">
            <dt class="text-xs text-slate-500 font-medium">创建时间</dt>
            <dd class="mt-1 text-sm text-slate-900 font-semibold">{{ formatDateTime(bug.createdAt) }}</dd>
          </div>
        </dl>

        <div class="mt-6 grid gap-5">
          <section class="rounded-lg border border-slate-200 p-5">
            <h3 class="text-base text-slate-900 font-semibold">缺陷描述</h3>
            <p class="mt-3 whitespace-pre-wrap text-sm text-slate-600 leading-6">{{ bug.description }}</p>
          </section>
          <section class="rounded-lg border border-slate-200 p-5">
            <h3 class="text-base text-slate-900 font-semibold">复现步骤</h3>
            <p class="mt-3 whitespace-pre-wrap text-sm text-slate-600 leading-6">{{ bug.reproduceSteps }}</p>
          </section>
          <div class="grid grid-cols-2 gap-5 max-lg:grid-cols-1">
            <section class="rounded-lg border border-slate-200 p-5">
              <h3 class="text-base text-slate-900 font-semibold">期望结果</h3>
              <p class="mt-3 whitespace-pre-wrap text-sm text-slate-600 leading-6">{{ bug.expectedResult }}</p>
            </section>
            <section class="rounded-lg border border-slate-200 p-5">
              <h3 class="text-base text-slate-900 font-semibold">实际结果</h3>
              <p class="mt-3 whitespace-pre-wrap text-sm text-slate-600 leading-6">{{ bug.actualResult }}</p>
            </section>
          </div>
        </div>
      </article>

      <aside class="grid h-fit gap-5">
        <section class="rounded-lg border border-slate-200 p-5">
          <h3 class="text-base text-slate-900 font-semibold">交付信息</h3>
          <dl class="mt-4 grid gap-4">
            <div>
              <dt class="text-xs text-slate-500 font-medium">修复分支</dt>
              <dd class="mt-1 break-all text-sm text-slate-700">{{ bug.branchName || '暂无' }}</dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500 font-medium">提交 SHA</dt>
              <dd class="mt-1 break-all font-mono text-xs text-slate-700">{{ bug.commitSha || '暂无' }}</dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500 font-medium">代码 Review / PR 创建链接</dt>
              <dd class="mt-1 break-all text-sm">
                <a v-if="bug.reviewUrl || bug.prUrl" class="text-brand-600 hover:text-brand-700" :href="bug.reviewUrl || bug.prUrl || undefined" target="_blank" rel="noreferrer">
                  {{ bug.reviewUrl || bug.prUrl }}
                </a>
                <span v-else class="text-slate-500">暂无</span>
              </dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500 font-medium">测试验收链接</dt>
              <dd class="mt-1 break-all text-sm">
                <a v-if="bug.previewUrl" class="text-brand-600 hover:text-brand-700" :href="bug.previewUrl" target="_blank" rel="noreferrer">
                  {{ bug.previewUrl }}
                </a>
                <span v-else class="text-slate-500">暂无</span>
              </dd>
            </div>
          </dl>
        </section>

        <section class="rounded-lg border border-slate-200 p-5">
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-base text-slate-900 font-semibold">测试验收</h3>
            <QaStatusBadge :status="bug.qaStatus" />
          </div>
          <p v-if="bug.qaFeedback" class="mt-4 whitespace-pre-wrap rounded-md border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700 leading-6">
            {{ bug.qaFeedback }}
          </p>
          <div v-if="bug.qaStatus === 'PENDING_QA'" class="mt-4 grid gap-3">
            <button
              class="rounded-md bg-emerald-600 px-4 py-2 text-sm text-white font-medium hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              :disabled="isSubmitting"
              @click="emit('qaAccept')"
            >
              验收通过
            </button>
            <textarea
              v-model="qaFeedback"
              class="min-h-24 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              placeholder="请输入验收不通过的原因，Agent 下次会参考该反馈继续修复。"
            />
            <button
              class="rounded-md border border-red-200 px-4 py-2 text-sm text-red-700 font-medium hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
              type="button"
              :disabled="!canSubmitQaReject"
              @click="submitQaReject"
            >
              验收不通过
            </button>
          </div>
          <p v-else class="mt-3 text-sm text-slate-500">交付后会进入测试验收，未通过时可携带反馈重新触发 Agent。</p>
        </section>

        <section class="rounded-lg border border-slate-200 p-5">
          <h3 class="text-base text-slate-900 font-semibold">项目上下文</h3>
          <dl class="mt-4 grid gap-4">
            <div>
              <dt class="text-xs text-slate-500 font-medium">仓库</dt>
              <dd class="mt-1 break-all text-sm text-slate-700">{{ bug.repoUrl }}</dd>
            </div>
            <div>
              <dt class="text-xs text-slate-500 font-medium">环境</dt>
              <dd class="mt-1 whitespace-pre-wrap text-sm text-slate-700">{{ bug.environment }}</dd>
            </div>
          </dl>
        </section>

        <section class="rounded-lg border border-slate-200 p-5">
          <h3 class="text-base text-slate-900 font-semibold">Agent 执行记录</h3>
          <div v-if="!bug.runs?.length" class="mt-3 text-sm text-slate-500">暂无执行记录。</div>
          <div v-else class="mt-4 grid gap-4">
            <article v-for="run in bug.runs" :key="run.id" class="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div class="flex items-center justify-between gap-3">
                <span class="text-sm text-slate-900 font-medium">{{ run.status }}</span>
                <span class="text-xs text-slate-500">{{ formatDateTime(run.startedAt) }}</span>
              </div>
              <p v-if="run.errorMessage" class="mt-2 text-xs text-red-600">{{ run.errorMessage }}</p>
              <pre class="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-slate-950 p-3 text-xs text-slate-100 leading-5">{{ run.logs }}</pre>
            </article>
          </div>
        </section>
      </aside>
    </div>
  </section>
</template>
