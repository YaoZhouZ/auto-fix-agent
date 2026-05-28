<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import BreadcrumbHeader from '../../../components/BreadcrumbHeader.vue';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { deleteProject, deleteProjectVersion, getProjectBoard } from '../../../api/projects';
import { useMessage } from '../../../composables/useMessage';
import type { BugStats, PreviewConfig, Project, ProjectVersion } from '../../../types/projects';

const route = useRoute();
const router = useRouter();
const project = ref<Project | null>(null);
const versions = ref<ProjectVersion[]>([]);
const projectStats = ref<BugStats | null>(null);
const isLoading = ref(false);
const isVersionDeleting = ref(false);
const isProjectDeleting = ref(false);
const errorMessage = ref('');
const versionErrorMessage = ref('');
const message = useMessage();
const isProjectActionMenuOpen = ref(false);
const projectActionMenuRef = ref<HTMLElement | null>(null);

onMounted(() => {
  void loadProject();
  document.addEventListener('click', handleDocumentClick);
});

onUnmounted(() => {
  document.removeEventListener('click', handleDocumentClick);
});

watch(() => route.params.projectKey, () => {
  void loadProject();
});

const statsCards = computed(() => {
  if (!projectStats.value) {
    return [];
  }

  return [
    {
      label: '总 Bug',
      value: projectStats.value.total,
      class: 'bg-slate-100/90 ring-slate-200/80',
      labelClass: 'text-slate-600',
      valueClass: 'text-slate-950',
    },
    {
      label: '待修复',
      value: projectStats.value.pendingFix,
      class: 'bg-amber-50 ring-amber-100',
      labelClass: 'text-amber-700',
      valueClass: 'text-amber-900',
    },
    {
      label: '修复中',
      value: projectStats.value.processing,
      class: 'bg-blue-50 ring-blue-100',
      labelClass: 'text-blue-700',
      valueClass: 'text-blue-900',
    },
    {
      label: '待验收',
      value: projectStats.value.pendingQa,
      class: 'bg-purple-50 ring-purple-100',
      labelClass: 'text-purple-700',
      valueClass: 'text-purple-900',
    },
    {
      label: '失败',
      value: projectStats.value.failed,
      class: 'bg-red-50 ring-red-100',
      labelClass: 'text-red-700',
      valueClass: 'text-red-900',
    },
    {
      label: '已完成',
      value: projectStats.value.resolved,
      class: 'bg-emerald-50 ring-emerald-100',
      labelClass: 'text-emerald-700',
      valueClass: 'text-emerald-900',
    },
  ];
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
    await nextTick();
    restoreProjectDetailScroll();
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
    isProjectActionMenuOpen.value = false;
  }
}

async function removeVersion(version: ProjectVersion) {
  if (!project.value || isVersionDeleting.value) {
    return;
  }

  if (versions.value.length <= 1) {
    versionErrorMessage.value = '项目至少需要保留一个版本，最后一个版本不能删除';
    return;
  }

  const confirmed = window.confirm(`确定删除版本“${version.name}”吗？该版本下的全部 Bug、Agent 执行记录、本地工作区和预览产物都会被删除；如果存在 Agent 修复中的 Bug，将不允许删除。`);
  if (!confirmed) {
    return;
  }

  versionErrorMessage.value = '';
  isVersionDeleting.value = true;

  try {
    await deleteProjectVersion(project.value.projectKey, version.id);
    message.showMessage('版本及关联 Bug 已删除', 'success');
    await loadProject();
  } catch (error) {
    versionErrorMessage.value = error instanceof Error ? error.message : '版本删除失败';
  } finally {
    isVersionDeleting.value = false;
  }
}

function currentProjectKey() {
  return typeof route.params.projectKey === 'string' ? route.params.projectKey : '';
}

function navigateTo(path: string) {
  void router.push(path);
}

function toggleProjectActionMenu() {
  isProjectActionMenuOpen.value = !isProjectActionMenuOpen.value;
}

function navigateToVersionForm(path: string) {
  saveProjectDetailScroll();
  void router.push(path);
}

