<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { createProjectVersion, deleteProject, getProjectBoard, updateProjectVersion } from '../../../api/projects';
import type { BugStats, PreviewConfig, Project, ProjectVersionBoardItem, ProjectVersionPayload } from '../../../types/projects';

const route = useRoute();
const router = useRouter();
const project = ref<Project | null>(null);
const versions = ref<ProjectVersionBoardItem[]>([]);
const projectStats = ref<BugStats | null>(null);
const isLoading = ref(false);
const isVersionSubmitting = ref(false);
const isProjectDeleting = ref(false);
const errorMessage = ref('');
const versionErrorMessage = ref('');
const versionForm = reactive<ProjectVersionPayload>({
  name: '',
  targetBranch: '',
  status: 'ACTIVE',
  description: '',
});

onMounted(() => {
  void loadProject();
});

watch(() => route.params.projectKey, () => {
  void loadProject();
});

async function loadProject() {
  const projectKey = currentProjectKey();
  if (!projectKey) {
    void router.push('/projects');
    return;
  }

  isLoading.value = true;
  errorMessage.value = '';

  try {
    const board = await getProjectBoard(projectKey);
    project.value = board.project;
    versions.value = board.versions;
    projectStats.value = board.stats;
  } catch (error) {
    project.value = null;
    versions.value = [];
    projectStats.value = null;
    errorMessage.value = error instanceof Error ? error.message : '项目详情加载失败';
  } finally {
    isLoading.value = false;
  }
}


async function removeProject() {
  if (!project.value || isProjectDeleting.value) {
    return;
  }

  const confirmed = window.confirm(`确定删除项目“${project.value.name}”吗？该项目下的版本、Bug、Agent 执行记录、工作区和预览产物都会被删除。`);
  if (!confirmed) {
    return;
  }

  errorMessage.value = '';
  isProjectDeleting.value = true;

  try {
    await deleteProject(project.value.projectKey);
    void router.push('/projects');
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '项目删除失败';
  } finally {
    isProjectDeleting.value = false;
  }
}

async function submitVersion() {
  if (!project.value) {
    return;
  }

  versionErrorMessage.value = '';
  isVersionSubmitting.value = true;

  try {
    await createProjectVersion(project.value.projectKey, {
      name: versionForm.name,
      targetBranch: versionForm.targetBranch,
      status: versionForm.status,
      description: versionForm.description,
    });
    resetVersionForm();
    await loadProject();
  } catch (error) {
    versionErrorMessage.value = error instanceof Error ? error.message : '版本保存失败';
  } finally {
    isVersionSubmitting.value = false;
  }
}

async function toggleVersionStatus(version: ProjectVersionBoardItem) {
  if (!project.value || !version.id) {
    return;
  }

  versionErrorMessage.value = '';
  isVersionSubmitting.value = true;

  try {
    await updateProjectVersion(project.value.projectKey, version.id, {
      status: version.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE',
    });
    await loadProject();
  } catch (error) {
    versionErrorMessage.value = error instanceof Error ? error.message : '版本状态更新失败';
  } finally {
    isVersionSubmitting.value = false;
  }
}

function resetVersionForm() {
  versionForm.name = '';
  versionForm.targetBranch = '';
  versionForm.status = 'ACTIVE';
  versionForm.description = '';
}

function currentProjectKey() {
  return typeof route.params.projectKey === 'string' ? route.params.projectKey : '';
}

function navigateTo(path: string) {
  void router.push(path);
}

function previewProviderLabel(provider: PreviewConfig['provider']) {
  const labels: Record<PreviewConfig['provider'], string> = {
    STATIC_NGINX: '静态预览部署',
    AI_STATIC: 'AI 静态适配',
  };

  return labels[provider];
}

function previewConfigItems(config: PreviewConfig) {
  const items = [
    { label: '构建命令', value: config.buildCommand },
    { label: '产物目录', value: config.distDir },
    { label: '构建命令提示', value: config.buildCommandHint },
    { label: '候选产物目录', value: config.artifactCandidates?.join('、') },
    { label: '允许调整构建配置', value: config.allowModifyBuildConfig === undefined ? undefined : config.allowModifyBuildConfig ? '允许' : '不允许' },
  ];

  return items.filter((item) => item.value !== undefined && item.value !== '');
}

