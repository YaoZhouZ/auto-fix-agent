<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import type { AuthUser, UserRole } from '../../../types/auth';
import type { Project } from '../../../types/projects';

const props = defineProps<{
  currentView: 'list' | 'create' | 'detail' | 'edit' | 'projects';
  currentUser: AuthUser | null;
  projects: Project[];
}>();

const emit = defineEmits<{
  navigate: [hash: string];
  logout: [];
}>();

const isUserMenuOpen = ref(false);
const userMenuRef = ref<HTMLElement | null>(null);

const avatarPalette = [
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#dc2626',
  '#ea580c',
  '#16a34a',
  '#0891b2',
  '#4f46e5',
];

const roleText: Record<UserRole, string> = {
  ADMIN: '管理员',
  TESTER: '测试人员',
  DEVELOPER: '研发人员',
};

const avatarText = computed(() => {
  const source = props.currentUser?.username || props.currentUser?.displayName || 'U';
  return Array.from(source.trim())[0]?.toUpperCase() || 'U';
});

const avatarColor = computed(() => {
  const username = props.currentUser?.username || 'guest';
  return getCachedAvatarColor(username);
});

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

function getCachedAvatarColor(username: string) {
  const cacheKey = `autofix.avatar.color.${username}`;
  const cachedColor = localStorage.getItem(cacheKey);
  if (cachedColor) {
    return cachedColor;
  }

  const color = avatarPalette[Math.floor(Math.random() * avatarPalette.length)];
  localStorage.setItem(cacheKey, color);
  return color;
}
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

        <div v-if="currentUser" ref="userMenuRef" class="relative ml-auto">
          <button
            class="flex items-center gap-3 rounded-full px-2 py-1.5 transition hover:bg-slate-100 focus:outline-none focus:ring-3 focus:ring-brand-100"
            type="button"
            :aria-expanded="isUserMenuOpen"
            aria-haspopup="menu"
            @click.stop="toggleUserMenu"
          >
            <span
              class="h-9 w-9 flex items-center justify-center rounded-full text-sm text-white font-semibold shadow-sm ring-2 ring-white"
              :style="{ backgroundColor: avatarColor }"
            >
              {{ avatarText }}
            </span>
            <span class="hidden text-left md:block">
              <span class="block text-sm text-slate-900 font-medium leading-5">{{ currentUser.displayName }}</span>
              <span class="block text-xs text-slate-500 leading-4">{{ roleText[currentUser.role] }}</span>
            </span>
            <svg :class="['h-4 w-4 text-slate-400 transition', isUserMenuOpen ? 'rotate-180' : '']" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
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
              <span
                class="h-11 w-11 flex shrink-0 items-center justify-center rounded-full text-base text-white font-semibold"
                :style="{ backgroundColor: avatarColor }"
              >
                {{ avatarText }}
              </span>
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

    <div class="mx-auto grid max-w-7xl grid-cols-[220px_minmax(0,1fr)] gap-6 px-6 py-6 max-lg:grid-cols-1">
      <aside class="h-fit rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <nav class="grid gap-1">
          <button
            :class="[
              'rounded-md px-3 py-2 text-left text-sm font-medium',
              currentView !== 'projects' ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50',
            ]"
            type="button"
            @click="emit('navigate', '/bugs')"
          >
            Bug 工作台
          </button>
          <button
            class="rounded-md px-3 py-2 text-left text-sm text-slate-600 font-medium hover:bg-slate-50"
            type="button"
            @click="emit('navigate', '/bugs?scope=PENDING_QA_ME')"
          >
            我的待验收
          </button>
          <button
            :class="[
              'rounded-md px-3 py-2 text-left text-sm font-medium',
              currentView === 'projects' ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50',
            ]"
            type="button"
            @click="emit('navigate', '/projects')"
          >
            项目管理
          </button>
          <div v-if="projects.length" class="mt-3 border-t border-slate-100 pt-3">
            <p class="px-3 pb-2 text-xs text-slate-400 font-semibold uppercase tracking-wide">项目看板</p>
            <button
              v-for="project in projects.slice(0, 8)"
              :key="project.projectKey"
              class="w-full truncate rounded-md px-3 py-2 text-left text-xs text-slate-600 font-medium hover:bg-slate-50 hover:text-brand-700"
              type="button"
              @click="emit('navigate', `/projects/${project.projectKey}`)"
            >
              {{ project.name }}
            </button>
          </div>
        </nav>
      </aside>

      <main class="min-w-0">
        <slot />
      </main>
    </div>
  </div>
</template>
