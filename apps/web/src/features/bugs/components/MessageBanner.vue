<script setup lang="ts">
defineProps<{
  message: string;
  tone: 'success' | 'error';
}>();
</script>

<template>
  <div
    :class="[
      'rounded-md border px-4 py-3 text-sm font-medium',
      tone === 'success'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
        : 'border-red-200 bg-red-50 text-red-700',
    ]"
  >
    {{ message }}
  </div>
</template>
