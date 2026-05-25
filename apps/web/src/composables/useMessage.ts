import { ref } from 'vue';

export type MessageTone = 'success' | 'error';
export type MessageItem = { id: string; message: string; tone: MessageTone };

const messages = ref<MessageItem[]>([]);
const timers = new Map<string, number>();
let fallbackId = 0;

export function useMessage() {
  function showMessage(message: string, tone: MessageTone = 'success') {
    const id = createMessageId();
    const nextMessages = [...messages.value, { id, message, tone }].slice(-3);
    const activeIds = new Set(nextMessages.map((item) => item.id));

    timers.forEach((timer, messageId) => {
      if (!activeIds.has(messageId)) {
        window.clearTimeout(timer);
        timers.delete(messageId);
      }
    });

    messages.value = nextMessages;
    timers.set(
      id,
      window.setTimeout(() => {
        messages.value = messages.value.filter((item) => item.id !== id);
        timers.delete(id);
      }, 2000),
    );
  }

  return {
    messages,
    showMessage,
  };
}

function createMessageId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  fallbackId += 1;
  return `message-${Date.now()}-${fallbackId}`;
}
