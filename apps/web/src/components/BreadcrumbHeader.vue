<script setup lang="ts">
import BaseSelect from './BaseSelect.vue';
type BreadcrumbItem = {
  label: string;
  to?: string;
};

type BreadcrumbSelectOption = {
  label: string;
  value: string;
};

defineProps<{
  items: BreadcrumbItem[];
  description?: string;
  selectOptions?: BreadcrumbSelectOption[];
  selectValue?: string;
  selectPlaceholder?: string;
}>();

const emit = defineEmits<{
  navigate: [path: string];
  selectChange: [value: string];
}>();

function navigate(item: BreadcrumbItem) {
  if (!item.to) {
    return;
  }

  emit('navigate', item.to);
}
</script>

<template>
  <div class="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 max-lg:flex-col">
    <div class="min-w-0">
      <nav class="flex min-w-0 flex-wrap items-center gap-1.5 text-sm" aria-label="面包屑">
        <template v-for="(item, index) in items" :key="`${item.label}-${index}`">
          <button
            v-if="item.to"
            class="min-w-0 rounded-md px-1.5 py-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-brand-700"
            type="button"
            @click="navigate(item)"
          >
            <span class="block max-w-56 truncate">{{ item.label }}</span>
          </button>
          <span v-else class="min-w-0 px-1.5 py-1 text-slate-900 font-semibold">
            <span class="block max-w-64 truncate">{{ item.label }}</span>
          </span>
          <span v-if="index < items.length - 1 || selectOptions?.length" class="text-slate-300">/</span>
        </template>

        <BaseSelect
          v-if="selectOptions?.length"
          :model-value="selectValue"
          :options="selectOptions"
          :placeholder="selectPlaceholder"
          @change="emit('selectChange', $event)"
        />
      </nav>
      <p v-if="description" class="mt-1 text-sm text-slate-500">{{ description }}</p>
    </div>

    <div v-if="$slots.actions" class="flex flex-wrap items-center justify-end gap-2 max-lg:justify-start">
      <slot name="actions" />
    </div>
  </div>
</template>
