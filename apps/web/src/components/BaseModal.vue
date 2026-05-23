<script setup lang="ts">
import { onMounted, onUnmounted, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    title: string;
    widthClass?: string;
  }>(),
  {
    widthClass: 'max-w-4xl',
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  close: [];
}>();

function close() {
  emit('update:modelValue', false);
  emit('close');
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.modelValue) {
    close();
  }
}

watch(
  () => props.modelValue,
  (isOpen) => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
  },
);

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
  document.body.style.overflow = '';
});
</script>

<template>
  <Teleport to="body">
    <div v-if="modelValue" class="fixed inset-0 z-50 overflow-y-auto">
      <div class="fixed inset-0 bg-slate-950/45 backdrop-blur-sm" @click="close" />
      <div class="relative flex min-h-full items-center justify-center p-4">
        <section :class="['relative w-full rounded-xl border border-slate-200 bg-white shadow-2xl', widthClass]" role="dialog" aria-modal="true">
          <header class="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <h2 class="min-w-0 truncate text-base text-slate-900 font-semibold">{{ title }}</h2>
            <button
              class="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              type="button"
              aria-label="关闭弹窗"
              @click="close"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
              </svg>
            </button>
          </header>
          <div class="p-5">
            <slot />
          </div>
        </section>
      </div>
    </div>
  </Teleport>
</template>
