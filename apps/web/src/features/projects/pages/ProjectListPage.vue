<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import BreadcrumbHeader from '../../../components/BreadcrumbHeader.vue';
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { listProjects } from '../../../api/projects';
import type { Project } from '../../../types/projects';

const router = useRouter();
const projects = ref<Project[]>([]);
const isLoading = ref(false);
const errorMessage = ref('');

onMounted(() => {
  void loadProjects();
});

async function loadProjects() {
  isLoading.value = true;
  errorMessage.value = '';

  try {
    projects.value = await listProjects();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '项目列表加载失败';
  } finally {
    isLoading.value = false;
  }
}

function navigateTo(path: string) {
  void router.push(path);
}

function openProject(project: Project) {
  const targetPath = project.versionCount > 0
    ? `/bugs?projectKey=${project.projectKey}`
    : `/projects/${project.projectKey}`;
  navigateTo(targetPath);
}
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <BreadcrumbHeader
      :items="[{ label: '项目管理' }]"
      description="以项目卡片维护仓库、分支、验证命令和预览配置。"
      @navigate="navigateTo"
    >
      <template #actions>
        <BaseButton variant="primary" @click="navigateTo('/projects/new')">
          新建项目
        </BaseButton>
      </template>
    </BreadcrumbHeader>

    <div v-if="errorMessage" class="mx-6 mt-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ errorMessage }}</div>
    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载项目...</div>
    <div v-else-if="projects.length === 0" class="px-6 py-12 text-center text-sm text-slate-500">暂无项目，请先创建一个项目。</div>

    <div v-else class="grid grid-cols-3 gap-5 p-6 max-xl:grid-cols-2 max-md:grid-cols-1">
      <article
        v-for="project in projects"
        :key="project.projectKey"
        class="group relative flex min-h-54 cursor-pointer overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm shadow-slate-900/5 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-900/10"
        role="button"
        tabindex="0"
        @click="openProject(project)"
        @keydown.enter="openProject(project)"
      >
        <div class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 via-brand-500 to-cyan-400" />

        <div class="flex min-w-0 flex-1 flex-col">
          <div class="p-5 pb-4">
            <div class="flex items-start gap-3">
              <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
                <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" stroke="currentColor" stroke-width="1.8" />
                  <path d="M8 9h8M8 13h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                </svg>
              </div>
              <div class="min-w-0 flex-1">
                <h2 class="truncate text-base text-slate-900 font-semibold tracking-tight group-hover:text-blue-700">{{ project.name }}</h2>
                <div class="mt-2 flex min-w-0 flex-wrap items-center gap-2">
                  <span class="max-w-full truncate rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-500 ring-1 ring-slate-200/70" :title="project.projectKey">{{ project.projectKey }}</span>
                  <span class="rounded-md bg-blue-50 px-2 py-0.5 text-xs text-blue-600 ring-1 ring-blue-100">{{ project.versionCount }} 个版本</span>
                </div>
              </div>
            </div>

            <p class="mt-4 line-clamp-2 min-h-10 text-sm leading-5 text-slate-500">
              {{ project.description || '暂无项目说明' }}
            </p>
          </div>

          <div class="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-5 py-3">
            <span class="truncate text-xs text-slate-400">点击卡片进入 Bug 看板</span>
            <div class="flex shrink-0 items-center gap-2">
              <BaseButton variant="ghost" size="sm" @click.stop="navigateTo(`/projects/${project.projectKey}`)">
                详情
              </BaseButton>
              <BaseButton variant="link" size="sm" @click.stop="navigateTo(`/projects/${project.projectKey}/edit`)">
                编辑
              </BaseButton>
            </div>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>
