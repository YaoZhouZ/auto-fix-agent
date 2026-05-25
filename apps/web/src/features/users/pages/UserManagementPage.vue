<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import BaseModal from '../../../components/BaseModal.vue';
import BaseSelect from '../../../components/BaseSelect.vue';
import BreadcrumbHeader from '../../../components/BreadcrumbHeader.vue';
import UserAvatar from '../../../components/UserAvatar.vue';
import { computed, onMounted, ref } from 'vue';
import { deleteUser, listUsers, resetUserPassword, updateUserEnabled } from '../../../api/users';
import { useMessage } from '../../../composables/useMessage';
import type { AuthUser, UserRole } from '../../../types/auth';

const props = defineProps<{
  currentUser: AuthUser | null;
}>();

const emit = defineEmits<{
  navigate: [path: string];
}>();

const users = ref<AuthUser[]>([]);
const isLoading = ref(false);
const operatingUserId = ref('');
const errorMessage = ref('');
const keyword = ref('');
const roleFilter = ref('ALL');
const statusFilter = ref('ALL');
const resetPasswordModalOpen = ref(false);
const resetTargetUser = ref<AuthUser | null>(null);
const resetPasswordValue = ref('');
const message = useMessage();

const roleOptions = [
  { label: '测试人员', value: 'TESTER' },
  { label: '研发人员', value: 'DEVELOPER' },
  { label: '系统管理员', value: 'ADMIN' },
];

const roleFilterOptions = [
  { label: '全部角色', value: 'ALL' },
  ...roleOptions,
];

const statusFilterOptions = [
  { label: '全部状态', value: 'ALL' },
  { label: '启用', value: 'ENABLED' },
  { label: '停用', value: 'DISABLED' },
];

const canAccess = computed(() => props.currentUser?.role === 'ADMIN');
const adminCount = computed(() => users.value.filter((user) => user.role === 'ADMIN').length);
const enabledCount = computed(() => users.value.filter((user) => user.enabled).length);
const filteredUsers = computed(() => {
  const normalizedKeyword = keyword.value.trim().toLowerCase();
  return users.value.filter((user) => {
    const matchKeyword = !normalizedKeyword
      || user.username.toLowerCase().includes(normalizedKeyword)
      || user.displayName.toLowerCase().includes(normalizedKeyword);
    const matchRole = roleFilter.value === 'ALL' || user.role === roleFilter.value;
    const matchStatus = statusFilter.value === 'ALL'
      || (statusFilter.value === 'ENABLED' && user.enabled)
      || (statusFilter.value === 'DISABLED' && !user.enabled);
    return matchKeyword && matchRole && matchStatus;
  });
});

onMounted(() => {
  if (canAccess.value) {
    void loadUsers();
  }
});

async function loadUsers() {
  isLoading.value = true;
  errorMessage.value = '';

  try {
    users.value = await listUsers();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '用户列表加载失败';
  } finally {
    isLoading.value = false;
  }
}

function canToggleUserEnabled(user: AuthUser) {
  return user.role !== 'ADMIN';
}

function canDeleteUser(user: AuthUser) {
  return user.role !== 'ADMIN';
}

async function toggleUserEnabled(user: AuthUser) {
  if (!canToggleUserEnabled(user)) {
    message.showMessage('系统管理员不允许停用', 'error');
    return;
  }

  const nextEnabled = !user.enabled;
  const confirmed = window.confirm(`确定${nextEnabled ? '启用' : '停用'}用户“${user.displayName}”吗？`);
  if (!confirmed) {
    return;
  }

  operatingUserId.value = user.id;
  errorMessage.value = '';

  try {
    await updateUserEnabled(user.id, { enabled: nextEnabled });
    message.showMessage(nextEnabled ? '用户已启用' : '用户已停用', 'success');
    await loadUsers();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '用户状态更新失败';
  } finally {
    operatingUserId.value = '';
  }
}

