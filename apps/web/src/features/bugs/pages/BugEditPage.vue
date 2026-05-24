<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import BugForm from '../components/BugForm.vue';
import type { AuthUser } from '../../../types/auth';
import type { CreateBugPayload } from '../../../types/bugs';
import type { Project, ProjectVersion } from '../../../types/projects';

defineProps<{
  form: CreateBugPayload;
  currentUser: AuthUser | null;
  isLoading: boolean;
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
    <div class="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 max-sm:flex-col max-sm:items-start">
      <div>
        <h1 class="text-xl text-slate-900 font-semibold">编辑 Bug</h1>
        <p class="mt-1 text-sm text-slate-500">仅待处理、失败或验收不通过状态允许编辑。</p>
      </div>
      <BaseButton @click="emit('navigate', '/bugs')">
        返回列表
      </BaseButton>
    </div>

    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载 Bug 信息...</div>
    <BugForm
      v-else
      :form="form"
      :current-user="currentUser"
      :is-submitting="isSubmitting"
      :projects="projects"
      :project-versions="projectVersions"
      :users="users"
      :can-manage-assignee="currentUser?.role === 'ADMIN'"
      reset-label="还原"
      submit-label="保存修改"
      submitting-label="保存中..."
      @project-change="emit('projectChange', $event)"
      @reset="emit('reset')"
      @version-change="emit('versionChange', $event)"
      @submit="emit('submit')"
    />
  </section>
</template>
