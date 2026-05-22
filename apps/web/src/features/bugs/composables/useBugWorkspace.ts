import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import { createBug, getBug, listBugs, resolveBug } from '../../../api/bugs';
import type { Bug, CreateBugPayload } from '../../../types/bugs';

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

  async function loadBugDetail(id: string) {
    if (!id) {
      navigateTo('#/bugs');
      return;
    }

    isLoading.value = true;

    try {
      selectedBug.value = await getBug(id);
    } catch (error) {
      selectedBug.value = null;
      setError(error);
    } finally {
      isLoading.value = false;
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
    resetForm,
  };
}
