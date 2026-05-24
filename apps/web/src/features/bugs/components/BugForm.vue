<script setup lang="ts">
import { computed, ref } from 'vue';
import BaseButton from '../../../components/BaseButton.vue';
import UserAvatar from '../../../components/UserAvatar.vue';
import type { AuthUser } from '../../../types/auth';
import type { CreateBugPayload } from '../../../types/bugs';
import type { Project, ProjectVersion } from '../../../types/projects';

const props = defineProps<{
  form: CreateBugPayload;
  isSubmitting: boolean;
  submitLabel: string;
  submittingLabel: string;
  resetLabel?: string;
  projects: Project[];
  projectVersions: ProjectVersion[];
  users: AuthUser[];
  currentUser: AuthUser | null;
  canManageAssignee?: boolean;
}>();

const emit = defineEmits<{
  submit: [];
  reset: [];
  projectChange: [projectKey: string];
  versionChange: [versionId: string];
}>();

const isAdvancedOpen = ref(false);
const canUseAdvanced = computed(() => props.currentUser?.role === 'ADMIN');
const canSelectAssignee = computed(() => props.canManageAssignee !== false);

const selectedAssignee = computed(() => props.users.find((user) => user.id === props.form.assigneeId) || null);

function roleLabel(role: AuthUser['role']) {
  if (role === 'ADMIN') {
    return '管理员';
  }
  if (role === 'DEVELOPER') {
    return '研发';
  }
  return '测试';
}

function handleProjectChange(projectKey: string) {
  emit('projectChange', projectKey);
}

function handleVersionChange(versionId: string) {
  emit('versionChange', versionId);
}

</script>

<template>
  <form class="grid gap-6 p-6" @submit.prevent="emit('submit')">
    <section class="rounded-xl border border-slate-200 bg-slate-50/60 p-5">
      <div class="mb-4 flex items-center gap-3">
        <span class="h-7 w-7 flex items-center justify-center rounded-full bg-brand-600 text-sm text-white font-semibold">1</span>
        <div>
          <h3 class="text-base text-slate-900 font-semibold">选择项目与版本</h3>
          <p class="text-sm text-slate-500">系统会自动带出仓库、目标分支和默认环境。</p>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
        <div class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-project">所属项目</label>
          <select
            v-if="projects.length"
            id="bug-project"
            class="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
            :value="form.projectKey"
            required
            @change="handleProjectChange(($event.target as HTMLSelectElement).value)"
          >
            <option value="" disabled>请选择项目</option>
            <option v-for="project in projects" :key="project.projectKey" :value="project.projectKey">
              {{ project.name }}
            </option>
          </select>
          <input v-else id="bug-project" v-model.trim="form.projectKey" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="项目标识" />
        </div>

        <div class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-version">项目版本</label>
          <select
            v-if="projectVersions.length"
            id="bug-version"
            class="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
            :value="form.projectVersionId"
            required
            @change="handleVersionChange(($event.target as HTMLSelectElement).value)"
          >
            <option value="" disabled>请选择版本</option>
            <option v-for="version in projectVersions" :key="version.id" :value="version.id">
              {{ version.name }} · {{ version.targetBranch }}
            </option>
          </select>
          <input v-else id="bug-version" class="rounded-md border border-slate-300 bg-slate-100 px-3 py-2 text-sm text-slate-500" disabled value="该项目暂无可用版本，请先在项目详情中创建版本" />
        </div>

        <div v-if="canSelectAssignee" class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-assignee">经办人</label>
          <div class="flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2">
            <UserAvatar :user="selectedAssignee" size="sm" />
            <select
              id="bug-assignee"
              v-model="form.assigneeId"
              class="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none"
            >
              <option value="">暂不指派</option>
              <option v-for="user in users" :key="user.id" :value="user.id">
                {{ user.displayName || user.username }} · {{ roleLabel(user.role) }}
              </option>
            </select>
          </div>
        </div>
      </div>
    </section>

    <section class="rounded-xl border border-slate-200 p-5">
      <div class="mb-4 flex items-center gap-3">
        <span class="h-7 w-7 flex items-center justify-center rounded-full bg-brand-600 text-sm text-white font-semibold">2</span>
        <div>
          <h3 class="text-base text-slate-900 font-semibold">填写缺陷内容</h3>
          <p class="text-sm text-slate-500">按测试反馈习惯描述现象，Agent 会基于结构化信息生成修复 Prompt。</p>
        </div>
      </div>

      <div class="grid gap-5">
        <div class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-title">标题</label>
          <input id="bug-title" v-model.trim="form.title" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="例如：登录按钮点击后无响应" />
        </div>

        <div class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-description">缺陷描述</label>
          <textarea id="bug-description" v-model.trim="form.description" class="min-h-24 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="用一句话说明问题现象、影响范围和出现位置。" />
        </div>

        <div class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-steps">复现步骤</label>
          <textarea id="bug-steps" v-model.trim="form.reproduceSteps" class="min-h-44 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="建议包含：操作路径、输入数据、实际结果、期望结果、环境信息。" />
        </div>

        <div class="grid grid-cols-2 gap-4 max-md:grid-cols-1">
          <div class="grid gap-2">
            <label class="text-sm text-slate-700 font-medium" for="bug-actual">实际结果</label>
            <textarea id="bug-actual" v-model.trim="form.actualResult" class="min-h-24 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="当前看到的错误、异常或不符合预期的表现。" />
          </div>
          <div class="grid gap-2">
            <label class="text-sm text-slate-700 font-medium" for="bug-expected">期望结果</label>
            <textarea id="bug-expected" v-model.trim="form.expectedResult" class="min-h-24 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="正确情况下应该展示或执行的结果。" />
          </div>
        </div>

        <div class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-env">环境信息</label>
          <textarea id="bug-env" v-model.trim="form.environment" class="min-h-20 rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" required placeholder="选择项目后会自动带出默认环境，也可以补充浏览器、系统、测试地址等。" />
        </div>
      </div>
    </section>

    <section v-if="canUseAdvanced" class="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-5">
      <button class="flex w-full items-center justify-between text-left" type="button" @click="isAdvancedOpen = !isAdvancedOpen">
        <span>
          <span class="text-sm text-slate-900 font-semibold">管理员高级配置</span>
          <span class="mt-1 block text-xs text-slate-500">仅用于临时覆盖仓库和重试次数。</span>
        </span>
        <span class="text-xs text-brand-600 font-medium">{{ isAdvancedOpen ? '收起' : '展开' }}</span>
      </button>

      <div v-if="isAdvancedOpen" class="mt-4 grid gap-4">
        <div class="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
          <div class="grid gap-2">
            <label class="text-sm text-slate-700 font-medium" for="bug-retries">最大重试</label>
            <input id="bug-retries" v-model.number="form.maxRetries" class="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" type="number" min="1" max="10" required />
          </div>
        </div>
        <div class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-repo">目标仓库</label>
          <input id="bug-repo" v-model.trim="form.repoUrl" class="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-3 focus:ring-brand-100" placeholder="默认使用项目仓库" />
        </div>
      </div>
    </section>

    <div class="flex justify-end gap-3 border-t border-slate-200 pt-5">
      <BaseButton @click="emit('reset')">
        {{ resetLabel || '重置' }}
      </BaseButton>
      <BaseButton type="submit" variant="primary" :disabled="isSubmitting">
        {{ isSubmitting ? submittingLabel : submitLabel }}
      </BaseButton>
    </div>
  </form>
</template>
