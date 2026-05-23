import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import { acceptQa, createBug, createBugEventSource, getBug, listBugs, rejectQa, resolveBug, startAgent } from '../../../api/bugs';
import type { AgentRunnerType, Bug, CreateBugPayload, MockAgentResult } from '../../../types/bugs';

type BugWorkspaceView = 'list' | 'create' | 'detail';

type AgentSseEvent = {
  type: 'snapshot' | 'run-created' | 'log' | 'status' | 'finished';
  bugId: string;
  runId?: string;
  message?: string;
  status?: string;
};

const defaultForm: CreateBugPayload = {
  title: '',
  description: '',
  reproduceSteps: '',
  expectedResult: '',
  actualResult: '',
  environment: '',
  projectKey: 'demo',
  repoUrl: '',
  targetBranch: 'main',
  maxRetries: 3,
};

export function useBugWorkspace() {
  const bugs = ref<Bug[]>([]);
  const selectedBug = ref<Bug | null>(null);
  const route = ref(window.location.hash || '#/bugs');
  const isLoading = ref(false);
  const isSubmitting = ref(false);
  const errorMessage = ref('');
  const successMessage = ref('');
  const form = reactive<CreateBugPayload>({ ...defaultForm });
  let eventSource: EventSource | undefined;

  const currentView = computed<BugWorkspaceView>(() => {
    if (route.value === '#/bugs/new') {
      return 'create';
    }

    if (route.value.startsWith('#/bugs/')) {
      return 'detail';
    }

    return 'list';
  });

  const selectedBugId = computed(() => {
    if (!route.value.startsWith('#/bugs/') || route.value === '#/bugs/new') {
      return '';
    }

    return route.value.replace('#/bugs/', '');
  });

  onMounted(() => {
    window.addEventListener('hashchange', handleRouteChange);

    if (!window.location.hash) {
      navigateTo('#/bugs');
      return;
    }

    void loadCurrentView();
  });

  onUnmounted(() => {
    window.removeEventListener('hashchange', handleRouteChange);
    closeEventSource();
  });

  function navigateTo(hash: string) {
    window.location.hash = hash;
  }

  async function submitBug() {
    clearMessages();
    isSubmitting.value = true;

    try {
      const bug = await createBug({ ...form, maxRetries: Number(form.maxRetries) });
      resetForm();
      successMessage.value = 'Bug 已创建';
      navigateTo(`#/bugs/${bug.id}`);
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function acceptQaResult() {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      selectedBug.value = await acceptQa(selectedBug.value.id);
      successMessage.value = '测试验收已通过';
      closeEventSource();
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function rejectQaResult(feedback: string) {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      selectedBug.value = await rejectQa(selectedBug.value.id, feedback);
      successMessage.value = '测试验收反馈已保存，可再次触发 Agent 修复';
      closeEventSource();
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function markResolved() {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      selectedBug.value = await resolveBug(selectedBug.value.id);
      successMessage.value = 'Bug 已标记为解决';
      closeEventSource();
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function startAgentRun(runner: AgentRunnerType, mockResult: MockAgentResult = 'SUCCESS') {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      await startAgent(selectedBug.value.id, { runner, mockResult });
      successMessage.value = runner === 'CODEX' ? 'Codex Exec Runner 已启动' : mockResult === 'SUCCESS' ? 'Mock Agent 已启动' : 'Mock Agent 失败场景已启动';
      await loadBugDetail(selectedBug.value.id, false);
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  function resetForm() {
    Object.assign(form, defaultForm);
  }

  function handleRouteChange() {
    route.value = window.location.hash || '#/bugs';
    void loadCurrentView();
  }

  async function loadCurrentView() {
    clearMessages();
    closeEventSource();

    if (currentView.value === 'detail') {
      await loadBugDetail(selectedBugId.value);
      return;
    }

    selectedBug.value = null;

    if (currentView.value === 'list') {
      await loadBugs();
    }
  }

  async function loadBugs() {
    isLoading.value = true;

    try {
      bugs.value = await listBugs();
    } catch (error) {
      setError(error);
    } finally {
      isLoading.value = false;
    }
  }

  async function loadBugDetail(id: string, showLoading = true) {
    if (!id) {
      navigateTo('#/bugs');
      return;
    }

    if (showLoading) {
      isLoading.value = true;
    }

    try {
      selectedBug.value = await getBug(id);

      if (selectedBug.value.status === 'PROCESSING') {
        ensureEventSource(id);
      } else {
        closeEventSource();
      }
    } catch (error) {
      selectedBug.value = null;
      setError(error);
      closeEventSource();
    } finally {
      if (showLoading) {
        isLoading.value = false;
      }
    }
  }

  function ensureEventSource(id: string) {
    if (eventSource) {
      return;
    }

    eventSource = createBugEventSource(id);

    eventSource.onmessage = (message) => {
      const event = parseAgentEvent(message.data);
      if (!event || event.bugId !== id) {
        return;
      }

      void loadBugDetail(id, false);

      if (event.type === 'finished') {
        closeEventSource();
      }
    };

    eventSource.onerror = () => {
      if (selectedBug.value?.status !== 'PROCESSING') {
        closeEventSource();
      }
    };
  }

  function closeEventSource() {
    if (!eventSource) {
      return;
    }

    eventSource.close();
    eventSource = undefined;
  }

  function parseAgentEvent(data: string) {
    try {
      return JSON.parse(data) as AgentSseEvent;
    } catch {
      return null;
    }
  }

  function clearMessages() {
    errorMessage.value = '';
    successMessage.value = '';
  }

  function setError(error: unknown) {
    errorMessage.value = error instanceof Error ? error.message : '请求失败，请稍后重试';
  }

  return {
    bugs,
    selectedBug,
    form,
    currentView,
    isLoading,
    isSubmitting,
    errorMessage,
    successMessage,
    navigateTo,
    submitBug,
    markResolved,
    acceptQaResult,
    rejectQaResult,
    startAgentRun,
    resetForm,
  };
}
