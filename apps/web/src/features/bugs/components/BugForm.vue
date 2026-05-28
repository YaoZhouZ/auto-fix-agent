<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue';
import BaseButton from '../../../components/BaseButton.vue';
import BaseModal from '../../../components/BaseModal.vue';
import BaseSelect from '../../../components/BaseSelect.vue';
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
const isEnvironmentEditing = ref(false);
const canUseAdvanced = computed(() => props.currentUser?.role === 'ADMIN');
const canSelectAssignee = computed(() => props.canManageAssignee !== false);

const selectedAssignee = computed(() => props.users.find((user) => user.id === props.form.assigneeId) || null);
const projectOptions = computed(() => props.projects.map((project) => ({
  label: project.name,
  value: project.projectKey,
})));
const versionOptions = computed(() => props.projectVersions.map((version) => ({
  label: `${version.name} · ${version.targetBranch}`,
  value: version.id,
})));
const assigneeOptions = computed(() => [
  { label: '暂不指派', value: '' },
  ...props.users.map((user) => ({
    label: `${user.displayName || user.username} · ${roleLabel(user.role)}`,
    value: user.id,
  })),
]);



const maxAttachmentCount = 6;
const maxAttachmentSize = 10 * 1024 * 1024;
const attachmentInputRef = ref<HTMLInputElement | null>(null);
const previewImage = ref<{ name: string; url: string } | null>(null);
const isPreviewOpen = computed({
  get: () => previewImage.value !== null,
  set: (value: boolean) => {
    if (!value) {
      previewImage.value = null;
    }
  },
});
const imagePreviewUrls = new Map<File, string>();
const selectedAttachmentSize = computed(() => (props.form.attachments || []).reduce((total, file) => total + file.size, 0));
const remainingAttachmentCount = computed(() => Math.max(maxAttachmentCount - (props.form.attachments?.length || 0), 0));

const inputClass = 'h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-500 focus:ring-3 focus:ring-brand-100';
const textareaClass = 'min-h-20 resize-none overflow-hidden rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm leading-6 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-500 focus:ring-3 focus:ring-brand-100';

function handleAttachmentChange(event: Event) {
  const input = event.target as HTMLInputElement;
  appendAttachments(Array.from(input.files || []));
  input.value = '';
}

function appendAttachments(files: File[]) {
  const existingFiles = props.form.attachments || [];
  const nextFiles = [...existingFiles];

  files.forEach((file) => {
    if (nextFiles.length >= maxAttachmentCount || file.size > maxAttachmentSize || hasSameFile(nextFiles, file)) {
      return;
    }

    nextFiles.push(file);
  });

  props.form.attachments = nextFiles;
}

function triggerAttachmentPicker() {
  attachmentInputRef.value?.click();
}

function removeAttachment(file: File) {
  const previewUrl = imagePreviewUrls.get(file);
  props.form.attachments = (props.form.attachments || []).filter((item) => item !== file);
  if (previewUrl && previewImage.value?.url === previewUrl) {
    previewImage.value = null;
  }
  revokeImagePreviewUrl(file);
}

function clearAttachments() {
  (props.form.attachments || []).forEach(revokeImagePreviewUrl);
  props.form.attachments = [];
  previewImage.value = null;
}

function hasSameFile(files: File[], target: File) {
  return files.some((file) => file.name === target.name && file.size === target.size && file.lastModified === target.lastModified);
}

function isImageFile(file: File) {
  return file.type.startsWith('image/');
}

function openImagePreview(file: File) {
  if (!isImageFile(file)) {
    return;
  }

  previewImage.value = {
    name: file.name,
    url: getImagePreviewUrl(file),
  };
}

function getImagePreviewUrl(file: File) {
  const existingUrl = imagePreviewUrls.get(file);
  if (existingUrl) {
    return existingUrl;
  }

  const url = URL.createObjectURL(file);
  imagePreviewUrls.set(file, url);
  return url;
}

