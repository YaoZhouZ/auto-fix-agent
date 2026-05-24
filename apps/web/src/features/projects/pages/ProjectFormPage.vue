<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { createProject, getProject, updateProject } from '../../../api/projects';
import type { PreviewConfig, PreviewConfigForm, PreviewProvider, ProjectPayload } from '../../../types/projects';
import ProjectForm from '../components/ProjectForm.vue';

const route = useRoute();
const router = useRouter();
const isSubmitting = ref(false);
const isLoading = ref(false);
const errorMessage = ref('');
const validationCommandsText = ref('');

const previewForm = reactive<PreviewConfigForm>({
  enabled: false,
  provider: 'STATIC_NGINX',
  buildCommand: '',
  distDir: '',
  buildCommandHint: '',
  artifactCandidatesText: '',
  allowModifyBuildConfig: false,
});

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
    applyPreviewConfig(project.preview || null);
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
    previewConfig: buildPreviewConfig(),
    enabled: form.enabled,
  };
}

function applyPreviewConfig(config: PreviewConfig | null) {
  previewForm.enabled = Boolean(config);
  previewForm.provider = config?.provider || 'STATIC_NGINX';
  previewForm.buildCommand = config?.buildCommand || '';
  previewForm.distDir = config?.distDir || '';
  previewForm.buildCommandHint = config?.buildCommandHint || '';
  previewForm.artifactCandidatesText = config?.artifactCandidates?.join('\n') || '';
  previewForm.allowModifyBuildConfig = config?.allowModifyBuildConfig ?? false;
}

function buildPreviewConfig(): PreviewConfig | null {
  if (!previewForm.enabled) {
    return null;
  }

  const provider = previewForm.provider as PreviewProvider;
  const config: PreviewConfig = { provider };

  if (provider === 'STATIC_NGINX') {
    addOptional(config, 'buildCommand', previewForm.buildCommand);
    addOptional(config, 'distDir', previewForm.distDir);
    return config;
  }

  if (provider === 'AI_STATIC') {
    addOptional(config, 'buildCommandHint', previewForm.buildCommandHint);

    const artifactCandidates = previewForm.artifactCandidatesText
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);
    if (artifactCandidates.length > 0) {
      config.artifactCandidates = artifactCandidates;
    }

    config.allowModifyBuildConfig = previewForm.allowModifyBuildConfig;
    return config;
  }

  return config;
}

function addOptional(config: PreviewConfig, key: keyof PreviewConfig, value: string) {
  const normalized = value.trim();
  if (normalized) {
    Object.assign(config, { [key]: normalized });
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
        <p class="mt-1 text-sm text-slate-500">项目配置统一维护在数据库中，会直接影响 Agent 运行时配置。</p>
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
      :preview-form="previewForm"
      :validation-commands-text="validationCommandsText"
      @cancel="cancel"
      @submit="submitProject"
      @update-validation-commands-text="validationCommandsText = $event"
    />
  </section>
</template>
