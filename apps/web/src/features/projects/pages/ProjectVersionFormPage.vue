<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import BreadcrumbHeader from '../../../components/BreadcrumbHeader.vue';
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { createProjectVersion, getProject, getProjectVersion, updateProjectVersion } from '../../../api/projects';
import { useMessage } from '../../../composables/useMessage';
import type { Project, ProjectVersionPayload } from '../../../types/projects';

const route = useRoute();
const router = useRouter();
const project = ref<Project | null>(null);
const isLoading = ref(false);
const isSubmitting = ref(false);
const errorMessage = ref('');
const message = useMessage();

const form = reactive<ProjectVersionPayload>({
  name: '',
  targetBranch: '',
  description: '',
});

const projectKey = computed(() => (typeof route.params.projectKey === 'string' ? route.params.projectKey : ''));
const versionId = computed(() => (typeof route.params.versionId === 'string' ? route.params.versionId : ''));
const isEdit = computed(() => route.name === 'project-version-edit');

onMounted(() => {
  void loadPage();
});

async function loadPage() {
  if (!projectKey.value) {
    void router.push('/projects');
    return;
  }

  isLoading.value = true;
  errorMessage.value = '';

  try {
    project.value = await getProject(projectKey.value);
    if (isEdit.value) {
      if (!versionId.value) {
        throw new Error('版本不存在');
      }
      const version = await getProjectVersion(projectKey.value, versionId.value);
      form.name = version.name;
      form.targetBranch = version.targetBranch;
      form.description = version.description || '';
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '版本信息加载失败';
  } finally {
    isLoading.value = false;
  }
}

async function submitVersion() {
  if (!projectKey.value) {
    return;
  }

  errorMessage.value = '';
  isSubmitting.value = true;

  try {
    const payload = buildPayload();
    if (isEdit.value) {
      await updateProjectVersion(projectKey.value, versionId.value, payload);
      message.showMessage('版本保存成功', 'success');
    } else {
      await createProjectVersion(projectKey.value, payload);
      message.showMessage('版本新增成功', 'success');
    }
    await backToProjectDetail();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '版本保存失败';
  } finally {
    isSubmitting.value = false;
  }
}

function buildPayload(): ProjectVersionPayload {
  return {
    name: form.name,
    targetBranch: form.targetBranch,
    description: form.description,
  };
}

async function cancel() {
  await backToProjectDetail();
}

async function backToProjectDetail() {
  if (!projectKey.value) {
    void router.push('/projects');
    return;
  }

  await router.push(`/projects/${projectKey.value}`);
}

function navigateTo(path: string) {
  void router.push(path);
}
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <BreadcrumbHeader
      :items="[
        { label: '项目管理', to: '/projects' },
        { label: project?.name || projectKey || '项目详情', to: projectKey ? `/projects/${projectKey}` : '/projects' },
        { label: isEdit ? '编辑版本' : '新增版本' },
      ]"
      description="项目版本用于确定 Bug 修复时的目标分支。"
      @navigate="navigateTo"
    >
      <template #actions>
        <BaseButton @click="cancel">返回</BaseButton>
      </template>
    </BreadcrumbHeader>

    <div v-if="errorMessage" class="mx-6 mt-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ errorMessage }}</div>
    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载版本...</div>

    <form v-else class="grid gap-5 p-6" @submit.prevent="submitVersion">
      <div class="grid gap-2">
        <label for="version-name" class="text-sm text-slate-700 font-medium">版本名称</label>
        <input
          id="version-name"
          v-model.trim="form.name"
          class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          required
          placeholder="例如：v1.0"
        />
      </div>

      <div class="grid gap-2">
        <label for="version-branch" class="text-sm text-slate-700 font-medium">目标分支</label>
        <input
          id="version-branch"
          v-model.trim="form.targetBranch"
          class="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          required
          placeholder="例如：main 或 release/v1.0"
        />
        <p class="text-xs text-slate-500">Agent 会基于该分支创建修复工作区，Bug 绑定版本后由版本决定目标分支。</p>
      </div>

      <div class="grid gap-2">
        <label for="version-description" class="text-sm text-slate-700 font-medium">版本说明</label>
        <textarea
          id="version-description"
          v-model.trim="form.description"
          class="min-h-28 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          placeholder="可选，例如当前版本范围、发布时间或特殊说明"
        />
      </div>

      <div class="flex justify-end gap-3 border-t border-slate-100 pt-5">
        <BaseButton @click="cancel">取消</BaseButton>
        <BaseButton type="submit" variant="primary" :disabled="isSubmitting">
          {{ isSubmitting ? '保存中...' : '保存版本' }}
        </BaseButton>
      </div>
    </form>
  </section>
</template>