function revokeImagePreviewUrl(file: File) {
  const url = imagePreviewUrls.get(file);
  if (!url) {
    return;
  }

  URL.revokeObjectURL(url);
  imagePreviewUrls.delete(file);
}

onBeforeUnmount(() => {
  imagePreviewUrls.forEach((url) => URL.revokeObjectURL(url));
  imagePreviewUrls.clear();
});

function formatFileSize(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

async function startEnvironmentEdit() {
  isEnvironmentEditing.value = true;
  await nextTick();
  document.getElementById('bug-env')?.focus();
}

function autoResizeTextarea(event: Event) {
  const textarea = event.target as HTMLTextAreaElement;
  textarea.style.height = 'auto';
  textarea.style.height = `${textarea.scrollHeight}px`;
}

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
        <span class="h-7 w-7 flex items-center justify-center rounded-full bg-brand-100 text-sm text-brand-700 font-semibold">1</span>
        <div>
          <h3 class="text-base text-slate-900 font-semibold">选择项目与版本</h3>
          <p class="text-sm text-slate-500">系统会自动带出仓库、目标分支和默认环境。</p>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4 max-lg:grid-cols-1">
        <div class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-project">所属项目</label>
          <BaseSelect
            v-if="projects.length"
            class="h-11 rounded-lg border border-slate-200 bg-white px-1 hover:border-slate-300 hover:bg-white focus-within:bg-white"
            :model-value="form.projectKey"
            :options="projectOptions"
            placeholder="请选择项目"
            @change="handleProjectChange"
          />
          <input v-else id="bug-project" v-model.trim="form.projectKey" :class="inputClass" required placeholder="项目标识" />
        </div>

        <div class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-version">项目版本</label>
          <BaseSelect
            v-if="projectVersions.length"
            class="h-11 rounded-lg border border-slate-200 bg-white px-1 hover:border-slate-300 hover:bg-white focus-within:bg-white"
            :model-value="form.projectVersionId"
            :options="versionOptions"
            placeholder="请选择版本"
            @change="handleVersionChange"
          />
          <input v-else id="bug-version" class="h-11 rounded-lg border border-slate-200 bg-slate-100 px-3 text-sm text-slate-500" disabled value="该项目暂无可用版本，请先在项目详情中创建版本" />
        </div>

        <div v-if="canSelectAssignee" class="grid gap-2">
          <div class="flex items-center justify-between gap-2">
            <label class="text-sm text-slate-700 font-medium" for="bug-assignee">经办人</label>
            <button
              v-if="currentUser"
              type="button"
              class="rounded-md px-2 py-0.5 text-xs text-brand-600 font-medium transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent"
              :disabled="form.assigneeId === currentUser.id"
              @click="form.assigneeId = currentUser.id"
            >
              分配给我
            </button>
          </div>
          <div class="flex min-w-0 items-center gap-2">
            <UserAvatar :user="selectedAssignee" size="sm" />
            <BaseSelect
              v-model="form.assigneeId"
              class="h-10 min-w-34 flex-1 rounded-lg border border-slate-200 bg-white px-1 hover:border-slate-300 hover:bg-white focus-within:bg-white"
              size="sm"
              :options="assigneeOptions"
            />
          </div>
        </div>
      </div>
    </section>

    <section class="rounded-xl border border-slate-200 p-5">
      <div class="mb-4 flex items-center gap-3">
        <span class="h-7 w-7 flex items-center justify-center rounded-full bg-brand-100 text-sm text-brand-700 font-semibold">2</span>
        <div>
          <h3 class="flex items-center gap-2 text-base text-slate-900 font-semibold">
            <span>填写缺陷内容</span>
            <span class="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700 ring-1 ring-brand-100">✨ AI Prompt</span>
          </h3>
          <p class="text-sm text-slate-500">按测试反馈习惯描述现象，Agent 会基于结构化信息生成修复 Prompt。</p>
        </div>
      </div>

      <div class="grid gap-5">
        <div class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-title">标题</label>
          <input id="bug-title" v-model.trim="form.title" :class="inputClass" required placeholder="例如：登录按钮点击后无响应" />
        </div>

        <div class="grid gap-2">
          <div class="flex items-center justify-between gap-3">
            <label class="text-sm text-slate-700 font-medium" for="bug-description">缺陷描述</label>
            <span class="text-xs text-slate-400">建议说明影响范围和出现位置</span>
          </div>
          <textarea id="bug-description" v-model.trim="form.description" :class="textareaClass" rows="2" required placeholder="例如：进入订单详情后点击导出按钮无响应，控制台出现 500 错误，影响运营导出数据。" @input="autoResizeTextarea" />
        </div>

        <div class="grid gap-2">
          <div class="flex items-center justify-between gap-3">
            <label class="text-sm text-slate-700 font-medium" for="bug-steps">复现步骤</label>
            <span class="text-xs text-slate-400">越结构化，Agent 越容易定位</span>
          </div>
          <textarea id="bug-steps" v-model.trim="form.reproduceSteps" :class="textareaClass" rows="3" required placeholder="1. 打开订单详情页&#10;2. 点击右上角导出按钮&#10;3. 观察页面反馈和控制台报错" @input="autoResizeTextarea" />
        </div>

        <div class="grid grid-cols-2 gap-4 max-md:grid-cols-1">
          <div class="grid gap-2">
            <label class="text-sm text-slate-700 font-medium" for="bug-actual">实际结果</label>
            <textarea id="bug-actual" v-model.trim="form.actualResult" :class="textareaClass" rows="2" required placeholder="当前看到的错误、异常或不符合预期的表现。" @input="autoResizeTextarea" />
          </div>
          <div class="grid gap-2">
            <label class="text-sm text-slate-700 font-medium" for="bug-expected">期望结果</label>
            <textarea id="bug-expected" v-model.trim="form.expectedResult" :class="textareaClass" rows="2" required placeholder="正确情况下应该展示或执行的结果。" @input="autoResizeTextarea" />
          </div>
        </div>

        <div class="grid gap-2">
          <div class="flex items-center justify-between gap-3">
            <label class="text-sm text-slate-700 font-medium" for="bug-env">环境信息</label>
            <button
              class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-brand-600 transition hover:bg-brand-50"
              type="button"
              @click="startEnvironmentEdit"
            >
              <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
              编辑
            </button>
          </div>
          <textarea
            v-if="isEnvironmentEditing"
            id="bug-env"
            v-model.trim="form.environment"
            :class="textareaClass"
            rows="3"
            required
            placeholder="选择项目后会自动带出默认环境，也可以补充浏览器、系统、测试地址等。"
            @input="autoResizeTextarea"
          />
          <div v-else class="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700 ring-1 ring-black/5">
            <p class="whitespace-pre-wrap break-words leading-6">{{ form.environment || '暂无环境信息，点击右侧编辑补充。' }}</p>
          </div>
        </div>

        <div class="grid gap-3">
          <div class="flex items-center justify-between gap-3">
            <label class="text-sm text-slate-700 font-medium" for="bug-attachments">附件</label>
            <span class="text-xs text-slate-400">最多 6 个，单个 10MB</span>
          </div>
          <input
            id="bug-attachments"
            ref="attachmentInputRef"
            class="sr-only"
            multiple
            type="file"
            @change="handleAttachmentChange"
          />
          <button
            class="group flex min-h-24 w-full items-center justify-between gap-4 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-4 text-left transition hover:border-brand-300 hover:bg-brand-50/30 disabled:cursor-not-allowed disabled:bg-slate-50"
            type="button"
            :disabled="remainingAttachmentCount === 0"
            @click="triggerAttachmentPicker"
          >
            <span class="flex min-w-0 items-center gap-3">
              <span class="h-10 w-10 shrink-0 flex items-center justify-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-brand-100 transition group-hover:bg-brand-100">
                <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                </svg>
              </span>
              <span class="min-w-0">
                <span class="block text-sm text-slate-900 font-semibold">选择或继续添加附件</span>
                <span class="mt-1 block text-xs text-slate-500">支持截图、日志、录屏等材料；再次选择会自动累加。</span>
              </span>
            </span>
            <span class="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 font-medium shadow-sm transition group-hover:border-brand-200 group-hover:text-brand-700">
              选择文件
            </span>
          </button>
          <div v-if="form.attachments?.length" class="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div class="mb-3 flex items-center justify-between gap-3">
              <p class="text-xs text-slate-500">已选择 {{ form.attachments.length }} 个附件，共 {{ formatFileSize(selectedAttachmentSize) }}，还可添加 {{ remainingAttachmentCount }} 个</p>
              <button class="shrink-0 rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50 hover:text-red-700" type="button" @click="clearAttachments">清空</button>
            </div>
            <ul class="grid gap-2">
              <li v-for="file in form.attachments" :key="`${file.name}-${file.size}-${file.lastModified}`" class="flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
                <button
                  class="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-slate-400 disabled:cursor-default"
                  type="button"
                  :disabled="!isImageFile(file)"
                  :title="isImageFile(file) ? '点击预览图片' : '非图片附件'"
                  @click="openImagePreview(file)"
                >
                  <img v-if="isImageFile(file)" class="h-full w-full object-cover" :src="getImagePreviewUrl(file)" :alt="file.name" />
                  <svg v-else class="mx-auto h-full w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M7 3h7l4 4v14H7V3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
                    <path d="M14 3v5h5" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
                  </svg>
                </button>
                <div class="min-w-0 flex-1">
                  <p class="truncate text-sm text-slate-900 font-medium" :title="file.name">{{ file.name }}</p>
                  <p class="mt-0.5 text-xs text-slate-500">{{ file.type || '未知类型' }} · {{ formatFileSize(file.size) }}</p>
                </div>
                <button
                  class="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                  type="button"
                  aria-label="删除附件"
                  @click="removeAttachment(file)"
                >
                  <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path d="M6 7h12M10 11v6M14 11v6M9 7l1-2h4l1 2M8 7v12h8V7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
              </li>
            </ul>
          </div>
          <p class="text-xs text-slate-500">附件会保存在服务器本地路径，并在 Agent Prompt 中提供给 AI 参考。</p>
        </div>

      </div>
    </section>

    <BaseModal v-model="isPreviewOpen" :title="previewImage?.name || '图片预览'" width-class="max-w-5xl">
      <div v-if="previewImage" class="flex max-h-[72vh] items-center justify-center overflow-auto rounded-lg bg-slate-950 p-3">
        <img class="max-h-[68vh] max-w-full rounded-md object-contain" :src="previewImage.url" :alt="previewImage.name" />
      </div>
    </BaseModal>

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
            <input id="bug-retries" v-model.number="form.maxRetries" :class="inputClass" type="number" min="1" max="10" required />
          </div>
        </div>
        <div class="grid gap-2">
          <label class="text-sm text-slate-700 font-medium" for="bug-repo">目标仓库</label>
          <input id="bug-repo" v-model.trim="form.repoUrl" :class="inputClass" placeholder="默认使用项目仓库" />
        </div>
      </div>
    </section>

    <div class="sticky bottom-0 z-20 -mx-6 -mb-6 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/88 px-6 py-4 backdrop-blur">
      <p class="hidden text-sm text-slate-500 sm:block">
        提交后会进入待处理状态，可在详情页启动 Agent 自动修复。
      </p>
      <div class="flex justify-end gap-3">
      <BaseButton @click="emit('reset')">
        {{ resetLabel || '重置' }}
      </BaseButton>
      <BaseButton type="submit" variant="primary" :disabled="isSubmitting">
        <span aria-hidden="true">✨</span>
        {{ isSubmitting ? submittingLabel : submitLabel }}
      </BaseButton>
      </div>
    </div>
  </form>
</template>
