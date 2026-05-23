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
        <p class="mt-1 text-sm text-slate-500">集中维护仓库、默认分支、验证命令和预览配置。</p>
      </div>
      <button class="rounded-md bg-brand-600 px-4 py-2 text-sm text-white font-medium hover:bg-brand-700" type="button" @click="navigateTo('/projects/new')">
        新建项目
      </button>
    </div>

    <div v-if="errorMessage" class="mx-6 mt-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ errorMessage }}</div>
    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载项目...</div>
    <div v-else-if="projects.length === 0" class="px-6 py-12 text-center text-sm text-slate-500">暂无项目，请先创建一个项目。</div>

    <div v-else class="overflow-x-auto">
      <table class="min-w-full table-fixed divide-y divide-slate-200 text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500 font-semibold uppercase tracking-wide">
          <tr>
            <th class="w-[26%] px-6 py-3 text-left">项目</th>
            <th class="w-[34%] px-6 py-3 text-left">仓库</th>
            <th class="w-[14%] px-6 py-3 text-left">默认分支</th>
            <th class="w-[12%] px-6 py-3 text-left">状态</th>
            <th class="w-[14%] px-6 py-3 text-right">操作</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 bg-white">
          <tr v-for="project in projects" :key="project.projectKey" class="hover:bg-slate-50">
            <td class="px-6 py-4 align-top">
              <div class="min-w-0">
                <button class="block max-w-full truncate text-left text-slate-900 font-medium hover:text-brand-700" type="button" @click="navigateTo(`/projects/${project.projectKey}`)">
                  {{ project.name }}
                </button>
                <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span class="rounded bg-slate-100 px-1.5 py-0.5 font-mono">{{ project.projectKey }}</span>
                  <span :class="project.source === 'DATABASE' ? 'text-emerald-600' : 'text-amber-600'">{{ project.source === 'DATABASE' ? '数据库' : '配置兜底' }}</span>
                </div>
              </div>
            </td>
            <td class="px-6 py-4 align-top text-slate-600">
              <span class="block truncate" :title="project.repoUrl">{{ project.repoUrl || '未配置' }}</span>
              <span class="mt-1 block text-xs text-slate-400">{{ project.validationCommands.length }} 条验证命令</span>
            </td>
            <td class="px-6 py-4 align-top font-mono text-xs text-slate-600">{{ project.defaultBranch }}</td>
            <td class="px-6 py-4 align-top">
              <span :class="project.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'" class="inline-flex rounded-full px-2.5 py-1 text-xs font-medium">
                {{ project.enabled ? '已启用' : '已禁用' }}
              </span>
            </td>
            <td class="px-6 py-4 align-top text-right">
              <div class="inline-flex gap-2">
                <button class="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-700 font-medium hover:bg-slate-50" type="button" @click="navigateTo(`/projects/${project.projectKey}`)">详情</button>
                <button class="rounded-md border border-brand-200 px-3 py-1.5 text-xs text-brand-700 font-medium hover:bg-brand-50" type="button" @click="navigateTo(`/projects/${project.projectKey}/edit`)">编辑</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