async function removeUser(user: AuthUser) {
  if (!canDeleteUser(user)) {
    message.showMessage('系统管理员不允许删除', 'error');
    return;
  }

  const confirmed = window.confirm(`确定删除用户“${user.displayName}”吗？删除后该用户将不能登录，也不会再出现在用户列表和经办人选择中。历史数据不会被删除。`);
  if (!confirmed) {
    return;
  }

  operatingUserId.value = user.id;
  errorMessage.value = '';

  try {
    await deleteUser(user.id);
    message.showMessage('用户已删除', 'success');
    await loadUsers();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '用户删除失败';
  } finally {
    operatingUserId.value = '';
  }
}

function openResetPasswordModal(user: AuthUser) {
  resetTargetUser.value = user;
  resetPasswordValue.value = '';
  resetPasswordModalOpen.value = true;
}

async function submitResetPassword() {
  if (!resetTargetUser.value) {
    return;
  }

  errorMessage.value = '';
  operatingUserId.value = resetTargetUser.value.id;

  try {
    await resetUserPassword(resetTargetUser.value.id, { password: resetPasswordValue.value });
    message.showMessage('密码已重置', 'success');
    resetPasswordModalOpen.value = false;
    resetTargetUser.value = null;
    resetPasswordValue.value = '';
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '密码重置失败';
  } finally {
    operatingUserId.value = '';
  }
}

function resetFilters() {
  keyword.value = '';
  roleFilter.value = 'ALL';
  statusFilter.value = 'ALL';
}

function roleText(role: UserRole) {
  if (role === 'ADMIN') {
    return '系统管理员';
  }
  if (role === 'DEVELOPER') {
    return '研发人员';
  }
  return '测试人员';
}

function roleClass(role: UserRole) {
  if (role === 'ADMIN') {
    return 'bg-slate-900 text-white';
  }
  if (role === 'DEVELOPER') {
    return 'bg-blue-50 text-blue-700 ring-1 ring-blue-100';
  }
  return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100';
}
</script>

