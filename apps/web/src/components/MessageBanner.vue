<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  message: string;
  tone: 'success' | 'error';
}>();

const toneConfig = computed(() => {
  if (props.tone === 'error') {
    return {
      border: 'border-red-100',
      iconWrap: 'bg-red-100 text-red-500',
      icon: 'error',
    };
  }

  return {
    border: 'border-emerald-100',
    iconWrap: 'bg-emerald-100 text-emerald-500',
    icon: 'success',
  };
});
</script>

<template>
  <div
    :class="[
      'flex min-h-13 items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm text-slate-700 shadow-lg shadow-slate-900/10 ring-1 ring-black/5 backdrop-blur-sm',
      toneConfig.border,
    ]"
    role="status"
  >
    <span
      :class="[
        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
        toneConfig.iconWrap,
      ]"
    >
      <svg v-if="toneConfig.icon === 'success'" class="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6 18 18 6M6 6l12 12" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </span>
    <span class="min-w-30 line-clamp-2 text-left font-medium leading-5">{{ message }}</span>
  </div>
</template>
