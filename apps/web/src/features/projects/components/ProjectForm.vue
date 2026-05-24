<script setup lang="ts">
import type { PreviewConfigForm, PreviewProvider, ProjectPayload } from '../../../types/projects';

defineProps<{
  form: ProjectPayload & { projectKey: string };
  previewForm: PreviewConfigForm;
  validationCommandsText: string;
  isEdit: boolean;
  isSubmitting: boolean;
}>();

const emit = defineEmits<{
  submit: [];
  cancel: [];
  updateValidationCommandsText: [value: string];
}>();

const providerOptions: Array<{ value: PreviewProvider; label: string; description: string }> = [
  { value: 'STATIC_NGINX', label: '静态预览部署', description: '执行构建命令并发布指定产物目录' },
  { value: 'AI_STATIC', label: 'AI 静态适配', description: '让 Agent 自动适配构建产物并发布预览' },
];
</script>

<template>
  <form class="grid gap-6 p-6" @submit.prevent="emit('submit')">
    <div class="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
      <div class="grid gap-2">
        <label class="text-sm text-slate-700 font-medium" for="project-key">项目标识</label>
        <input
          id="project-key"
          v-model.trim="form.projectKey"
          class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100 disabled:bg-slate-100 disabled:text-slate-500"
          :disabled="isEdit"
          required
          placeholder="例如：web-console"
        />
      </div>
      <div class="grid gap-2">
        <label class="text-sm text-slate-700 font-medium" for="project-name">项目名称</label>
        <input id="project-name" v-model.trim="form.name" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="例如：Web 控制台" />
      </div>
    </div>

    <div class="grid gap-2">
      <label class="text-sm text-slate-700 font-medium" for="project-desc">项目说明</label>
      <textarea id="project-desc" v-model.trim="form.description" class="min-h-20 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" placeholder="项目用途、测试范围或注意事项" />
    </div>

    <div class="grid gap-2">
      <label class="text-sm text-slate-700 font-medium" for="project-repo">仓库地址</label>
      <input id="project-repo" v-model.trim="form.repoUrl" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="/Users/.../repo 或 git@github.com:org/repo.git" />
    </div>

    <div class="grid gap-2">
      <label class="text-sm text-slate-700 font-medium" for="project-env">默认环境说明</label>
      <textarea id="project-env" v-model.trim="form.defaultEnvironment" class="min-h-20 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" placeholder="例如：Chrome 最新版 / macOS / 测试环境 https://..." />
    </div>

    <div class="grid grid-cols-[minmax(0,1fr)_160px] gap-4 max-md:grid-cols-1">
      <div class="grid gap-2">
        <label class="text-sm text-slate-700 font-medium" for="project-branch">默认分支</label>
        <input id="project-branch" v-model.trim="form.defaultBranch" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="main" />
      </div>
      <label class="mt-7 inline-flex h-10 items-center gap-2 rounded-md border border-slate-200 px-3 text-sm text-slate-700 max-md:mt-0">
        <input v-model="form.enabled" class="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" type="checkbox" />
        启用项目
      </label>
    </div>

    <div class="grid gap-2">
      <label class="text-sm text-slate-700 font-medium" for="project-validation">验证命令</label>
      <textarea
        id="project-validation"
        class="min-h-24 rounded-md border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
        :value="validationCommandsText"
        placeholder="每行一个命令，例如：pnpm test"
        @input="emit('updateValidationCommandsText', ($event.target as HTMLTextAreaElement).value)"
      />
      <p class="text-xs text-slate-500">Agent 修复后会按顺序执行这些命令，用于判断修复是否可交付。</p>
    </div>

    <section class="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div class="flex items-start justify-between gap-4 max-md:flex-col">
        <div>
          <h2 class="text-sm text-slate-900 font-semibold">预览配置</h2>
          <p class="mt-1 text-xs text-slate-500">用于让 Agent 修复完成后自动生成测试验收链接。</p>
        </div>
        <label class="inline-flex h-9 items-center gap-2 rounded-md bg-white px-3 text-sm text-slate-700 shadow-sm ring-1 ring-slate-200">
          <input v-model="previewForm.enabled" class="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" type="checkbox" />
          启用预览
        </label>
      </div>

      <div v-if="previewForm.enabled" class="mt-4 grid gap-4">
        <div class="grid grid-cols-3 gap-3 max-lg:grid-cols-1">
          <label
            v-for="option in providerOptions"
            :key="option.value"
            :class="previewForm.provider === option.value ? 'border-brand-300 bg-white shadow-sm ring-2 ring-brand-100' : 'border-slate-200 bg-white/70 hover:border-slate-300'"
            class="cursor-pointer rounded-lg border p-3 transition"
          >
            <input v-model="previewForm.provider" class="sr-only" type="radio" :value="option.value" />
            <span class="text-sm text-slate-900 font-medium">{{ option.label }}</span>
            <span class="mt-1 block text-xs leading-5 text-slate-500">{{ option.description }}</span>
          </label>
        </div>

        <div v-if="previewForm.provider === 'STATIC_NGINX'" class="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
          <div class="grid gap-2">
            <label class="text-sm text-slate-700 font-medium" for="preview-build-command">构建命令</label>
            <input id="preview-build-command" v-model.trim="previewForm.buildCommand" class="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" placeholder="例如：pnpm build" />
          </div>
          <div class="grid gap-2">
            <label class="text-sm text-slate-700 font-medium" for="preview-dist-dir">产物目录</label>
            <input id="preview-dist-dir" v-model.trim="previewForm.distDir" class="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" placeholder="例如：dist" />
          </div>
        </div>

        <div v-else class="grid gap-4">
          <div class="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
            <div class="grid gap-2">
              <label class="text-sm text-slate-700 font-medium" for="preview-ai-build-hint">构建命令提示</label>
              <input id="preview-ai-build-hint" v-model.trim="previewForm.buildCommandHint" class="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" placeholder="例如：优先使用 pnpm build" />
            </div>
          </div>
          <div class="grid gap-2">
            <label class="text-sm text-slate-700 font-medium" for="preview-artifact-candidates">候选产物目录</label>
            <textarea id="preview-artifact-candidates" v-model="previewForm.artifactCandidatesText" class="min-h-20 rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-xs outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" placeholder="每行一个，例如：dist&#10;build&#10;out" />
          </div>
          <label class="inline-flex items-center gap-2 text-sm text-slate-700">
            <input v-model="previewForm.allowModifyBuildConfig" class="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" type="checkbox" />
            允许 Agent 为生成预览调整构建配置
          </label>
        </div>
      </div>
    </section>

    <div class="flex justify-end gap-3 border-t border-slate-200 pt-5">
      <button class="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 font-medium hover:bg-slate-50" type="button" @click="emit('cancel')">
        取消
      </button>
      <button class="rounded-md bg-brand-600 px-4 py-2 text-sm text-white font-medium hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60" type="submit" :disabled="isSubmitting">
        {{ isSubmitting ? '保存中...' : '保存项目' }}
      </button>
    </div>
  </form>
</template>