<template>
  <section class="rounded-lg border border-slate-200 bg-white shadow-sm">
    <BreadcrumbHeader
      :items="[{ label: '用户管理' }]"
      description="管理系统登录账号、角色和启用状态。仅系统管理员可访问。"
      @navigate="emit('navigate', $event)"
    >
      <template #actions>
        <BaseButton variant="primary" @click="emit('navigate', '/users/new')">新增用户</BaseButton>
      </template>
    </BreadcrumbHeader>

    <div v-if="!canAccess" class="m-6 rounded-xl border border-amber-100 bg-amber-50 px-5 py-8 text-center">
      <p class="text-base text-amber-900 font-semibold">无权访问用户管理</p>
      <p class="mt-2 text-sm text-amber-700">该页面仅系统管理员账号可访问。</p>
      <BaseButton class="mt-5" @click="emit('navigate', '/dashboard')">返回工作台</BaseButton>
    </div>

    <div v-else class="grid gap-6 p-6">
      <div class="grid grid-cols-3 gap-4 max-md:grid-cols-1">
        <div class="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p class="text-xs text-slate-500 font-medium">用户总数</p>
          <p class="mt-2 text-2xl text-slate-900 font-semibold">{{ users.length }}</p>
        </div>
        <div class="rounded-xl border border-emerald-100 bg-emerald-50 p-4">
          <p class="text-xs text-emerald-700 font-medium">启用账号</p>
          <p class="mt-2 text-2xl text-emerald-900 font-semibold">{{ enabledCount }}</p>
        </div>
        <div class="rounded-xl border border-slate-200 bg-white p-4">
          <p class="text-xs text-slate-500 font-medium">管理员</p>
          <p class="mt-2 text-2xl text-slate-900 font-semibold">{{ adminCount }}</p>
        </div>
      </div>

      <div v-if="errorMessage" class="rounded-md border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{{ errorMessage }}</div>

      <section class="rounded-xl border border-slate-200 p-5">
        <div class="mb-4 flex items-start justify-between gap-3 max-lg:flex-col">
          <div>
            <h2 class="text-base text-slate-900 font-semibold">用户列表</h2>
            <p class="mt-1 text-sm text-slate-500">支持按用户名、显示名称、角色和状态筛选。</p>
          </div>
          <div class="flex flex-wrap items-center justify-end gap-2 max-lg:w-full max-lg:justify-start">
            <input v-model.trim="keyword" class="h-9 w-56 rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" placeholder="搜索用户名 / 显示名称" />
            <BaseSelect v-model="roleFilter" class="min-h-9" :options="roleFilterOptions" />
            <BaseSelect v-model="statusFilter" class="min-h-9" :options="statusFilterOptions" />
            <BaseButton size="sm" @click="resetFilters">重置筛选</BaseButton>
          </div>
        </div>

        <div v-if="isLoading" class="rounded-lg bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">正在加载用户...</div>
        <div v-else-if="filteredUsers.length === 0" class="rounded-lg bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">没有匹配的用户。</div>
        <div v-else class="overflow-hidden rounded-lg border border-slate-200">
          <table class="min-w-full divide-y divide-slate-200 text-sm">
            <thead class="bg-slate-50 text-xs text-slate-500 font-semibold uppercase tracking-wide">
              <tr>
                <th class="px-4 py-3 text-left">用户</th>
                <th class="px-4 py-3 text-left">角色</th>
                <th class="px-4 py-3 text-left">状态</th>
                <th class="px-4 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              <tr v-for="user in filteredUsers" :key="user.id" class="hover:bg-slate-50">
                <td class="px-4 py-3">
                  <div class="flex min-w-0 items-center gap-3">
                    <UserAvatar :user="user" />
                    <div class="min-w-0">
                      <p class="truncate text-slate-900 font-medium">{{ user.displayName }}</p>
                      <p class="truncate text-xs text-slate-500">{{ user.username }}</p>
                    </div>
                  </div>
                </td>
                <td class="px-4 py-3">
                  <span :class="['inline-flex rounded-full px-2.5 py-1 text-xs font-medium', roleClass(user.role)]">{{ roleText(user.role) }}</span>
                </td>
                <td class="px-4 py-3">
                  <span :class="['inline-flex rounded-full px-2.5 py-1 text-xs font-medium', user.enabled ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100' : 'bg-slate-100 text-slate-500']">
                    {{ user.enabled ? '启用' : '停用' }}
                  </span>
                </td>
                <td class="px-4 py-3 text-right">
                  <div class="inline-flex items-center justify-end gap-2">
                    <BaseButton size="sm" @click="emit('navigate', `/users/${user.id}/edit`)">编辑</BaseButton>
                    <BaseButton size="sm" :disabled="operatingUserId === user.id" @click="openResetPasswordModal(user)">重置密码</BaseButton>
                    <BaseButton size="sm" :variant="user.enabled ? 'warning' : 'success'" :disabled="operatingUserId === user.id || !canToggleUserEnabled(user)" :title="!canToggleUserEnabled(user) ? '系统管理员不允许停用' : ''" @click="toggleUserEnabled(user)">
                      {{ user.enabled ? '停用' : '启用' }}
                    </BaseButton>
                    <BaseButton size="sm" variant="danger" :disabled="operatingUserId === user.id || !canDeleteUser(user)" :title="!canDeleteUser(user) ? '系统管理员不允许删除' : ''" @click="removeUser(user)">删除</BaseButton>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </section>

  <BaseModal v-model="resetPasswordModalOpen" title="重置密码" width-class="max-w-md" @close="resetPasswordValue = ''">
    <form class="grid gap-4" @submit.prevent="submitResetPassword">
      <p class="text-sm text-slate-600">
        正在重置用户 <span class="text-slate-900 font-semibold">{{ resetTargetUser?.displayName }}</span> 的登录密码。
      </p>
      <input v-model="resetPasswordValue" class="rounded-md border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" required minlength="8" type="password" placeholder="新密码，不少于 8 位" />
      <div class="flex justify-end gap-3 border-t border-slate-100 pt-4">
        <BaseButton @click="resetPasswordModalOpen = false">取消</BaseButton>
        <BaseButton type="submit" variant="primary" :disabled="!resetPasswordValue || operatingUserId === resetTargetUser?.id">
          {{ operatingUserId === resetTargetUser?.id ? '重置中...' : '确认重置' }}
        </BaseButton>
      </div>
    </form>
  </BaseModal>
</template>
