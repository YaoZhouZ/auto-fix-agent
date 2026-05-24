<script setup lang="ts">
import type { ProjectPayload } from '../../../types/projects';

defineProps<{
  form: ProjectPayload & { projectKey: string };
  previewConfigText: string;
  validationCommandsText: string;
  isEdit: boolean;
  isSubmitting: boolean;
}>();

const emit = defineEmits<{
  submit: [];
  cancel: [];
  updatePreviewConfigText: [value: string];
  updateValidationCommandsText: [value: string];
}>();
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
    </div>

    <div class="grid gap-2">
      <label class="text-sm text-slate-700 font-medium" for="project-preview">预览配置 JSON</label>
      <textarea
        id="project-preview"
        class="min-h-36 rounded-md border border-slate-300 px-3 py-2 font-mono text-xs outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
        :value="previewConfigText"
        placeholder='例如：{"provider":"MANUAL"}'
        @input="emit('updatePreviewConfigText', ($event.target as HTMLTextAreaElement).value)"
      />
      <p class="text-xs text-slate-500">留空表示暂不启用预览配置；保存时会校验 JSON 格式。</p>
    </div>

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
