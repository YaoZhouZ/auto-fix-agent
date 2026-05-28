<script setup lang="ts">
import MessageBanner from './MessageBanner.vue';
import type { MessageItem } from '../composables/useMessage';

defineProps<{
  messages: MessageItem[];
}>();
</script>

<template>
  <TransitionGroup
    name="message"
    tag="div"
    class="pointer-events-none fixed left-0 right-0 top-6 z-50 flex flex-col items-center gap-3"
  >
    <MessageBanner
      v-for="toast in messages"
      :key="toast.id"
      class="pointer-events-auto w-[min(92vw,420px)]"
      :message="toast.message"
      :tone="toast.tone"
    />
  </TransitionGroup>
</template>

<style scoped>
.message-enter-from,
.message-leave-to {
  opacity: 0;
  transform: translateY(-20px) scale(0.95);
}

.message-enter-active {
  transition: opacity 0.3s cubic-bezier(0.16, 1, 0.3, 1), transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.message-leave-active {
  position: absolute;
  transition: opacity 0.2s cubic-bezier(0.5, 0, 0, 1), transform 0.2s cubic-bezier(0.5, 0, 0, 1);
}

.message-move {
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}
</style>
