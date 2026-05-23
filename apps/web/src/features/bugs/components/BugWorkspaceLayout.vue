<script setup lang="ts">
import type { AuthUser } from '../../../types/auth';

defineProps<{
  currentView: 'list' | 'create' | 'detail' | 'edit';
  currentUser: AuthUser | null;
}>();

const emit = defineEmits<{
  navigate: [hash: string];
  logout: [];
}>();
</script>

<template>
  <div class="min-h-screen bg-slate-100 text-slate-900">
    <header class="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div class="mx-auto flex max-w-7xl items-center px-6 py-4">
        <div class="flex items-center gap-3">
          <div class="h-9 w-9 flex items-center justify-center rounded-lg bg-brand-600 text-sm text-white font-semibold">
            AF
          </div>
          <div>
            <p class="text-base text-slate-900 font-semibold leading-5">AutoFix Agent</p>
            <p class="text-xs text-slate-500">自动化缺陷修复平台</p>
          </div>
        </div>
        <div class="ml-auto flex items-center gap-3">
          <div v-if="currentUser" class="text-right">
            <p class="text-sm text-slate-900 font-medium">{{ currentUser.displayName }}</p>
            <p class="text-xs text-slate-500">{{ currentUser.role }} · {{ currentUser.username }}</p>
          </div>
          <button
            class="rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-50"
            type="button"
            @click="emit('logout')"
          >
            退出登录
          </button>
        </div>
      </div>
    </header>

    <div class="mx-auto grid max-w-7xl grid-cols-[220px_minmax(0,1fr)] gap-6 px-6 py-6 max-lg:grid-cols-1">
      <aside class="h-fit rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <nav class="grid gap-1">
          <button
            :class="[
              'rounded-md px-3 py-2 text-left text-sm font-medium',
              currentView === 'list' ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50',
            ]"
            type="button"
            @click="emit('navigate', '#/bugs')"
          >
            Bug 列表
          </button>
        </nav>
      </aside>

      <main class="min-w-0">
        <slot />
      </main>
    </div>
  </div>
</template>
