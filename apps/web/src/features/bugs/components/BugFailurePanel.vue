<script setup lang="ts">
import BaseButton from '../../../components/BaseButton.vue';
import type { Bug } from '../../../types/bugs';
import { getFailureReasonHint, getFailureReasonLabel } from '../failure';

defineProps<{
  bug: Bug;
  modelValue: string;
  isSubmitting: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
  handoff: [];
}>();

function updateValue(event: Event) {
  emit('update:modelValue', (event.target as HTMLTextAreaElement).value);
}
</script>

<template>
  <section class="min-w-0 rounded-lg border border-red-100 bg-red-50/40 p-5">
    <div class="flex items-center justify-between gap-3">
      <h3 class="text-base text-red-900 font-semibold">失败诊断</h3>
      <span class="rounded-full bg-white px-2.5 py-1 text-xs text-red-700 font-medium">{{ getFailureReasonLabel(bug.failureReason) }}</span>
    </div>
    <p class="mt-3 text-sm text-red-700 leading-6">{{ getFailureReasonHint(bug.failureReason) }}</p>
    <p v-if="bug.failureDetail" class="mt-3 whitespace-pre-wrap break-words rounded-md bg-white px-3 py-2 text-sm text-red-700 leading-6">{{ bug.failureDetail }}</p>
    <div class="mt-4 grid gap-3 border-t border-red-100 pt-4">
      <p class="text-xs text-red-700 font-medium">人工处理</p>
      <textarea
        :value="modelValue"
        class="min-h-20 rounded-md border border-red-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100"
        placeholder="补充处理说明，例如权限缺失、冲突文件、构建失败命令等。"
        @input="updateValue"
      />
      <BaseButton variant="danger" :disabled="isSubmitting" @click="emit('handoff')">
        标记为人工处理
      </BaseButton>
    </div>
  </section>
</template>
