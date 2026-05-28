<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import BaseButton from '../../../components/BaseButton.vue';
import StatusBadge from './StatusBadge.vue';
import type { Bug } from '../../../types/bugs';

defineProps<{
  bug: Bug;
  bugIdShort: string;
  isManualIntervention: boolean;
  canStartAgent: boolean;
  canEditBug: boolean;
  canCancelBug: boolean;
  canResolveManually: boolean;
  canDeleteBug: boolean;
  isSubmitting: boolean;
}>();

const emit = defineEmits<{
  startAgent: [];
  resolve: [];
  edit: [];
  cancel: [];
  delete: [];
  copy: [text: string, label: string];
}>();

const isActionMenuOpen = ref(false);
const actionMenuRef = ref<HTMLElement | null>(null);

onMounted(() => {
  document.addEventListener('click', handleDocumentClick);
});

onUnmounted(() => {
  document.removeEventListener('click', handleDocumentClick);
});

function toggleActionMenu() {
  isActionMenuOpen.value = !isActionMenuOpen.value;
}

function closeActionMenu() {
  isActionMenuOpen.value = false;
}

function confirmDelete(bug: Bug) {
  closeActionMenu();
  if (!window.confirm(`确认删除「${bug.title}」？相关 Agent 工作区也会一并清理。`)) {
    return;
  }

  emit('delete');
}

function handleDocumentClick(event: MouseEvent) {
  if (!isActionMenuOpen.value) {
    return;
  }

  const target = event.target;
  if (target instanceof Node && actionMenuRef.value?.contains(target)) {
    return;
  }

  closeActionMenu();
}
</script>

<template>
  <div class="min-w-0 rounded-lg border border-slate-200 bg-white p-5">
    <div class="flex min-w-0 flex-wrap items-center gap-3">
      <StatusBadge :status="bug.status" />
      <span v-if="isManualIntervention" class="rounded-full bg-amber-50 px-2.5 py-1 text-xs text-amber-700 font-medium ring-1 ring-amber-200">人工处理</span>
      <span class="group inline-flex min-w-0 items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-mono text-xs text-slate-500" :title="bug.id">
        #{{ bugIdShort }}
        <button
          class="inline-flex h-4 w-4 items-center justify-center text-slate-400 opacity-0 transition group-hover:opacity-100 hover:text-slate-700"
          type="button"
          title="复制 Bug ID"
          aria-label="复制 Bug ID"
          @click.stop="emit('copy', bug.id, 'Bug ID')"
        >
          <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2" stroke="currentColor" stroke-width="2" />
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </button>
      </span>
    </div>

    <h2 class="mt-3 break-words text-2xl text-slate-900 font-semibold leading-9">{{ bug.title }}</h2>

    <div class="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
      <BaseButton v-if="canStartAgent" variant="primary" :disabled="isSubmitting" @click="emit('startAgent')">
        开始自动修复
      </BaseButton>
      <BaseButton v-if="!canStartAgent && canResolveManually" variant="primary" :disabled="isSubmitting" @click="emit('resolve')">
        标记解决
      </BaseButton>
      <BaseButton v-if="canEditBug" :disabled="isSubmitting" @click="emit('edit')">
        编辑
      </BaseButton>
      <BaseButton v-if="canCancelBug" variant="ghost" :disabled="isSubmitting" @click="emit('cancel')">
        关闭 Bug
      </BaseButton>
      <div v-if="canDeleteBug" ref="actionMenuRef" class="relative">
        <button
          class="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-300"
          type="button"
          :aria-expanded="isActionMenuOpen"
          aria-haspopup="menu"
          title="更多操作"
          @click.stop="toggleActionMenu"
        >
          <svg class="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="19" cy="12" r="1.8" />
          </svg>
        </button>
        <div
          v-if="isActionMenuOpen"
          class="absolute right-0 top-full z-30 mt-2 w-40 rounded-xl border border-slate-200/70 bg-white p-1.5 shadow-xl shadow-slate-900/10 ring-1 ring-black/5"
          role="menu"
          @click.stop
        >
          <button
            class="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-500 transition hover:bg-red-50/80 disabled:cursor-not-allowed disabled:opacity-50"
            type="button"
            :disabled="isSubmitting"
            @click="confirmDelete(bug)"
          >
            <svg class="h-4 w-4 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 7h16" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
              <path d="M6 7l1 13h10l1-13" />
              <path d="M9 7V4h6v3" />
            </svg>
            删除 Bug
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