function saveProjectDetailScroll() {
  const scrollContainer = document.getElementById('app-content-scroll');
  if (!scrollContainer) {
    return;
  }

  sessionStorage.setItem(projectDetailScrollKey(), String(scrollContainer.scrollTop));
}

function restoreProjectDetailScroll() {
  const key = projectDetailScrollKey();
  const savedScrollTop = sessionStorage.getItem(key);
  if (savedScrollTop === null) {
    return;
  }

  window.setTimeout(() => {
    document.getElementById('app-content-scroll')?.scrollTo({ top: Number(savedScrollTop) || 0 });
    sessionStorage.removeItem(key);
  }, 0);
}

function projectDetailScrollKey() {
  return `autofix:project-detail-scroll:${currentProjectKey()}`;
}

function navigateToVersionBugs(version: ProjectVersion) {
  if (!project.value) {
    return;
  }

  void router.push({
    path: '/bugs',
    query: {
      projectKey: project.value.projectKey,
      versionId: version.id,
    },
  });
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

async function copyText(text: string | undefined, label: string) {
  if (!text) {
    return;
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      fallbackCopyText(text);
    }
    message.showMessage(`${label}已复制`, 'success');
  } catch {
    message.showMessage(`${label}复制失败`, 'error');
  }
}

function fallbackCopyText(text: string) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', 'true');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

function handleDocumentClick(event: MouseEvent) {
  if (!isProjectActionMenuOpen.value) {
    return;
  }

  const target = event.target;
  if (target instanceof Node && projectActionMenuRef.value?.contains(target)) {
    return;
  }

  isProjectActionMenuOpen.value = false;
}

