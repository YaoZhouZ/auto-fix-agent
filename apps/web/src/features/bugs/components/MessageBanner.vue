<script setup lang="ts">
defineProps<{
  message: string;
  tone: 'success' | 'error';
}>();
</script>

<template>
  <div
    :class="[
      'flex min-h-10 items-center gap-2 rounded-md border bg-white px-3.5 py-2 text-sm text-slate-800 shadow-lg ring-1 ring-black/5',
      tone === 'success' ? 'border-emerald-200' : 'border-red-200',
    ]"
    role="status"
  >
    <span
      :class="[
        'h-2 w-2 shrink-0 rounded-full',
        tone === 'success' ? 'bg-emerald-500' : 'bg-red-500',
      ]"
    />
    <span class="line-clamp-2 text-left leading-5">{{ message }}</span>
  </div>
</template>
