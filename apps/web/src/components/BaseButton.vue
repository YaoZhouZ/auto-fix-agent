<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{
  type?: 'button' | 'submit' | 'reset';
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'warning' | 'ghost' | 'link';
  size?: 'sm' | 'md';
  block?: boolean;
  disabled?: boolean;
}>(), {
  type: 'button',
  variant: 'secondary',
  size: 'md',
  block: false,
  disabled: false,
});

const buttonClass = computed(() => [
  'inline-flex items-center justify-center gap-2 font-medium transition-colors outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
  props.block ? 'w-full' : '',
  sizeClass.value,
  variantClass.value,
]);

const sizeClass = computed(() => {
  if (props.variant === 'link') {
    return 'h-auto p-0 text-sm';
  }

  if (props.size === 'sm') {
    return 'h-8 rounded-md px-3 text-xs';
  }

  return 'h-10 rounded-lg px-4 py-2 text-sm';
});

const variantClass = computed(() => {
  if (props.variant === 'primary') {
    return 'bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-600';
  }
  if (props.variant === 'danger') {
    return 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-600';
  }
  if (props.variant === 'success') {
    return 'bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-600';
  }
  if (props.variant === 'warning') {
    return 'bg-amber-500 text-white hover:bg-amber-600 focus:ring-amber-500';
  }
  if (props.variant === 'ghost') {
    return 'bg-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900 focus:ring-slate-500';
  }
  if (props.variant === 'link') {
    return 'text-blue-600 hover:text-blue-700 focus:ring-blue-600';
  }

  return 'bg-slate-100 text-slate-900 hover:bg-slate-200 focus:ring-slate-500';
});
</script>

<template>
  <button :class="buttonClass" :type="type" :disabled="disabled">
    <slot />
  </button>
</template>
