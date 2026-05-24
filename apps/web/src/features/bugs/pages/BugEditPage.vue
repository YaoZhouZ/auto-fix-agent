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
  isLoading: boolean;
  isSubmitting: boolean;
  projects: Project[];
  projectVersions: ProjectVersion[];
  users: AuthUser[];
}>();


const breadcrumbItems = computed(() => {
  const project = props.projects.find((item) => item.projectKey === props.form.projectKey);

  if (!props.form.projectKey) {
    return [{ label: '项目管理', to: '/projects' }, { label: '编辑 Bug' }];
  }

  return [
    { label: '项目管理', to: '/projects' },
    { label: project?.name || props.form.projectKey, to: `/projects/${props.form.projectKey}` },
    { label: '编辑 Bug' },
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
      description="仅待处理、失败或验收不通过状态允许编辑。"
      @navigate="emit('navigate', $event)"
    >
      <template #actions>
        <BaseButton @click="emit('navigate', '/bugs')">
          返回列表
        </BaseButton>
      </template>
    </BreadcrumbHeader>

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
