<script setup lang="ts">
import { computed } from 'vue';
import { qaStatusClass, qaStatusText } from '../constants';
import type { QaStatus } from '../../../types/bugs';

const props = defineProps<{
  status: QaStatus;
}>();

const statusClass = computed(() => qaStatusClass[props.status]);
</script>

<template>
  <span :class="['inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset', statusClass]">
    {{ qaStatusText[status] }}
  </span>
</template>
