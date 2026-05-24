import { computed, onMounted, onUnmounted, reactive, ref, watch, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { acceptQa, assignBug, cancelBug, createBug, createBugEventSource, deleteBug, getBug, handoffBug, listBugs, rejectQa, resolveBug, startAgent, updateBug, updatePreviewUrl } from '../../../api/bugs';
import { listActiveProjectVersions, listEnabledProjects } from '../../../api/projects';
import { listUsers } from '../../../api/users';
import type { AuthUser } from '../../../types/auth';
import type { Project, ProjectVersion } from '../../../types/projects';
import type { AgentRunnerType, Bug, BugFailureReason, BugListScope, CreateBugPayload, MockAgentResult, UpdateBugPayload } from '../../../types/bugs';

type BugWorkspaceView = 'list' | 'create' | 'detail' | 'edit' | 'projects';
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
  projectVersionId: null,
  repoUrl: '',
  targetBranch: 'main',
  maxRetries: 3,
};

const enableMockAgent = import.meta.env.VITE_ENABLE_MOCK_AGENT === 'true';

export function useBugWorkspace(auth?: { isAuthenticated: Ref<boolean>; token: Ref<string> }) {
  const bugs = ref<Bug[]>([]);
  const selectedBug = ref<Bug | null>(null);
  const users = ref<AuthUser[]>([]);
  const projects = ref<Project[]>([]);
  const projectVersions = ref<ProjectVersion[]>([]);
  const bugListScope = ref<BugListScope>('ALL');
  const bugFailureReason = ref<BugFailureReason | 'ALL'>('ALL');
  const route = useRoute();
  const router = useRouter();
  const isLoading = ref(false);
  const isSubmitting = ref(false);
  const toastMessages = ref<ToastMessage[]>([]);
  const toastTimers = new Map<string, number>();
  const form = reactive<CreateBugPayload>({ ...defaultForm });
  let eventSource: EventSource | undefined;

  const currentView = computed<BugWorkspaceView>(() => {
    if (typeof route.name === 'string' && route.name.startsWith('project')) {
      return 'projects';
    }

    if (route.name === 'bug-create') {
      return 'create';
    }

    if (route.name === 'bug-edit') {
      return 'edit';
    }

    if (route.name === 'bug-detail') {
      return 'detail';
    }

    return 'list';
  });

  const selectedBugId = computed(() => {
    const id = route.params.id;
    return typeof id === 'string' ? id : '';
  });

  onMounted(() => {
    if (canLoadWorkspace()) {
      void loadCurrentView();
    }
  });

  watch(
    () => [auth?.isAuthenticated.value, route.fullPath],
    ([isAuthenticated]) => {
      if (auth && !isAuthenticated) {
        bugs.value = [];
        selectedBug.value = null;
        users.value = [];
        projects.value = [];
        projectVersions.value = [];
        bugListScope.value = 'ALL';
        bugFailureReason.value = 'ALL';
        closeEventSource();
        return;
      }

      if (canLoadWorkspace()) {
        void loadCurrentView();
      }
    },
  );

  onUnmounted(() => {
    closeEventSource();
    toastTimers.forEach((timer) => window.clearTimeout(timer));
    toastTimers.clear();
  });

  function syncBugListScopeFromRoute() {
    const scope = route.query.scope;
    if (typeof scope === 'string' && ['ALL', 'REPORTED_BY_ME', 'ASSIGNED_TO_ME', 'PENDING_QA_ME'].includes(scope)) {
      bugListScope.value = scope as BugListScope;
    }

    const failureReason = route.query.failureReason;
    if (typeof failureReason === 'string' && ['ALL', 'CODEX_TIMEOUT', 'MERGE_CONFLICT', 'BUILD_FAILED', 'PERMISSION_DENIED', 'PREVIEW_FAILED', 'QA_REJECTED', 'MANUAL_HANDOFF', 'UNKNOWN'].includes(failureReason)) {
      bugFailureReason.value = failureReason as BugFailureReason | 'ALL';
    }
  }

  function canLoadWorkspace() {
    return route.name !== 'login' && (auth ? auth.isAuthenticated.value : true);
  }

  function navigateTo(to: string) {
    const normalizedPath = to.startsWith('#') ? to.slice(1) : to;
    void router.push(normalizedPath || '/bugs');
  }

  async function submitBug() {
    clearMessages();
    isSubmitting.value = true;

    try {
      const bug = await createBug(buildFormPayload());
      resetForm();
      showToast('Bug 已创建', 'success');
      navigateTo(`/bugs/${bug.id}`);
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
      navigateTo(`/bugs/${bug.id}`);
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
        navigateTo('/bugs');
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

  async function assignCurrentBug(assigneeId: string | null) {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      selectedBug.value = await assignBug(selectedBug.value.id, assigneeId);
      showToast(assigneeId ? '经办人已更新' : '经办人已清空', 'success');
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }


  async function handoffCurrentBug(reason: BugFailureReason, detail?: string) {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      selectedBug.value = await handoffBug(selectedBug.value.id, reason, detail);
      showToast('已标记为转人工处理', 'success');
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
    projectVersions.value = [];
  }

  function resetEditForm() {
    if (selectedBug.value) {
      fillFormFromBug(selectedBug.value);
    }
  }

  async function loadCurrentView() {
    if (!canLoadWorkspace()) {
      return;
    }

    clearMessages();
    closeEventSource();
    syncBugListScopeFromRoute();

    if (currentView.value === 'projects') {
      selectedBug.value = null;
      await loadProjectOptions();
      return;
    }

    if (currentView.value === 'detail' || currentView.value === 'edit') {
      await Promise.all([
        loadBugDetail(selectedBugId.value, true, currentView.value === 'edit'),
        loadAssignableUsers(),
        loadProjectOptions(),
      ]);
      return;
    }

    selectedBug.value = null;

    if (currentView.value === 'create') {
      resetForm();
      await loadProjectOptions();
      return;
    }

    await loadBugs();
  }

  async function loadBugs() {
    isLoading.value = true;

    try {
      bugs.value = await listBugs(bugListScope.value, bugFailureReason.value);
    } catch (error) {
      setError(error);
    } finally {
      isLoading.value = false;
    }
  }


  async function setBugFailureReason(reason: BugFailureReason | 'ALL') {
    if (bugFailureReason.value === reason) {
      return;
    }

    bugFailureReason.value = reason;
    await loadBugs();
  }

  async function setBugListScope(scope: BugListScope) {
    if (bugListScope.value === scope) {
      return;
    }

    bugListScope.value = scope;
    await loadBugs();
  }

  async function loadAssignableUsers() {
    try {
      users.value = (await listUsers()).filter((user) => user.enabled);
    } catch {
      users.value = [];
    }
  }

  async function loadProjectOptions() {
    try {
      projects.value = await listEnabledProjects();
      const selectedProject = projects.value.find((project) => project.projectKey === form.projectKey);
      if (selectedProject) {
        applyProjectDefaults(selectedProject, false);
      }
      if (form.projectKey) {
        await loadProjectVersions(form.projectKey);
      }
    } catch {
      projects.value = [];
      projectVersions.value = [];
    }
  }

  async function loadProjectVersions(projectKey: string) {
    try {
      projectVersions.value = await listActiveProjectVersions(projectKey);
    } catch {
      projectVersions.value = [];
    }
  }


  function applyProjectDefaults(project: Project, overwriteEnvironment: boolean) {
    form.repoUrl = project.repoUrl;
    form.targetBranch = project.defaultBranch;

    if (project.defaultEnvironment && (overwriteEnvironment || !form.environment.trim())) {
      form.environment = project.defaultEnvironment;
    }
  }

  async function changeBugProject(projectKey: string) {
    const project = projects.value.find((item) => item.projectKey === projectKey);
    form.projectKey = projectKey;
    form.projectVersionId = null;

    if (project) {
      applyProjectDefaults(project, true);
    }

    await loadProjectVersions(projectKey);

    const firstVersion = projectVersions.value[0];
    if (firstVersion?.id) {
      changeBugVersion(firstVersion.id);
    } else if (firstVersion) {
      form.targetBranch = firstVersion.targetBranch;
    }
  }

  function changeBugVersion(versionId: string) {
    const version = projectVersions.value.find((item) => item.id === versionId);
    form.projectVersionId = version?.id || null;

    if (version) {
      form.targetBranch = version.targetBranch;
    }
  }

  async function loadBugDetail(id: string, showLoading = true, fillEditForm = false) {
    if (!id) {
      navigateTo('/bugs');
      return;
    }

    if (showLoading) {
      isLoading.value = true;
    }

    try {
      selectedBug.value = await getBug(id);

      if (!selectedBug.value) {
        return;
      }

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
      projectVersionId: bug.projectVersionId,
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
    users,
    projects,
    projectVersions,
    bugListScope,
    bugFailureReason,
    form,
    currentView,
    isLoading,
    isSubmitting,
    toastMessages,
    enableMockAgent,
    navigateTo,
    setBugListScope,
    setBugFailureReason,
    changeBugProject,
    changeBugVersion,
    submitBug,
    submitBugUpdate,
    cancelCurrentBug,
    deleteCurrentBug,
    markResolved,
    acceptQaResult,
    rejectQaResult,
    assignCurrentBug,
    handoffCurrentBug,
    savePreviewUrl,
    startAgentRun,
    resetForm,
    resetEditForm,
  };
}
