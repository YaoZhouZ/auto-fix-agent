<script setup lang="ts">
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
    <header class="h-12 shrink-0 border-b border-slate-200 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75">
      <div class="mx-auto flex h-12 max-w-7xl items-center gap-5 px-6">
        <div class="flex shrink-0 items-center gap-2.5">
          <div class="h-7 w-7 flex items-center justify-center rounded-md bg-slate-900 text-[11px] text-white font-semibold tracking-tight">
            AF
          </div>
          <p class="text-sm text-slate-900 font-semibold tracking-tight">AutoFix Agent</p>
        </div>

        <nav class="flex items-center gap-5">
          <button
            class="px-0.5 py-3 text-sm text-slate-500 font-medium transition-colors hover:text-slate-900"
            type="button"
            @click="emit('navigate', '/dashboard')"
          >
            工作台
          </button>
          <button
            class="px-0.5 py-3 text-sm text-slate-500 font-medium transition-colors hover:text-slate-900"
            type="button"
            @click="emit('navigate', '/projects')"
          >
            项目
          </button>
          <button
            v-if="currentUser?.role === 'ADMIN'"
            class="px-0.5 py-3 text-sm text-slate-500 font-medium transition-colors hover:text-slate-900"
            type="button"
            @click="emit('navigate', '/users')"
          >
            用户
          </button>
        </nav>

        <div v-if="currentUser" ref="userMenuRef" class="relative ml-auto">
          <button
            class="flex items-center gap-2 rounded-full px-1.5 py-1 transition hover:bg-slate-100 focus:outline-none focus:ring-3 focus:ring-brand-100"
            type="button"
            :aria-expanded="isUserMenuOpen"
            aria-haspopup="menu"
            @click.stop="toggleUserMenu"
          >
            <UserAvatar :user="currentUser" />
            <span class="hidden text-left md:block">
              <span class="block max-w-28 truncate text-xs text-slate-700 font-medium leading-4">{{ currentUser.displayName }}</span>
            </span>
            <svg :class="['h-3.5 w-3.5 text-slate-400 transition', isUserMenuOpen ? 'rotate-180' : '']" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fill-rule="evenodd" d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" clip-rule="evenodd" />
            </svg>
          </button>

          <div
            v-if="isUserMenuOpen"
            class="absolute right-0 top-full z-40 w-64 translate-y-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-200/80"
            role="menu"
            @click.stop
          >
            <div class="flex items-center gap-3 border-b border-slate-100 px-3 py-3">
              <UserAvatar :user="currentUser" size="lg" />
              <div class="min-w-0">
                <p class="truncate text-sm text-slate-900 font-semibold">{{ currentUser.displayName }}</p>
                <p class="truncate text-xs text-slate-500">{{ currentUser.username }}</p>
                <p class="mt-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 font-medium">
                  {{ roleText[currentUser.role] }}
                </p>
              </div>
            </div>

            <div class="grid gap-1 py-2">
              <button
                class="rounded-lg px-3 py-2 text-left text-sm text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
                type="button"
                disabled
                title="个人中心将在后续用户体系阶段开放"
              >
                个人中心
              </button>
              <button
                class="rounded-lg px-3 py-2 text-left text-sm text-red-600 transition hover:bg-red-50"
                type="button"
                @click="closeUserMenu(); emit('logout')"
              >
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
