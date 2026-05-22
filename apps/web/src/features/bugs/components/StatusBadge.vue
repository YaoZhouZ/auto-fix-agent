<script setup lang="ts">
import { computed } from 'vue';
import { bugStatusClass, bugStatusText } from '../constants';
import type { BugStatus } from '../../../types/bugs';

const props = defineProps<{
  status: BugStatus;
}>();

const statusClass = computed(() => bugStatusClass[props.status]);
</script>

<template>
  <span :class="['inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset', statusClass]">
    {{ bugStatusText[status] }}
  </span>
</template>
