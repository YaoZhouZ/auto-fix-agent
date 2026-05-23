<script setup lang="ts">
import BugForm from '../components/BugForm.vue';
import type { CreateBugPayload } from '../../../types/bugs';
import type { Project, ProjectVersion } from '../../../types/projects';

defineProps<{
  form: CreateBugPayload;
  isSubmitting: boolean;
  projects: Project[];
  projectVersions: ProjectVersion[];
}>();

const emit = defineEmits<{
  submit: [];
  reset: [];
  navigate: [hash: string];
  projectChange: [projectKey: string];
  versionChange: [versionId: string];
}>();
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
      <div>
        <h1 class="text-xl text-slate-900 font-semibold">提交 Bug</h1>
        <p class="mt-1 text-sm text-slate-500">补充缺陷现象、复现步骤和目标仓库信息。</p>
      </div>
      <button
        class="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 font-medium hover:bg-slate-50"
        type="button"
        @click="emit('navigate', '/bugs')"
      >
        返回列表
      </button>
    </div>

    <BugForm
      :form="form"
      :is-submitting="isSubmitting"
      :projects="projects"
      :project-versions="projectVersions"
      submit-label="提交 Bug"
      submitting-label="提交中..."
      @project-change="emit('projectChange', $event)"
      @reset="emit('reset')"
      @version-change="emit('versionChange', $event)"
      @submit="emit('submit')"
    />
  </section>
</template>
