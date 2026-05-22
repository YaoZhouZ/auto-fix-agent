import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import { createBug, getBug, listBugs, resolveBug, startAgent } from '../../../api/bugs';
import type { Bug, CreateBugPayload, MockAgentResult } from '../../../types/bugs';

type BugWorkspaceView = 'list' | 'create' | 'detail';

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
  let pollingTimer: number | undefined;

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
    stopPolling();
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

  async function markResolved() {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      selectedBug.value = await resolveBug(selectedBug.value.id);
      successMessage.value = 'Bug 已标记为解决';
      stopPolling();
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function startMockAgent(mockResult: MockAgentResult) {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      await startAgent(selectedBug.value.id, { mockResult });
      successMessage.value = mockResult === 'SUCCESS' ? 'Mock Agent 已启动' : 'Mock Agent 失败场景已启动';
      await loadBugDetail(selectedBug.value.id, false);
      startPolling();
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
    stopPolling();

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
        startPolling();
      } else {
        stopPolling();
      }
    } catch (error) {
      selectedBug.value = null;
      setError(error);
      stopPolling();
    } finally {
      if (showLoading) {
        isLoading.value = false;
      }
    }
  }

  function startPolling() {
    if (pollingTimer || !selectedBug.value) {
      return;
    }

    pollingTimer = window.setInterval(() => {
      if (!selectedBug.value) {
        stopPolling();
        return;
      }

      void loadBugDetail(selectedBug.value.id, false);
    }, 1200);
  }

  function stopPolling() {
    if (!pollingTimer) {
      return;
    }

    window.clearInterval(pollingTimer);
    pollingTimer = undefined;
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
    startMockAgent,
    resetForm,
  };
}
