<script setup lang="ts">
type SelectOption = {
  label: string;
  value: string;
  disabled?: boolean;
};

withDefaults(defineProps<{
  modelValue: string | null | undefined;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  align?: 'left' | 'right';
}>(), {
  placeholder: '',
  disabled: false,
  size: 'md',
  align: 'left',
});

const emit = defineEmits<{
  'update:modelValue': [value: string];
  change: [value: string];
}>();

function handleChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  emit('update:modelValue', value);
  emit('change', value);
}
</script>

<template>
  <span
    class="relative inline-flex max-w-full items-center rounded-md text-slate-700 transition-colors hover:bg-slate-100 focus-within:bg-slate-100 focus-within:ring-2 focus-within:ring-brand-100"
    :class="[
      disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
      size === 'sm' ? 'text-xs' : 'text-sm',
    ]"
  >
    <select
      class="w-full max-w-full appearance-none truncate bg-transparent outline-none disabled:cursor-not-allowed"
      :class="[
        size === 'sm' ? 'py-1 pl-2 pr-6' : 'py-1.5 pl-2.5 pr-7',
        align === 'right' ? 'text-right' : 'text-left',
      ]"
      :value="modelValue || ''"
      :disabled="disabled"
      @change="handleChange"
    >
      <option v-if="placeholder" value="">{{ placeholder }}</option>
      <option v-for="option in options" :key="option.value" :value="option.value" :disabled="option.disabled">
        {{ option.label }}
      </option>
    </select>
    <svg class="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M5.5 7.5 10 12l4.5-4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </span>
</template>
