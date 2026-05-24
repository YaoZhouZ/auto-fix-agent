<script setup lang="ts">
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
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <div class="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 max-sm:flex-col">
      <div>
        <h1 class="text-xl text-slate-900 font-semibold">项目管理</h1>
        <p class="mt-1 text-sm text-slate-500">以项目卡片维护仓库、分支、验证命令和预览配置。</p>
      </div>
      <button class="rounded-md bg-brand-600 px-4 py-2 text-sm text-white font-medium hover:bg-brand-700" type="button" @click="navigateTo('/projects/new')">
        新建项目
      </button>
    </div>

    <div v-if="errorMessage" class="mx-6 mt-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ errorMessage }}</div>
    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载项目...</div>
    <div v-else-if="projects.length === 0" class="px-6 py-12 text-center text-sm text-slate-500">暂无项目，请先创建一个项目。</div>

    <div v-else class="grid grid-cols-3 gap-4 p-6 max-xl:grid-cols-2 max-md:grid-cols-1">
      <article
        v-for="project in projects"
        :key="project.projectKey"
        class="group cursor-pointer rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-200 hover:shadow-md"
        role="button"
        tabindex="0"
        @click="navigateTo(`/projects/${project.projectKey}`)"
        @keydown.enter="navigateTo(`/projects/${project.projectKey}`)"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h2 class="truncate text-base text-slate-900 font-semibold group-hover:text-brand-700">{{ project.name }}</h2>
            <p class="mt-1 truncate font-mono text-xs text-slate-500">{{ project.projectKey }}</p>
          </div>
          <span :class="project.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'" class="shrink-0 rounded-full px-2.5 py-1 text-xs font-medium">
            {{ project.enabled ? '已启用' : '已禁用' }}
          </span>
        </div>

        <p class="mt-4 line-clamp-2 min-h-10 text-sm leading-5 text-slate-500">
          {{ project.description || '暂无项目说明' }}
        </p>

        <div class="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
          <span class="truncate font-mono" :title="project.defaultBranch">{{ project.defaultBranch }}</span>
          <button
            class="rounded-md px-2 py-1 text-brand-700 font-medium hover:bg-brand-50"
            type="button"
            @click.stop="navigateTo(`/projects/${project.projectKey}/edit`)"
          >
            编辑
          </button>
        </div>
      </article>
    </div>
  </section>
</template>
