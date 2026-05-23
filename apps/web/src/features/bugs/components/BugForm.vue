<script setup lang="ts">
import type { CreateBugPayload } from '../../../types/bugs';
import type { Project, ProjectVersion } from '../../../types/projects';

const props = defineProps<{
  form: CreateBugPayload;
  isSubmitting: boolean;
  submitLabel: string;
  submittingLabel: string;
  resetLabel?: string;
  projects: Project[];
  projectVersions: ProjectVersion[];
}>();

const emit = defineEmits<{
  submit: [];
  reset: [];
  projectChange: [projectKey: string];
  versionChange: [versionId: string];
}>();

function handleProjectChange(projectKey: string) {
  emit('projectChange', projectKey);
}

function handleVersionChange(versionId: string) {
  emit('versionChange', versionId);
}

</script>

<template>
  <form class="grid gap-6 p-6" @submit.prevent="emit('submit')">
    <div class="grid gap-2">
      <label class="text-sm text-slate-700 font-medium" for="bug-title">标题</label>
      <input id="bug-title" v-model.trim="form.title" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="例如：登录按钮点击后无响应" />
    </div>

    <div class="grid gap-2">
      <label class="text-sm text-slate-700 font-medium" for="bug-description">缺陷描述</label>
      <textarea id="bug-description" v-model.trim="form.description" class="min-h-24 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="描述缺陷现象" />
    </div>

    <div class="grid gap-2">
      <label class="text-sm text-slate-700 font-medium" for="bug-steps">复现步骤</label>
      <textarea id="bug-steps" v-model.trim="form.reproduceSteps" class="min-h-28 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="1. 打开页面&#10;2. 点击按钮" />
    </div>

    <div class="grid grid-cols-2 gap-4 max-md:grid-cols-1">
      <div class="grid gap-2">
        <label class="text-sm text-slate-700 font-medium" for="bug-expected">期望结果</label>
        <textarea id="bug-expected" v-model.trim="form.expectedResult" class="min-h-24 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required />
      </div>
      <div class="grid gap-2">
        <label class="text-sm text-slate-700 font-medium" for="bug-actual">实际结果</label>
        <textarea id="bug-actual" v-model.trim="form.actualResult" class="min-h-24 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required />
      </div>
    </div>

    <div class="grid grid-cols-3 gap-4 max-lg:grid-cols-1">
      <div class="grid gap-2">
        <label class="text-sm text-slate-700 font-medium" for="bug-project">所属项目</label>
        <select
          v-if="projects.length"
          id="bug-project"
          class="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
          :value="form.projectKey"
          required
          @change="handleProjectChange(($event.target as HTMLSelectElement).value)"
        >
          <option value="" disabled>请选择项目</option>
          <option v-for="project in projects" :key="project.projectKey" :value="project.projectKey">
            {{ project.name }}（{{ project.projectKey }}）
          </option>
        </select>
        <input v-else id="bug-project" v-model.trim="form.projectKey" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required />
      </div>
      <div class="grid gap-2">
        <label class="text-sm text-slate-700 font-medium" for="bug-version">项目版本</label>
        <select
          v-if="projectVersions.length"
          id="bug-version"
          class="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
          :value="form.projectVersionId || ''"
          @change="handleVersionChange(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="version in projectVersions" :key="version.id || `${version.projectKey}-default`" :value="version.id || ''">
            {{ version.name }} · {{ version.targetBranch }}
          </option>
        </select>
        <input v-else id="bug-version" class="rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-500" disabled value="请先选择项目或维护项目版本" />
      </div>
      <div class="grid gap-2">
        <label class="text-sm text-slate-700 font-medium" for="bug-retries">最大重试</label>
        <input id="bug-retries" v-model.number="form.maxRetries" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" type="number" min="1" max="10" required />
      </div>
    </div>

    <div class="grid gap-2">
      <label class="text-sm text-slate-700 font-medium" for="bug-branch">目标分支</label>
      <input id="bug-branch" v-model.trim="form.targetBranch" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="选择版本后自动带出，提交时以版本分支为准" />
    </div>

    <div class="grid gap-2">
      <label class="text-sm text-slate-700 font-medium" for="bug-repo">目标仓库</label>
      <input id="bug-repo" v-model.trim="form.repoUrl" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="git@github.com:org/repo.git 或 https://..." />
    </div>

    <div class="grid gap-2">
      <label class="text-sm text-slate-700 font-medium" for="bug-env">环境</label>
      <input id="bug-env" v-model.trim="form.environment" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="Chrome / macOS / Node 版本等" />
    </div>

    <div class="flex justify-end gap-3 border-t border-slate-200 pt-5">
      <button class="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 font-medium hover:bg-slate-50" type="button" @click="emit('reset')">
        {{ resetLabel || '重置' }}
      </button>
      <button class="rounded-md bg-brand-600 px-4 py-2 text-sm text-white font-medium hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60" type="submit" :disabled="isSubmitting">
        {{ isSubmitting ? submittingLabel : submitLabel }}
      </button>
    </div>
  </form>
</template>
