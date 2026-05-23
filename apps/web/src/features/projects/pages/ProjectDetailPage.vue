<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getProject } from '../../../api/projects';
import type { Project } from '../../../types/projects';

const route = useRoute();
const router = useRouter();
const project = ref<Project | null>(null);
const isLoading = ref(false);
const errorMessage = ref('');

onMounted(() => {
  void loadProject();
});

watch(() => route.params.projectKey, () => {
  void loadProject();
});

async function loadProject() {
  const projectKey = typeof route.params.projectKey === 'string' ? route.params.projectKey : '';
  if (!projectKey) {
    void router.push('/projects');
    return;
  }

  isLoading.value = true;
  errorMessage.value = '';

  try {
    project.value = await getProject(projectKey);
  } catch (error) {
    project.value = null;
    errorMessage.value = error instanceof Error ? error.message : '项目详情加载失败';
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
        <h1 class="text-xl text-slate-900 font-semibold">项目详情</h1>
        <p class="mt-1 text-sm text-slate-500">查看 Agent 运行时读取的项目配置。</p>
      </div>
      <div class="flex gap-2">
        <button class="rounded-md border border-slate-300 px-4 py-2 text-sm text-slate-700 font-medium hover:bg-slate-50" type="button" @click="navigateTo('/projects')">返回列表</button>
        <button v-if="project" class="rounded-md bg-brand-600 px-4 py-2 text-sm text-white font-medium hover:bg-brand-700" type="button" @click="navigateTo(`/projects/${project.projectKey}/edit`)">编辑</button>
      </div>
    </div>

    <div v-if="errorMessage" class="mx-6 mt-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ errorMessage }}</div>
    <div v-if="isLoading" class="px-6 py-12 text-center text-sm text-slate-500">正在加载项目详情...</div>
    <div v-else-if="!project" class="px-6 py-12 text-center text-sm text-slate-500">未找到该项目。</div>

    <div v-else class="grid gap-6 p-6">
      <div class="rounded-lg border border-slate-200 p-5">
        <div class="flex flex-wrap items-center gap-3">
          <span :class="project.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'" class="rounded-full px-2.5 py-1 text-xs font-medium">{{ project.enabled ? '已启用' : '已禁用' }}</span>
          <span class="rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600">{{ project.projectKey }}</span>
          <span class="text-xs text-slate-500">{{ project.source === 'DATABASE' ? '数据库配置' : 'projects.json 兜底配置' }}</span>
        </div>
        <h2 class="mt-3 text-2xl text-slate-900 font-semibold">{{ project.name }}</h2>
        <p class="mt-2 whitespace-pre-wrap text-sm text-slate-600">{{ project.description || '暂无说明' }}</p>
      </div>

      <dl class="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
        <div class="rounded-lg bg-slate-50 p-4">
          <dt class="text-xs text-slate-500 font-medium">仓库地址</dt>
          <dd class="mt-1 break-all text-sm text-slate-900 font-semibold">{{ project.repoUrl || '未配置' }}</dd>
        </div>
        <div class="rounded-lg bg-slate-50 p-4">
          <dt class="text-xs text-slate-500 font-medium">默认分支</dt>
          <dd class="mt-1 font-mono text-sm text-slate-900 font-semibold">{{ project.defaultBranch }}</dd>
        </div>
      </dl>

      <section class="rounded-lg border border-slate-200 p-5">
        <h3 class="text-base text-slate-900 font-semibold">验证命令</h3>
        <div v-if="project.validationCommands.length" class="mt-3 grid gap-2">
          <code v-for="command in project.validationCommands" :key="command" class="rounded-md bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100">{{ command }}</code>
        </div>
        <p v-else class="mt-3 text-sm text-slate-500">暂无验证命令。</p>
      </section>

      <section class="rounded-lg border border-slate-200 p-5">
        <h3 class="text-base text-slate-900 font-semibold">预览配置</h3>
        <pre class="mt-3 max-h-80 overflow-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">{{ project.preview ? JSON.stringify(project.preview, null, 2) : '未配置' }}</pre>
      </section>
    </div>
  </section>
</template>
