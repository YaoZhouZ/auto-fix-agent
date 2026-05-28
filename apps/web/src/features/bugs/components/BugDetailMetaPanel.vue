<script setup lang="ts">
import BaseSelect from '../../../components/BaseSelect.vue';
import UserAvatar from '../../../components/UserAvatar.vue';
import type { AuthUser } from '../../../types/auth';
import type { Bug } from '../../../types/bugs';
import { formatDateTime } from '../formatters';
import { personName, roleLabel } from '../bug-detail-utils';

defineProps<{
  bug: Bug;
  users: AuthUser[];
  currentUser: AuthUser | null;
  canManageAssignee: boolean;
  isSubmitting: boolean;
}>();

const emit = defineEmits<{
  assign: [assigneeId: string | null];
  assignToMe: [];
  copy: [text: string, label: string];
}>();

function assigneeLabel(user: AuthUser) {
  return `${user.displayName || user.username} · ${roleLabel(user.role)}`;
}
</script>

<template>
  <dl class="mt-5 grid grid-cols-3 gap-x-6 gap-y-5 rounded-xl bg-slate-50/80 p-5 ring-1 ring-black/5 max-lg:grid-cols-2 max-sm:grid-cols-1">
    <div>
      <dt class="text-xs text-slate-500 font-medium">报告人</dt>
      <dd class="mt-2 flex min-w-0 items-center gap-2" :title="personName(bug.reporter)">
        <UserAvatar :user="bug.reporter" size="sm" />
        <span class="truncate text-sm text-slate-900 font-semibold">{{ personName(bug.reporter) }}</span>
      </dd>
    </div>

    <div>
      <dt class="flex items-center justify-between gap-2 text-xs text-slate-500 font-medium">
        <span>经办人</span>
        <button
          v-if="currentUser && canManageAssignee"
          type="button"
          class="rounded-md px-2 py-0.5 text-xs text-brand-600 font-medium transition hover:bg-brand-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent"
          :disabled="isSubmitting || bug.assigneeId === currentUser.id"
          @click="emit('assignToMe')"
        >
          分配给我
        </button>
      </dt>
      <dd class="mt-2">
        <div v-if="canManageAssignee" class="flex min-w-0 items-center gap-2">
          <UserAvatar :user="bug.assignee" size="sm" />
          <BaseSelect
            class="min-w-34 flex-1 rounded-lg border border-slate-200 bg-white px-1 hover:border-slate-300 hover:bg-white focus-within:bg-white"
            size="sm"
            :model-value="bug.assigneeId || ''"
            :options="[
              { label: '未指派', value: '' },
              ...users.map((user) => ({ label: assigneeLabel(user), value: user.id })),
            ]"
            :disabled="isSubmitting"
            @change="emit('assign', $event || null)"
          />
        </div>
        <span v-else class="flex min-w-0 items-center gap-2" :title="personName(bug.assignee)">
          <UserAvatar :user="bug.assignee" size="sm" />
          <span class="truncate text-sm text-slate-900 font-semibold">{{ personName(bug.assignee) }}</span>
        </span>
      </dd>
    </div>

    <div>
      <dt class="text-xs text-slate-500 font-medium">项目</dt>
      <dd class="mt-1 truncate text-sm text-slate-900 font-semibold">{{ bug.projectVersion?.project?.name || bug.projectKey }}</dd>
    </div>

    <div>
      <dt class="text-xs text-slate-500 font-medium">项目版本</dt>
      <dd class="mt-1 truncate text-sm text-slate-900 font-semibold">{{ bug.projectVersion?.name || '未绑定版本' }}</dd>
    </div>

    <div>
      <dt class="text-xs text-slate-500 font-medium">目标分支</dt>
      <dd class="mt-1 truncate text-sm text-slate-900 font-semibold">{{ bug.targetBranch }}</dd>
    </div>

    <div>
      <dt class="text-xs text-slate-500 font-medium">重试次数</dt>
      <dd class="mt-1 text-sm text-slate-900 font-semibold">{{ bug.retryCount }} / {{ bug.maxRetries }}</dd>
    </div>

    <div>
      <dt class="text-xs text-slate-500 font-medium">创建时间</dt>
      <dd class="mt-1 whitespace-nowrap text-sm text-slate-900 font-semibold">{{ formatDateTime(bug.createdAt) }}</dd>
    </div>
  </dl>
</template>
