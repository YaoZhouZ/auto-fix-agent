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
  'inline-flex items-center justify-center rounded-md font-medium transition-colors outline-none focus:ring-3 disabled:cursor-not-allowed disabled:opacity-60',
  props.block ? 'w-full' : '',
  props.size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2 text-sm',
  variantClass.value,
]);

const variantClass = computed(() => {
  if (props.variant === 'primary') {
    return 'bg-brand-600 text-white hover:bg-brand-700 focus:ring-brand-100';
  }
  if (props.variant === 'danger') {
    return 'border border-red-200 bg-white text-red-700 hover:bg-red-50 focus:ring-red-100';
  }
  if (props.variant === 'success') {
    return 'bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-100';
  }
  if (props.variant === 'warning') {
    return 'border border-amber-200 bg-white text-amber-700 hover:bg-amber-50 focus:ring-amber-100';
  }
  if (props.variant === 'ghost') {
    return 'text-slate-600 hover:bg-slate-50 focus:ring-slate-100';
  }
  if (props.variant === 'link') {
    return 'p-0 text-brand-600 hover:text-brand-700 focus:ring-brand-100';
  }

  return 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus:ring-slate-100';
});
</script>

<template>
  <button :class="buttonClass" :type="type" :disabled="disabled">
    <slot />
  </button>
</template>
