<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import BaseSelect from '../../../components/BaseSelect.vue';
import BreadcrumbHeader from '../../../components/BreadcrumbHeader.vue';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { createUser, getUser, updateUser } from '../../../api/users';
import { useMessage } from '../../../composables/useMessage';
import type { AuthUser, CreateUserPayload, UserRole } from '../../../types/auth';

const props = defineProps<{
  currentUser: AuthUser | null;
}>();

const route = useRoute();
const router = useRouter();
const message = useMessage();
const isLoading = ref(false);
const isSubmitting = ref(false);
const errorMessage = ref('');

const form = reactive<CreateUserPayload>({
  username: '',
  displayName: '',
  password: '',
  role: 'TESTER',
  enabled: true,
});

const roleOptions = [
  { label: '测试人员', value: 'TESTER' },
  { label: '研发人员', value: 'DEVELOPER' },
  { label: '系统管理员', value: 'ADMIN' },
];

const enabledOptions = [
  { label: '启用', value: 'true' },
  { label: '停用', value: 'false' },
];

const isEdit = computed(() => route.name === 'user-edit');
const userId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const canAccess = computed(() => props.currentUser?.role === 'ADMIN');
const isAdminSelected = computed(() => form.role === 'ADMIN');

watch(
  () => form.role,
  (role) => {
    if (role === 'ADMIN') {
      form.enabled = true;
    }
  },
);

onMounted(() => {
  if (!canAccess.value) {
    return;
  }

  if (isEdit.value) {
    void loadUser();
  }
});

async function loadUser() {
  if (!userId.value) {
    void router.push('/users');
    return;
  }

  isLoading.value = true;
  errorMessage.value = '';

  try {
    const user = await getUser(userId.value);
    form.username = user.username;
    form.displayName = user.displayName;
    form.password = '';
    form.role = user.role;
    form.enabled = user.enabled;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '用户加载失败';
  } finally {
    isLoading.value = false;
  }
}

async function submitUser() {
  errorMessage.value = '';
  isSubmitting.value = true;

  try {
    if (isEdit.value) {
      await updateUser(userId.value, {
        displayName: form.displayName.trim(),
        role: form.role,
        enabled: form.enabled,
      });
      message.showMessage('用户保存成功', 'success');
    } else {
      await createUser({
        username: form.username.trim(),
        displayName: form.displayName.trim(),
        password: form.password,
        role: form.role,
        enabled: form.enabled,
      });
      message.showMessage('用户创建成功', 'success');
    }

    void router.push('/users');
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '用户保存失败';
  } finally {
    isSubmitting.value = false;
  }
}

function cancel() {
  void router.push('/users');
}
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <BreadcrumbHeader
      :items="[{ label: '用户管理', to: '/users' }, { label: isEdit ? '编辑用户' : '新增用户' }]"
      description="统一维护系统登录账号、角色和账号状态。"
      @navigate="(path) => router.push(path)"
    >
      <template #actions>
        <BaseButton @click="cancel">返回</BaseButton>
      </template>
    </BreadcrumbHeader>

    <div v-if="!canAccess" class="m-6 rounded-xl border border-amber-100 bg-amber-50 px-5 py-8 text-center">
      <p class="text-base text-amber-900 font-semibold">无权访问用户管理</p>
      <p class="mt-2 text-sm text-amber-700">该页面仅系统管理员账号可访问。</p>
      <BaseButton class="mt-5" @click="router.push('/dashboard')">返回工作台</BaseButton>
    </div>

    <div v-else class="p-6">
      <div v-if="errorMessage" class="mb-4 rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ errorMessage }}</div>
      <div v-if="isLoading" class="rounded-lg bg-slate-50 px-4 py-12 text-center text-sm text-slate-500">正在加载用户...</div>

      <form v-else class="grid gap-6" @submit.prevent="submitUser">
        <div class="rounded-xl border border-slate-200 p-5">
          <h2 class="text-base text-slate-900 font-semibold">基础信息</h2>
          <div class="mt-5 grid grid-cols-2 gap-4 max-md:grid-cols-1">
            <label class="grid gap-2 text-sm text-slate-700">
              <span>用户名</span>
              <input v-model.trim="form.username" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-400" required minlength="2" :disabled="isEdit" placeholder="请输入登录用户名" />
            </label>
            <label class="grid gap-2 text-sm text-slate-700">
              <span>显示名称</span>
              <input v-model.trim="form.displayName" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" required placeholder="请输入用户显示名称" />
            </label>
            <label v-if="!isEdit" class="grid gap-2 text-sm text-slate-700">
              <span>初始密码</span>
              <input v-model="form.password" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" required minlength="8" type="password" placeholder="不少于 8 位" />
            </label>
            <label class="grid gap-2 text-sm text-slate-700">
              <span>角色</span>
              <BaseSelect v-model="form.role" class="min-h-9" :options="roleOptions" />
            </label>
            <label class="grid gap-2 text-sm text-slate-700">
              <span>账号状态</span>
              <BaseSelect :model-value="String(form.enabled)" class="min-h-9" :disabled="isAdminSelected" :options="enabledOptions" @change="form.enabled = $event === 'true'" />
              <span v-if="isAdminSelected" class="text-xs text-slate-400">系统管理员不允许停用。</span>
            </label>
          </div>
        </div>

        <div class="flex justify-end gap-3">
          <BaseButton @click="cancel">取消</BaseButton>
          <BaseButton type="submit" variant="primary" :disabled="isSubmitting">
            {{ isSubmitting ? '保存中...' : '保存用户' }}
          </BaseButton>
        </div>
      </form>
    </div>
  </section>
</template>
