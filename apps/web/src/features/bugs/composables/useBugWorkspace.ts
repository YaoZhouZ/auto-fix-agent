import { computed, onMounted, onUnmounted, reactive, ref, watch, type Ref } from 'vue';
import { acceptQa, cancelBug, createBug, createBugEventSource, deleteBug, getBug, listBugs, rejectQa, resolveBug, startAgent, updateBug, updatePreviewUrl } from '../../../api/bugs';
import type { AgentRunnerType, Bug, CreateBugPayload, MockAgentResult, UpdateBugPayload } from '../../../types/bugs';

type BugWorkspaceView = 'list' | 'create' | 'detail' | 'edit';
type ToastTone = 'success' | 'error';
type ToastMessage = { id: string; message: string; tone: ToastTone };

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

const enableMockAgent = import.meta.env.VITE_ENABLE_MOCK_AGENT === 'true';

export function useBugWorkspace(auth?: { isAuthenticated: Ref<boolean>; token: Ref<string> }) {
  const bugs = ref<Bug[]>([]);
  const selectedBug = ref<Bug | null>(null);
  const route = ref(window.location.hash || '#/bugs');
  const isLoading = ref(false);
  const isSubmitting = ref(false);
  const toastMessages = ref<ToastMessage[]>([]);
  const toastTimers = new Map<string, number>();
  const form = reactive<CreateBugPayload>({ ...defaultForm });
  let eventSource: EventSource | undefined;

  const currentView = computed<BugWorkspaceView>(() => {
    if (route.value === '#/bugs/new') {
      return 'create';
    }

    if (route.value.startsWith('#/bugs/') && route.value.endsWith('/edit')) {
      return 'edit';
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

    return route.value.replace('#/bugs/', '').replace('/edit', '');
  });

  onMounted(() => {
    window.addEventListener('hashchange', handleRouteChange);

    if (!window.location.hash) {
      navigateTo('#/bugs');
      return;
    }

    if (canLoadWorkspace()) {
      void loadCurrentView();
    }
  });


  watch(
    () => auth?.isAuthenticated.value,
    (isAuthenticated) => {
      if (isAuthenticated) {
        void loadCurrentView();
        return;
      }

      bugs.value = [];
      selectedBug.value = null;
      closeEventSource();
    },
  );

  onUnmounted(() => {
    window.removeEventListener('hashchange', handleRouteChange);
    closeEventSource();
    toastTimers.forEach((timer) => window.clearTimeout(timer));
    toastTimers.clear();
  });


  function canLoadWorkspace() {
    return auth ? auth.isAuthenticated.value : true;
  }

  function navigateTo(hash: string) {
    window.location.hash = hash;
  }

  async function submitBug() {
    clearMessages();
    isSubmitting.value = true;

    try {
      const bug = await createBug(buildFormPayload());
      resetForm();
      showToast('Bug 已创建', 'success');
      navigateTo(`#/bugs/${bug.id}`);
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function submitBugUpdate() {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      const bug = await updateBug(selectedBug.value.id, buildFormPayload());
      selectedBug.value = bug;
      showToast('Bug 已更新', 'success');
      navigateTo(`#/bugs/${bug.id}`);
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function cancelCurrentBug() {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      selectedBug.value = await cancelBug(selectedBug.value.id);
      showToast('Bug 已关闭', 'success');
      closeEventSource();
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function deleteCurrentBug(id = selectedBug.value?.id) {
    if (!id) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      await deleteBug(id);
      if (selectedBug.value?.id === id) {
        selectedBug.value = null;
        closeEventSource();
        navigateTo('#/bugs');
      } else {
        bugs.value = bugs.value.filter((bug) => bug.id !== id);
      }
      showToast('Bug 及相关本地工作区已删除', 'success');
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
      showToast('测试验收已通过，修复已合并到目标分支', 'success');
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
      showToast('测试验收反馈已保存，可再次触发 Agent 修复', 'success');
      closeEventSource();
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function savePreviewUrl(previewUrl: string) {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      selectedBug.value = await updatePreviewUrl(selectedBug.value.id, previewUrl);
      showToast('测试验收链接已更新', 'success');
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
      showToast('Bug 已标记为解决', 'success');
      closeEventSource();
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function startAgentRun(runner: AgentRunnerType = 'CODEX', mockResult: MockAgentResult = 'SUCCESS') {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      await startAgent(selectedBug.value.id, { runner, mockResult });
      showToast(runner === 'CODEX' ? '自动修复已启动' : mockResult === 'SUCCESS' ? 'Mock Agent 已启动' : 'Mock Agent 失败场景已启动', 'success');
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

  function resetEditForm() {
    if (selectedBug.value) {
      fillFormFromBug(selectedBug.value);
    }
  }

  function handleRouteChange() {
    route.value = window.location.hash || '#/bugs';
    void loadCurrentView();
  }

  async function loadCurrentView() {
    if (!canLoadWorkspace()) {
      return;
    }

    clearMessages();
    closeEventSource();

    if (currentView.value === 'detail' || currentView.value === 'edit') {
      await loadBugDetail(selectedBugId.value, true, currentView.value === 'edit');
      return;
    }

    selectedBug.value = null;

    if (currentView.value === 'create') {
      resetForm();
      return;
    }

    await loadBugs();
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

  async function loadBugDetail(id: string, showLoading = true, fillEditForm = false) {
    if (!id) {
      navigateTo('#/bugs');
      return;
    }

    if (showLoading) {
      isLoading.value = true;
    }

    try {
      selectedBug.value = await getBug(id);

      if (fillEditForm) {
        fillFormFromBug(selectedBug.value);
      }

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

    eventSource = createBugEventSource(id, auth?.token.value ?? '');

    eventSource.onmessage = (message) => {
      const event = parseAgentEvent(message.data);
      if (!event || event.bugId !== id) {
        return;
      }

      void loadBugDetail(id, false, currentView.value === 'edit');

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

  function fillFormFromBug(bug: Bug) {
    Object.assign(form, {
      title: bug.title,
      description: bug.description,
      reproduceSteps: bug.reproduceSteps,
      expectedResult: bug.expectedResult,
      actualResult: bug.actualResult,
      environment: bug.environment,
      projectKey: bug.projectKey,
      repoUrl: bug.repoUrl,
      targetBranch: bug.targetBranch,
      maxRetries: bug.maxRetries,
    });
  }

  function buildFormPayload(): UpdateBugPayload {
    return { ...form, maxRetries: Number(form.maxRetries) };
  }

  function clearMessages() {
    return;
  }

  function setError(error: unknown) {
    const message = error instanceof Error ? error.message : '请求失败，请稍后重试';
    showToast(message, 'error');
  }

  function showToast(message: string, tone: ToastTone) {
    const id = crypto.randomUUID();
    const nextMessages = [...toastMessages.value, { id, message, tone }].slice(-3);
    const activeIds = new Set(nextMessages.map((toast) => toast.id));

    toastTimers.forEach((timer, toastId) => {
      if (!activeIds.has(toastId)) {
        window.clearTimeout(timer);
        toastTimers.delete(toastId);
      }
    });

    toastMessages.value = nextMessages;
    toastTimers.set(
      id,
      window.setTimeout(() => {
        toastMessages.value = toastMessages.value.filter((toast) => toast.id !== id);
        toastTimers.delete(id);
      }, 2000),
    );
  }

  return {
    bugs,
    selectedBug,
    form,
    currentView,
    isLoading,
    isSubmitting,
    toastMessages,
    enableMockAgent,
    navigateTo,
    submitBug,
    submitBugUpdate,
    cancelCurrentBug,
    deleteCurrentBug,
    markResolved,
    acceptQaResult,
    rejectQaResult,
    savePreviewUrl,
    startAgentRun,
    resetForm,
    resetEditForm,
  };
}
