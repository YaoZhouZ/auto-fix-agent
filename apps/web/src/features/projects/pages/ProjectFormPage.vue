<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { createProject, getProject, updateProject } from '../../../api/projects';
import type { PreviewConfig, ProjectPayload } from '../../../types/projects';
import ProjectForm from '../components/ProjectForm.vue';

const route = useRoute();
const router = useRouter();
const isSubmitting = ref(false);
const isLoading = ref(false);
const errorMessage = ref('');
const validationCommandsText = ref('');
const previewConfigText = ref('');

const form = reactive<ProjectPayload & { projectKey: string }>({
  projectKey: '',
  name: '',
  description: '',
  repoUrl: '',
  defaultEnvironment: '',
  defaultBranch: 'main',
  validationCommands: [],
  previewConfig: null,
  enabled: true,
});

const projectKey = computed(() => (typeof route.params.projectKey === 'string' ? route.params.projectKey : ''));
const isEdit = computed(() => route.name === 'project-edit');

onMounted(() => {
  if (isEdit.value) {
    void loadProject();
  }
});

async function loadProject() {
  if (!projectKey.value) {
    void router.push('/projects');
    return;
  }

  isLoading.value = true;
  errorMessage.value = '';

  try {
    const project = await getProject(projectKey.value);
    form.projectKey = project.projectKey;
    form.name = project.name;
    form.description = project.description || '';
    form.repoUrl = project.repoUrl;
    form.defaultEnvironment = project.defaultEnvironment || '';
    form.defaultBranch = project.defaultBranch;
    form.validationCommands = [...project.validationCommands];
    form.previewConfig = project.preview || null;
    form.enabled = project.enabled;
    validationCommandsText.value = project.validationCommands.join('\n');
    previewConfigText.value = project.preview ? JSON.stringify(project.preview, null, 2) : '';
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '项目加载失败';
  } finally {
    isLoading.value = false;
  }
}

async function submitProject() {
  errorMessage.value = '';
  isSubmitting.value = true;

  try {
    const payload = buildPayload();
    const savedProject = isEdit.value
      ? await updateProject(projectKey.value, payload)
      : await createProject({ ...payload, projectKey: form.projectKey });
    void router.push(`/projects/${savedProject.projectKey}`);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '项目保存失败';
  } finally {
    isSubmitting.value = false;
  }
}

function buildPayload(): ProjectPayload {
  return {
    name: form.name,
    description: form.description,
    repoUrl: form.repoUrl,
    defaultEnvironment: form.defaultEnvironment,
    defaultBranch: form.defaultBranch || 'main',
    validationCommands: validationCommandsText.value
      .split('\n')
      .map((command) => command.trim())
      .filter(Boolean),
    previewConfig: parsePreviewConfig(),
    enabled: form.enabled,
  };
}

function parsePreviewConfig(): PreviewConfig | null {
  const text = previewConfigText.value.trim();
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as PreviewConfig;
  } catch {
    throw new Error('预览配置不是合法 JSON');
  }
}

function cancel() {
  void router.push(isEdit.value && projectKey.value ? `/projects/${projectKey.value}` : '/projects');
}
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <div class="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 max-sm:flex-col">
      <div>
        <h1 class="text-xl text-slate-900 font-semibold">{{ isEdit ? '编辑项目' : '新建项目' }}</h1>
        <p class="mt-1 text-sm text-slate-500">项目配置会优先从数据库读取，未迁移项目继续使用 projects.json 兜底。</p>
      </div>
      <button class="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 font-medium hover:bg-slate-50" type="button" @click="cancel">
        返回
      </button>
    </div>

    <div v-if="errorMessage" class="mx-6 mt-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ errorMessage }}</div>
    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载项目...</div>
    <ProjectForm
      v-else
      :form="form"
      :is-edit="isEdit"
      :is-submitting="isSubmitting"
      :preview-config-text="previewConfigText"
      :validation-commands-text="validationCommandsText"
      @cancel="cancel"
      @submit="submitProject"
      @update-preview-config-text="previewConfigText = $event"
      @update-validation-commands-text="validationCommandsText = $event"
    />
  </section>
</template>
