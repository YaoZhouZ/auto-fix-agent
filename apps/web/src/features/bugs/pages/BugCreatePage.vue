<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import BreadcrumbHeader from '../../../components/BreadcrumbHeader.vue';
import { computed } from 'vue';
import BugForm from '../components/BugForm.vue';
import type { AuthUser } from '../../../types/auth';
import type { CreateBugPayload } from '../../../types/bugs';
import type { Project, ProjectVersion } from '../../../types/projects';

const props = defineProps<{
  form: CreateBugPayload;
  currentUser: AuthUser | null;
  isSubmitting: boolean;
  projects: Project[];
  projectVersions: ProjectVersion[];
  users: AuthUser[];
}>();


const breadcrumbItems = computed(() => {
  const project = props.projects.find((item) => item.projectKey === props.form.projectKey);

  if (!props.form.projectKey) {
    return [{ label: '项目管理', to: '/projects' }, { label: '提交 Bug' }];
  }

  return [
    { label: '项目管理', to: '/projects' },
    { label: project?.name || props.form.projectKey, to: `/projects/${props.form.projectKey}` },
    { label: '提交 Bug' },
  ];
});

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
    <BreadcrumbHeader
      :items="breadcrumbItems"
      description="选择项目版本并补充标准化测试反馈，无需填写 Git 配置。"
      @navigate="emit('navigate', $event)"
    >
      <template #actions>
        <BaseButton @click="emit('navigate', '__back__')">
          返回列表
        </BaseButton>
      </template>
    </BreadcrumbHeader>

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
