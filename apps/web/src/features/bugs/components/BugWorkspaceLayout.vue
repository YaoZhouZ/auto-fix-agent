<script setup lang="ts">
import { computed } from 'vue';
import { onMounted, onUnmounted, ref } from 'vue';
import UserAvatar from '../../../components/UserAvatar.vue';
import type { AuthUser, UserRole } from '../../../types/auth';

const props = defineProps<{
  currentView: 'dashboard' | 'list' | 'create' | 'detail' | 'edit' | 'projects' | 'users';
  currentUser: AuthUser | null;
}>();

const emit = defineEmits<{
  navigate: [hash: string];
  logout: [];
}>();

const isUserMenuOpen = ref(false);
const userMenuRef = ref<HTMLElement | null>(null);

const roleText: Record<UserRole, string> = {
  ADMIN: '管理员',
  TESTER: '测试人员',
  DEVELOPER: '研发人员',
};

const isDashboardActive = computed(() => props.currentView === 'dashboard');
const isProjectActive = computed(() => props.currentView === 'projects' || props.currentView === 'detail' || props.currentView === 'create' || props.currentView === 'edit');
const isUserActive = computed(() => props.currentView === 'users');

onMounted(() => {
  document.addEventListener('click', handleDocumentClick);
});

onUnmounted(() => {
  document.removeEventListener('click', handleDocumentClick);
});

function toggleUserMenu() {
  isUserMenuOpen.value = !isUserMenuOpen.value;
}

function closeUserMenu() {
  isUserMenuOpen.value = false;
}

function handleDocumentClick(event: MouseEvent) {
  if (!isUserMenuOpen.value) {
    return;
  }

  const target = event.target;
  if (target instanceof Node && userMenuRef.value?.contains(target)) {
    return;
  }

  closeUserMenu();
}

</script>

<template>
  <div class="h-screen overflow-hidden overscroll-none bg-slate-100 text-slate-900">
    <header class="h-12 shrink-0 border-b border-slate-200/80 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75">
      <div class="mx-auto flex h-12 max-w-7xl items-center gap-5 px-6">
        <div class="flex shrink-0 items-center gap-3">
          <div class="h-7 w-7 flex items-center justify-center rounded-md bg-slate-900 text-[11px] text-white font-semibold tracking-tight shadow-sm">
            AF
          </div>
          <p class="text-sm text-slate-950 font-bold tracking-tight">AutoFix Agent</p>
        </div>

        <div class="h-5 w-px bg-slate-200/90" aria-hidden="true" />

        <nav class="flex items-center gap-2">
          <button
            :class="[
              'relative flex items-center px-3 py-2 text-sm font-medium transition-colors',
              isDashboardActive ? 'text-slate-950' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50',
            ]"
            type="button"
            @click="emit('navigate', '/dashboard')"
          >
            工作台
            <span
              v-if="isDashboardActive"
              class="absolute inset-x-3 -bottom-[1px] h-0.5 rounded-full bg-slate-900"
            />
          </button>
          <button
            :class="[
              'relative flex items-center px-3 py-2 text-sm font-medium transition-colors',
              isProjectActive ? 'text-slate-950' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50',
            ]"
            type="button"
            @click="emit('navigate', '/projects')"
          >
            项目
            <span
              v-if="isProjectActive"
              class="absolute inset-x-3 -bottom-[1px] h-0.5 rounded-full bg-slate-900"
            />
          </button>
          <button
            v-if="currentUser?.role === 'ADMIN'"
            :class="[
              'relative flex items-center px-3 py-2 text-sm font-medium transition-colors',
              isUserActive ? 'text-slate-950' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50',
            ]"
            type="button"
            @click="emit('navigate', '/users')"
          >
            用户
            <span
              v-if="isUserActive"
              class="absolute inset-x-3 -bottom-[1px] h-0.5 rounded-full bg-slate-900"
            />
          </button>
        </nav>

        <div v-if="currentUser" ref="userMenuRef" class="relative ml-auto">
          <button
            class="flex items-center gap-2 rounded-full px-1.5 py-1 transition-colors hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-100/60"
            type="button"
            :aria-expanded="isUserMenuOpen"
            aria-haspopup="menu"
            @click.stop="toggleUserMenu"
          >
            <UserAvatar :user="currentUser" />
            <span class="hidden text-left md:block">
              <span class="block max-w-28 truncate text-sm text-slate-800 font-medium leading-4">{{ currentUser.displayName }}</span>
            </span>
            <svg :class="['h-3.5 w-3.5 text-slate-400 transition', isUserMenuOpen ? 'rotate-180' : '']" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clip-rule="evenodd" />
            </svg>
          </button>

          <div
            v-if="isUserMenuOpen"
            class="absolute right-0 top-full z-40 w-72 translate-y-2 rounded-2xl border border-slate-200/70 bg-white p-3 shadow-2xl shadow-slate-900/10 ring-1 ring-black/5"
            role="menu"
            @click.stop
          >
            <div class="flex items-center gap-3 px-2 py-2.5">
              <UserAvatar :user="currentUser" size="lg" />
              <div class="min-w-0 space-y-1">
                <p class="truncate text-sm text-slate-950 font-semibold">{{ currentUser.displayName }}</p>
                <p class="truncate text-xs text-slate-500">{{ currentUser.username }}</p>
                <p class="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 font-medium">
                  {{ roleText[currentUser.role] }}
                </p>
              </div>
            </div>

            <div class="my-2 h-px bg-slate-100" aria-hidden="true" />

            <div class="grid gap-1">
              <button
                class="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
                type="button"
                disabled
                title="个人中心将在后续用户体系阶段开放"
              >
                <svg class="h-4 w-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M20 21a8 8 0 1 0-16 0" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                个人中心
              </button>
              <button
                class="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-red-500 transition hover:bg-red-50/80"
                type="button"
                @click="closeUserMenu(); emit('logout')"
              >
                <svg class="h-4 w-4 shrink-0 text-red-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M10 17l5-5-5-5" />
                  <path d="M15 12H3" />
                  <path d="M21 5v14" />
                </svg>
                退出登录
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>

    <main id="app-content-scroll" class="h-[calc(100vh-3rem)] overflow-y-auto overscroll-contain">
      <div class="mx-auto max-w-7xl px-6 py-5">
        <slot />
      </div>
    </main>
  </div>
</template>