</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <BreadcrumbHeader
      :items="[{ label: '项目管理', to: '/projects' }, { label: project?.name || '项目详情' }]"
      description="查看 Agent 运行时读取的项目配置与版本分支。"
      @navigate="navigateTo"
    >
      <template #actions>
        <BaseButton v-if="project" variant="primary" @click="navigateTo(`/projects/${project.projectKey}/edit`)">编辑</BaseButton>
        <div v-if="project" ref="projectActionMenuRef" class="relative">
          <button
            class="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-300"
            type="button"
            :aria-expanded="isProjectActionMenuOpen"
            aria-haspopup="menu"
            title="更多操作"
            @click.stop="toggleProjectActionMenu"
          >
            <svg class="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="19" cy="12" r="1.8" />
            </svg>
          </button>

          <div
            v-if="isProjectActionMenuOpen"
            class="absolute right-0 top-full z-30 mt-2 w-44 rounded-xl border border-slate-200/70 bg-white p-1.5 shadow-xl shadow-slate-900/10 ring-1 ring-black/5"
            role="menu"
            @click.stop
          >
            <button
              class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-500 transition hover:bg-red-50/80 disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              :disabled="isProjectDeleting"
              @click="removeProject"
            >
              <svg class="h-4 w-4 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M4 7h16" />
                <path d="M10 11v6" />
                <path d="M14 11v6" />
                <path d="M6 7l1 13h10l1-13" />
                <path d="M9 7V4h6v3" />
              </svg>
              {{ isProjectDeleting ? '删除中...' : '删除项目' }}
            </button>
          </div>
        </div>
      </template>
    </BreadcrumbHeader>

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
        <div
          v-for="card in statsCards"
          :key="card.label"
          :class="['rounded-xl p-4 ring-1', card.class]"
        >
          <dt :class="['text-xs font-medium', card.labelClass]">{{ card.label }}</dt>
          <dd :class="['mt-1 text-2xl font-semibold tabular-nums', card.valueClass]">{{ card.value }}</dd>
        </div>
      </dl>

      <dl class="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 max-lg:grid-cols-1">
        <div class="rounded-lg bg-white p-4 shadow-sm shadow-slate-900/5 ring-1 ring-black/5">
          <dt class="flex items-center justify-between gap-3 text-xs text-slate-500 font-medium">
            <span>仓库地址</span>
            <button
              v-if="project.repoUrl"
              class="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              type="button"
              title="复制仓库地址"
              aria-label="复制仓库地址"
              @click="copyText(project.repoUrl, '仓库地址')"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            </button>
          </dt>
          <dd class="mt-2 break-all font-mono text-sm text-slate-900">{{ project.repoUrl || '未配置' }}</dd>
        </div>
        <div class="rounded-lg bg-white p-4 shadow-sm shadow-slate-900/5 ring-1 ring-black/5">
          <dt class="text-xs text-slate-500 font-medium">默认环境说明</dt>
          <dd class="mt-2 whitespace-pre-wrap text-sm text-slate-900">{{ project.defaultEnvironment || '未配置' }}</dd>
        </div>
      </dl>

      <section class="rounded-lg border border-slate-200 p-5">
        <div class="flex items-start justify-between gap-4 max-lg:flex-col">
          <div>
            <h3 class="text-base text-slate-900 font-semibold">项目版本</h3>
            <p class="mt-1 text-sm text-slate-500">Bug 提交会绑定版本，并使用版本的目标分支运行 Agent。</p>
          </div>
          <div class="flex items-center gap-3">
            <span class="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{{ versions.length }} 个版本</span>
            <BaseButton v-if="project" size="sm" variant="primary" @click="navigateToVersionForm(`/projects/${project.projectKey}/versions/new`)">新增版本</BaseButton>
          </div>
        </div>

        <div v-if="versionErrorMessage" class="mt-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ versionErrorMessage }}</div>

        <div v-if="versions.length" class="mt-4 overflow-x-auto">
          <table class="min-w-full table-fixed divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50 text-xs text-slate-500 font-semibold uppercase tracking-wide">
              <tr>
                <th class="w-[30%] px-4 py-3 text-left">版本</th>
                <th class="w-[26%] px-4 py-3 text-left">目标分支</th>
                <th class="w-[34%] px-4 py-3 text-left">说明</th>
                <th class="w-[10%] px-4 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="version in versions" :key="version.id" class="group cursor-pointer transition hover:bg-slate-50" @click="navigateToVersionBugs(version)">
                <td class="px-4 py-3 text-slate-900 font-medium">{{ version.name }}</td>
                <td class="px-4 py-3 font-mono text-xs text-slate-600">{{ version.targetBranch }}</td>
                <td class="px-4 py-3 text-slate-500">{{ version.description || '暂无' }}</td>
                <td class="px-4 py-3 text-right">
                  <div class="inline-flex items-center justify-end gap-1">
                    <button
                      type="button"
                      class="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition group-hover:text-slate-700 hover:bg-slate-100 hover:text-brand-700"
                      title="编辑版本"
                      aria-label="编辑版本"
                      @click.stop="navigateToVersionForm(`/projects/${project?.projectKey}/versions/${version.id}/edit`)"
                    >
                      <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      class="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition group-hover:text-slate-700 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                      :disabled="versions.length <= 1 || isVersionDeleting"
                      :title="versions.length <= 1 ? '最后一个版本不能删除' : '删除版本'"
                      aria-label="删除版本"
                      @click.stop="removeVersion(version)"
                    >
                      <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M4 7h16" />
                        <path d="M10 11v6" />
                        <path d="M14 11v6" />
                        <path d="M6 7l1 13h10l1-13" />
                        <path d="M9 7V4h6v3" />
                      </svg>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
          暂无项目版本。请先创建一个版本，Bug 提交时会使用版本的目标分支运行 Agent。
        </div>
      </section>

      <section class="rounded-lg border border-slate-200 p-5">
        <h3 class="text-base text-slate-900 font-semibold">验证命令</h3>
        <div v-if="project.validationCommands.length" class="mt-3 grid gap-2">
          <div v-for="command in project.validationCommands" :key="command" class="group relative">
            <code class="block rounded-lg bg-slate-950 px-3 py-2 pr-10 font-mono text-xs text-slate-100 shadow-sm">{{ command }}</code>
            <button
              class="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-white/10 hover:text-white"
              type="button"
              title="复制该命令"
              aria-label="复制该命令"
              @click="copyText(command, '验证命令')"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            </button>
          </div>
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
