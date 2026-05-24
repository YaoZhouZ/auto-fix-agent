<script setup lang="ts">
import { computed } from 'vue';
import type { AuthUser } from '../types/auth';

const props = withDefaults(defineProps<{
  user?: Pick<AuthUser, 'username' | 'displayName'> | null;
  size?: 'sm' | 'md' | 'lg';
}>(), {
  user: null,
  size: 'md',
});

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

const sizeClass = computed(() => {
  if (props.size === 'sm') {
    return 'h-6 w-6 text-[11px]';
  }
  if (props.size === 'lg') {
    return 'h-11 w-11 text-base';
  }
  return 'h-7 w-7 text-xs';
});

const avatarText = computed(() => {
  const source = props.user?.username || props.user?.displayName || '未';
  return Array.from(source.trim())[0]?.toUpperCase() || '未';
});

const avatarColor = computed(() => getCachedAvatarColor(props.user?.username || props.user?.displayName || 'unassigned'));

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
  <span
    class="inline-flex shrink-0 items-center justify-center rounded-full text-white font-semibold shadow-sm ring-2 ring-white"
    :class="sizeClass"
    :style="{ backgroundColor: avatarColor }"
  >
    {{ avatarText }}
  </span>
</template>