</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <div class="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 max-sm:flex-col">
      <div>
        <h1 class="text-xl text-slate-900 font-semibold">项目详情</h1>
        <p class="mt-1 text-sm text-slate-500">查看 Agent 运行时读取的项目配置与版本分支。</p>
      </div>
      <div class="flex flex-wrap justify-end gap-2">
        <button class="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 font-medium hover:bg-slate-50" type="button" @click="navigateTo('/projects')">返回列表</button>
        <button v-if="project" class="rounded-md border border-red-200 px-4 py-2 text-sm text-red-700 font-medium hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60" type="button" :disabled="isProjectDeleting" @click="removeProject">
          {{ isProjectDeleting ? '删除中...' : '删除项目' }}
        </button>
        <button v-if="project" class="rounded-md bg-brand-600 px-4 py-2 text-sm text-white font-medium hover:bg-brand-700" type="button" @click="navigateTo(`/projects/${project.projectKey}/edit`)">编辑</button>
      </div>
    </div>

    <div v-if="errorMessage" class="mx-6 mt-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ errorMessage }}</div>
    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载项目详情...</div>
    <div v-else-if="!project" class="px-6 py-12 text-center text-sm text-slate-500">未找到该项目。</div>

    <div v-else class="grid gap-6 p-6">
      <div class="rounded-lg border border-slate-200 p-5">
        <div class="flex flex-wrap items-center gap-3">
          <span class="rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600">{{ project.projectKey }}</span>
        </div>
        <h2 class="mt-3 text-2xl text-slate-900 font-semibold">{{ project.name }}</h2>
        <p class="mt-2 whitespace-pre-wrap text-sm text-slate-600">{{ project.description || '暂无说明' }}</p>
      </div>

      <dl v-if="projectStats" class="grid grid-cols-6 gap-3 max-xl:grid-cols-3 max-sm:grid-cols-2">
        <div class="rounded-lg bg-slate-50 p-4"><dt class="text-xs text-slate-500 font-medium">总 Bug</dt><dd class="mt-1 text-2xl text-slate-900 font-semibold">{{ projectStats.total }}</dd></div>
        <div class="rounded-lg bg-amber-50 p-4"><dt class="text-xs text-amber-700 font-medium">待修复</dt><dd class="mt-1 text-2xl text-amber-900 font-semibold">{{ projectStats.pendingFix }}</dd></div>
        <div class="rounded-lg bg-blue-50 p-4"><dt class="text-xs text-blue-700 font-medium">修复中</dt><dd class="mt-1 text-2xl text-blue-900 font-semibold">{{ projectStats.processing }}</dd></div>
        <div class="rounded-lg bg-purple-50 p-4"><dt class="text-xs text-purple-700 font-medium">待验收</dt><dd class="mt-1 text-2xl text-purple-900 font-semibold">{{ projectStats.pendingQa }}</dd></div>
        <div class="rounded-lg bg-red-50 p-4"><dt class="text-xs text-red-700 font-medium">失败</dt><dd class="mt-1 text-2xl text-red-900 font-semibold">{{ projectStats.failed }}</dd></div>
        <div class="rounded-lg bg-emerald-50 p-4"><dt class="text-xs text-emerald-700 font-medium">已完成</dt><dd class="mt-1 text-2xl text-emerald-900 font-semibold">{{ projectStats.resolved }}</dd></div>
      </dl>

      <dl class="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
        <div class="rounded-lg bg-slate-50 p-4">
          <dt class="text-xs text-slate-500 font-medium">仓库地址</dt>
          <dd class="mt-1 break-all text-sm text-slate-900 font-semibold">{{ project.repoUrl || '未配置' }}</dd>
        </div>
        <div class="rounded-lg bg-slate-50 p-4 md:col-span-2">
          <dt class="text-xs text-slate-500 font-medium">默认环境说明</dt>
          <dd class="mt-1 whitespace-pre-wrap text-sm text-slate-900 font-semibold">{{ project.defaultEnvironment || '未配置' }}</dd>
        </div>
      </dl>

      <section class="rounded-lg border border-slate-200 p-5">
        <div class="flex items-start justify-between gap-4 max-lg:flex-col">
          <div>
            <h3 class="text-base text-slate-900 font-semibold">项目版本</h3>
            <p class="mt-1 text-sm text-slate-500">Bug 提交会绑定版本，并使用版本的目标分支运行 Agent。</p>
          </div>
          <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{{ versions.length }} 个版本</span>
        </div>

        <div v-if="versionErrorMessage" class="mt-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ versionErrorMessage }}</div>

        <div v-if="versions.length" class="mt-4 overflow-x-auto">
          <table class="min-w-full table-fixed divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50 text-xs text-slate-500 font-semibold uppercase tracking-wide">
              <tr>
                <th class="w-[28%] px-4 py-3 text-left">版本</th>
                <th class="w-[22%] px-4 py-3 text-left">目标分支</th>
                <th class="w-[16%] px-4 py-3 text-left">状态</th>
                <th class="w-[18%] px-4 py-3 text-left">统计</th>
                <th class="w-[20%] px-4 py-3 text-left">说明</th>
                <th class="w-[10%] px-4 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="version in versions" :key="version.id">
                <td class="px-4 py-3 text-slate-900 font-medium">{{ version.name }}</td>
                <td class="px-4 py-3 font-mono text-xs text-slate-600">{{ version.targetBranch }}</td>
                <td class="px-4 py-3">
                  <span :class="version.status === 'ACTIVE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'" class="rounded-full px-2.5 py-1 text-xs font-medium">
                    {{ version.status === 'ACTIVE' ? '启用中' : '已归档' }}
                  </span>
                </td>
                <td class="px-4 py-3 text-xs text-slate-500">
                  <button class="text-brand-600 hover:text-brand-700" type="button" @click="navigateTo(`/projects/${project.projectKey}/versions/${version.id}`)">
                    {{ version.stats.total }} 总 / {{ version.stats.pendingQa }} 待验收 / {{ version.stats.failed }} 失败
                  </button>
                </td>
                <td class="px-4 py-3 text-slate-500">{{ version.description || '暂无' }}</td>
                <td class="px-4 py-3 text-right">
                  <button
                    class="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-700 font-medium hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                    type="button"
                    :disabled="isVersionSubmitting"
                    @click="toggleVersionStatus(version)"
                  >
                    {{ version.status === 'ACTIVE' ? '归档' : '启用' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
          暂无项目版本。请先创建一个版本，Bug 提交时会使用版本的目标分支运行 Agent。
        </div>

        <form class="mt-5 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_140px] gap-3 rounded-lg bg-slate-50 p-4 max-lg:grid-cols-1" @submit.prevent="submitVersion">
          <input v-model.trim="versionForm.name" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" required placeholder="版本名称，例如：v1.0" />
          <input v-model.trim="versionForm.targetBranch" class="rounded-md border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" required placeholder="目标分支，例如：main 或 release/v1.0" />
          <button class="rounded-md bg-brand-600 px-4 py-2 text-sm text-white font-medium hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60" type="submit" :disabled="isVersionSubmitting">
            新增版本
          </button>
          <textarea v-model.trim="versionForm.description" class="col-span-3 min-h-18 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 max-lg:col-span-1" placeholder="版本说明，可选" />
        </form>
      </section>

      <section class="rounded-lg border border-slate-200 p-5">
        <h3 class="text-base text-slate-900 font-semibold">验证命令</h3>
        <div v-if="project.validationCommands.length" class="mt-3 grid gap-2">
          <code v-for="command in project.validationCommands" :key="command" class="rounded-md bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100">{{ command }}</code>
        </div>
        <p v-else class="mt-3 text-sm text-slate-500">暂无验证命令。</p>
      </section>

      <section class="rounded-lg border border-slate-200 p-5">
        <div class="flex items-start justify-between gap-3 max-sm:flex-col">
          <div>
            <h3 class="text-base text-slate-900 font-semibold">预览配置</h3>
            <p class="mt-1 text-sm text-slate-500">修复完成后用于生成测试验收链接。</p>
          </div>
          <span v-if="project.preview" class="rounded-full bg-brand-50 px-2.5 py-1 text-xs text-brand-700 font-medium">
            {{ previewProviderLabel(project.preview.provider) }}
          </span>
        </div>

        <div v-if="project.preview" class="mt-4 grid gap-3">
          <dl class="grid grid-cols-2 gap-3 max-lg:grid-cols-1">
            <div v-for="item in previewConfigItems(project.preview)" :key="item.label" class="rounded-lg bg-slate-50 p-3">
              <dt class="text-xs text-slate-500 font-medium">{{ item.label }}</dt>
              <dd class="mt-1 break-all text-sm text-slate-900 font-semibold">{{ item.value }}</dd>
            </div>
          </dl>
        </div>
        <p v-else class="mt-3 text-sm text-slate-500">未配置预览，Agent 修复完成后不会生成验收页面。</p>
      </section>
    </div>
  </section>
</template>
