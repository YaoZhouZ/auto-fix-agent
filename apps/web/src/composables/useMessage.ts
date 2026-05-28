import { h, ref, render } from 'vue';
import MessageContainer from '../components/MessageContainer.vue';

export type MessageTone = 'success' | 'error';
export type MessageItem = { id: string; message: string; tone: MessageTone };

const messages = ref<MessageItem[]>([]);
const timers = new Map<string, number>();
let fallbackId = 0;
let mountElement: HTMLDivElement | null = null;
let unmountTimer: number | null = null;

export function useMessage() {
  function showMessage(message: string, tone: MessageTone = 'success') {
    if (!isBrowser()) {
      return;
    }

    cancelUnmount();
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
    renderMessages();

    timers.set(
      id,
      window.setTimeout(() => {
        messages.value = messages.value.filter((item) => item.id !== id);
        timers.delete(id);
        renderMessages();
      }, 2000),
    );
  }

  return {
    messages,
    showMessage,
  };
}

function renderMessages() {
  if (!isBrowser()) {
    return;
  }

  ensureMountElement();
  if (!mountElement) {
    return;
  }

  render(
    h(MessageContainer, {
      messages: messages.value,
    }),
    mountElement,
  );

  if (messages.value.length === 0) {
    scheduleUnmount();
  }
}

function ensureMountElement() {
  if (!isBrowser()) {
    return;
  }

  if (mountElement) {
    return;
  }

  mountElement = document.createElement('div');
  document.body.appendChild(mountElement);
}

function scheduleUnmount() {
  if (!mountElement || unmountTimer !== null) {
    return;
  }

  unmountTimer = window.setTimeout(() => {
    if (mountElement) {
      render(null, mountElement);
      mountElement.remove();
      mountElement = null;
    }
    unmountTimer = null;
  }, 260);
}

function cancelUnmount() {
  if (unmountTimer === null) {
    return;
  }

  window.clearTimeout(unmountTimer);
  unmountTimer = null;
}

function isBrowser() {
  return typeof window !== 'undefined' && typeof document !== 'undefined';
}

function createMessageId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  fallbackId += 1;
  return `message-${Date.now()}-${fallbackId}`;
}
