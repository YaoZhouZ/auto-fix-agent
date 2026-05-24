<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import BugForm from '../components/BugForm.vue';
import type { AuthUser } from '../../../types/auth';
import type { CreateBugPayload } from '../../../types/bugs';
import type { Project, ProjectVersion } from '../../../types/projects';

defineProps<{
  form: CreateBugPayload;
  currentUser: AuthUser | null;
  isSubmitting: boolean;
  projects: Project[];
  projectVersions: ProjectVersion[];
  users: AuthUser[];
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
        <p class="mt-1 text-sm text-slate-500">选择项目版本并补充标准化测试反馈，无需填写 Git 配置。</p>
      </div>
      <BaseButton @click="emit('navigate', '__back__')">
        返回列表
      </BaseButton>
    </div>

    <BugForm
      :form="form"
      :current-user="currentUser"
      :is-submitting="isSubmitting"
      :projects="projects"
      :project-versions="projectVersions"
      :users="users"
      submit-label="提交 Bug"
      submitting-label="提交中..."
      @project-change="emit('projectChange', $event)"
      @reset="emit('reset')"
      @version-change="emit('versionChange', $event)"
      @submit="emit('submit')"
    />
  </section>
</template>
