import { computed, onMounted, onUnmounted, reactive, ref, watch, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { acceptQa, assignBug, cancelBug, createBug, createBugEventSource, deleteBug, getBug, handoffBug, listBugs, manualHandoffBug, rejectQa, resolveBug, startAgent, updateBug, updateBugStatus } from '../../../api/bugs';
import { listActiveProjectVersions, listProjectVersions, listProjects } from '../../../api/projects';
import { listAssignableUsers } from '../../../api/users';
import { useMessage } from '../../../composables/useMessage';
import type { AuthUser } from '../../../types/auth';
import type { Project, ProjectVersion } from '../../../types/projects';
import type { Bug, BugFailureReason, BugListScope, BugStatus, CreateBugPayload, UpdateBugPayload } from '../../../types/bugs';

type BugWorkspaceView = 'dashboard' | 'list' | 'create' | 'detail' | 'edit' | 'projects' | 'users';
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
  projectKey: '',
  projectVersionId: '',
  repoUrl: '',
  targetBranch: '',
  assigneeId: '',
  maxRetries: 3,
  attachments: [],
};

const lastProjectVersionKeyPrefix = 'autofix:last-project-version:';

export function useBugWorkspace(auth?: { isAuthenticated: Ref<boolean>; token: Ref<string> }) {
  const bugs = ref<Bug[]>([]);
  const selectedBug = ref<Bug | null>(null);
  const users = ref<AuthUser[]>([]);
  const projects = ref<Project[]>([]);
  const projectVersions = ref<ProjectVersion[]>([]);
  const bugListProjectKey = ref('');
  const bugListVersionId = ref('');
  const bugListVersions = ref<ProjectVersion[]>([]);
  const bugListScope = ref<BugListScope>('ALL');
  const bugFailureReason = ref<BugFailureReason | 'ALL'>('ALL');
  const route = useRoute();
  const router = useRouter();
  const isLoading = ref(false);
  const isSubmitting = ref(false);
  const message = useMessage();
  const form = reactive<CreateBugPayload>({ ...defaultForm });
  let eventSource: EventSource | undefined;

  const currentView = computed<BugWorkspaceView>(() => {
    if (route.name === 'dashboard') {
      return 'dashboard';
    }

    if (typeof route.name === 'string' && route.name.startsWith('project')) {
      return 'projects';
    }

    if (route.name === 'users-management') {
      return 'users';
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
        bugListProjectKey.value = '';
        bugListVersionId.value = '';
        bugListVersions.value = [];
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

  });

  function syncBugListQueryFromRoute() {
    const scope = route.query.scope;
    bugListScope.value = typeof scope === 'string' && ['ALL', 'REPORTED_BY_ME', 'ASSIGNED_TO_ME', 'PENDING_QA_ME'].includes(scope)
      ? scope as BugListScope
      : 'ALL';

    const failureReason = route.query.failureReason;
    bugFailureReason.value = typeof failureReason === 'string' && ['ALL', 'CODEX_TIMEOUT', 'MERGE_CONFLICT', 'BUILD_FAILED', 'PERMISSION_DENIED', 'PREVIEW_FAILED', 'QA_REJECTED', 'MANUAL_HANDOFF', 'UNKNOWN'].includes(failureReason)
      ? failureReason as BugFailureReason | 'ALL'
      : 'ALL';

    bugListProjectKey.value = typeof route.query.projectKey === 'string' ? route.query.projectKey : '';
  }

  function canLoadWorkspace() {
    return route.name !== 'login' && (auth ? auth.isAuthenticated.value : true);
  }

  function navigateTo(to: string) {
    if (to === '__back__') {
      void router.push(buildBugListFallbackPath());
      return;
    }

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
      const payload = buildFormPayload();
      if (auth?.isAuthenticated.value && selectedBug.value.assigneeId === payload.assigneeId) {
        delete payload.assigneeId;
      }
      const bug = await updateBug(selectedBug.value.id, payload);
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
      const wasManualProcessing = selectedBug.value.manualProcessing;
      selectedBug.value = await acceptQa(selectedBug.value.id);
      showToast(wasManualProcessing ? '验收已通过，Bug 已关闭' : '已开始后台合并代码，请在日志中查看进度', 'success');
      if (selectedBug.value.status === 'PROCESSING' && !selectedBug.value.manualProcessing) {
        ensureEventSource(selectedBug.value.id);
      }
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


  async function markManualHandoff(detail?: string) {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      selectedBug.value = await manualHandoffBug(selectedBug.value.id, detail);
      showToast('已标记为人工处理', 'success');
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }


  async function handoffCurrentBug() {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      selectedBug.value = await handoffBug(selectedBug.value.id);
      showToast('修复分支已推送，已移交人工处理', 'success');
      await loadBugDetail(selectedBug.value.id, false);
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
      showToast('Bug 已标记为解决', 'success');
      closeEventSource();
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function startAgentRun() {
    if (!selectedBug.value) {
      return;
    }

    clearMessages();
    isSubmitting.value = true;

    try {
      await startAgent(selectedBug.value.id);
      showToast('自动修复已启动', 'success');
      await loadBugDetail(selectedBug.value.id, false);
    } catch (error) {
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  function resetForm() {
    Object.assign(form, { ...defaultForm, attachments: [], environment: getBrowserEnvironmentInfo() });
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
    syncBugListQueryFromRoute();

    if (currentView.value === 'dashboard') {
      selectedBug.value = null;
      return;
    }

    if (currentView.value === 'projects') {
      selectedBug.value = null;
      await loadProjectOptions();
      return;
    }

    if (currentView.value === 'users') {
      selectedBug.value = null;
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
      applyBugCreateContextFromRoute();
      await Promise.all([loadProjectOptions(), loadAssignableUsers()]);
      applyBugCreateVersionFromRoute();
      return;
    }

    await loadBugListContext();
    await loadBugs();
  }

  async function loadBugListContext() {
    if (!bugListProjectKey.value) {
      bugListVersionId.value = '';
      bugListVersions.value = [];
      return;
    }

    try {
      if (projects.value.length === 0) {
        projects.value = await listProjects();
      }
      bugListVersions.value = await listProjectVersions(bugListProjectKey.value);
    } catch (error) {
      bugListVersionId.value = '';
      bugListVersions.value = [];
      setError(error);
    }

    const routeVersionId = typeof route.query.versionId === 'string' ? route.query.versionId : '';
    const matchedRouteVersion = bugListVersions.value.find((version) => version.id === routeVersionId);
    const lastVersionId = getLastProjectVersionId(bugListProjectKey.value);
    const matchedLastVersion = bugListVersions.value.find((version) => version.id === lastVersionId);
    const fallbackVersion = bugListVersions.value[0];
    bugListVersionId.value = matchedRouteVersion?.id || matchedLastVersion?.id || fallbackVersion?.id || '';

    if (bugListProjectKey.value && bugListVersionId.value) {
      saveLastProjectVersionId(bugListProjectKey.value, bugListVersionId.value);
    }

    if (bugListVersionId.value && routeVersionId !== bugListVersionId.value) {
      void router.replace({
        path: '/bugs',
        query: {
          ...route.query,
          projectKey: bugListProjectKey.value,
          versionId: bugListVersionId.value,
        },
      });
    }
  }

  async function loadBugs() {
    isLoading.value = true;

    try {
      bugs.value = await listBugs(bugListScope.value, bugFailureReason.value, {
        projectKey: bugListProjectKey.value || undefined,
        versionId: bugListVersionId.value || undefined,
      });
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
    await updateBugListRoute();
  }

  async function changeBugStatus(id: string, status: BugStatus) {
    const currentBug = bugs.value.find((bug) => bug.id === id);
    if (!currentBug || currentBug.status === status) {
      return;
    }

    const previousBugs = [...bugs.value];
    bugs.value = bugs.value.map((bug) => bug.id === id ? { ...bug, status } : bug);
    isSubmitting.value = true;

    try {
      const updatedBug = await updateBugStatus(id, status);
      bugs.value = bugs.value.map((bug) => bug.id === id ? updatedBug : bug);
      showToast('Bug 状态已更新', 'success');
    } catch (error) {
      bugs.value = previousBugs;
      setError(error);
    } finally {
      isSubmitting.value = false;
    }
  }

  async function setBugListScope(scope: BugListScope) {
    if (bugListScope.value === scope) {
      return;
    }

    bugListScope.value = scope;
    await updateBugListRoute();
  }

  function setBugListVersion(versionId: string) {
    if (bugListVersionId.value === versionId) {
      return;
    }

    bugListVersionId.value = versionId;
    if (bugListProjectKey.value && versionId) {
      saveLastProjectVersionId(bugListProjectKey.value, versionId);
    }
    void updateBugListRoute();
  }

  function getLastProjectVersionId(projectKey: string) {
    return window.localStorage.getItem(`${lastProjectVersionKeyPrefix}${projectKey}`) || '';
  }

  function saveLastProjectVersionId(projectKey: string, versionId: string) {
    window.localStorage.setItem(`${lastProjectVersionKeyPrefix}${projectKey}`, versionId);
  }

  async function updateBugListRoute() {
    if (currentView.value !== 'list') {
      await loadBugs();
      return;
    }

    await router.push({
      path: '/bugs',
      query: buildBugListQuery(),
    });
  }

  function buildBugListQuery() {
    return {
      ...(bugListProjectKey.value ? { projectKey: bugListProjectKey.value } : {}),
      ...(bugListVersionId.value ? { versionId: bugListVersionId.value } : {}),
      ...(bugListScope.value !== 'ALL' ? { scope: bugListScope.value } : {}),
      ...(bugFailureReason.value !== 'ALL' ? { failureReason: bugFailureReason.value } : {}),
    };
  }

  async function loadAssignableUsers() {
    try {
      users.value = await listAssignableUsers();
    } catch {
      users.value = [];
    }
  }

  function buildBugListFallbackPath() {
    const projectKey = selectedBug.value?.projectKey || form.projectKey;
    const versionId = selectedBug.value?.projectVersionId || form.projectVersionId;
    const query = new URLSearchParams();
    if (projectKey) {
      query.set('projectKey', projectKey);
    }
    if (versionId) {
      query.set('versionId', versionId);
    }
    const queryString = query.toString();
    return `/bugs${queryString ? `?${queryString}` : ''}`;
  }

  function applyBugCreateContextFromRoute() {
    const projectKey = route.query.projectKey;
    const versionId = route.query.versionId;
    form.projectKey = typeof projectKey === 'string' ? projectKey : '';
    form.projectVersionId = typeof versionId === 'string' ? versionId : '';
  }

  function applyBugCreateVersionFromRoute() {
    if (!form.projectVersionId) {
      ensureSelectedProjectVersion();
      return;
    }

    const version = projectVersions.value.find((item) => item.id === form.projectVersionId);
    if (!version) {
      form.projectVersionId = '';
      form.targetBranch = '';
      ensureSelectedProjectVersion();
      return;
    }

    form.targetBranch = version.targetBranch;
  }

  function ensureSelectedProjectVersion() {
    if (form.projectVersionId) {
      const selectedVersion = projectVersions.value.find((item) => item.id === form.projectVersionId);
      if (selectedVersion) {
        form.targetBranch = selectedVersion.targetBranch;
        return;
      }
    }

    const firstVersion = projectVersions.value[0];
    if (firstVersion?.id) {
      changeBugVersion(firstVersion.id);
    }
  }

  async function loadProjectOptions() {
    try {
      projects.value = await listProjects();
      const selectedProject = projects.value.find((project) => project.projectKey === form.projectKey);
      if (selectedProject) {
        applyProjectDefaults(selectedProject, false);
      }
      if (form.projectKey) {
        await loadProjectVersions(form.projectKey);
        ensureSelectedProjectVersion();
      } else {
        projectVersions.value = [];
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
    const environmentInfo = mergeEnvironmentInfo(project.defaultEnvironment);
    if (overwriteEnvironment || !form.environment.trim() || form.environment === getBrowserEnvironmentInfo()) {
      form.environment = environmentInfo;
    }
  }

  async function changeBugProject(projectKey: string) {
    const project = projects.value.find((item) => item.projectKey === projectKey);
    form.projectKey = projectKey;
    form.projectVersionId = '';

    if (project) {
      applyProjectDefaults(project, true);
    }

    if (!projectKey) {
      projectVersions.value = [];
      form.targetBranch = '';
      return;
    }

    await loadProjectVersions(projectKey);

    const firstVersion = projectVersions.value[0];
    if (firstVersion?.id) {
      changeBugVersion(firstVersion.id);
    } else {
      form.targetBranch = '';
    }
  }

  function changeBugVersion(versionId: string) {
    const version = projectVersions.value.find((item) => item.id === versionId);
    form.projectVersionId = version?.id || '';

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

      if (selectedBug.value.status === 'PROCESSING' && !selectedBug.value.manualProcessing) {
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
      if (selectedBug.value?.status !== 'PROCESSING' || selectedBug.value.manualProcessing) {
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

  function mergeEnvironmentInfo(projectEnvironment?: string | null) {
    const browserEnvironment = getBrowserEnvironmentInfo();
    const normalizedProjectEnvironment = projectEnvironment?.trim();
    if (!normalizedProjectEnvironment) {
      return browserEnvironment;
    }

    return `${browserEnvironment}\n项目环境：${normalizedProjectEnvironment}`;
  }

  function getBrowserEnvironmentInfo() {
    if (typeof navigator === 'undefined') {
      return '';
    }

    return [
      `浏览器：${detectBrowser(navigator.userAgent)}`,
      `设备类型：${detectDeviceType()}`,
      `系统：${detectOperatingSystem(navigator.userAgent)}`,
      `屏幕：${typeof window === 'undefined' ? '未知' : `${window.screen.width}x${window.screen.height}`}`,
      `语言：${navigator.language || '未知'}`,
    ].join('\n');
  }

  function detectBrowser(userAgent: string) {
    if (/Edg\//.test(userAgent)) {
      return `Edge ${readVersion(userAgent, /Edg\/([\d.]+)/)}`;
    }
    if (/Chrome\//.test(userAgent) && !/Chromium\//.test(userAgent)) {
      return `Chrome ${readVersion(userAgent, /Chrome\/([\d.]+)/)}`;
    }
    if (/Firefox\//.test(userAgent)) {
      return `Firefox ${readVersion(userAgent, /Firefox\/([\d.]+)/)}`;
    }
    if (/Safari\//.test(userAgent) && /Version\//.test(userAgent)) {
      return `Safari ${readVersion(userAgent, /Version\/([\d.]+)/)}`;
    }

    return '未知';
  }

  function detectDeviceType() {
    if (typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      return '移动端';
    }

    return '桌面端';
  }

  function detectOperatingSystem(userAgent: string) {
    if (/Windows NT/.test(userAgent)) {
      return 'Windows';
    }
    if (/Mac OS X/.test(userAgent)) {
      return 'macOS';
    }
    if (/Android/.test(userAgent)) {
      return 'Android';
    }
    if (/iPhone|iPad|iPod/.test(userAgent)) {
      return 'iOS';
    }
    if (/Linux/.test(userAgent)) {
      return 'Linux';
    }

    return '未知';
  }

  function readVersion(userAgent: string, pattern: RegExp) {
    return pattern.exec(userAgent)?.[1] || '未知版本';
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
      projectVersionId: bug.projectVersionId || '',
      targetBranch: bug.targetBranch,
      assigneeId: bug.assigneeId || '',
      maxRetries: bug.maxRetries,
      attachments: [],
    });
  }

  function buildFormPayload(): UpdateBugPayload {
    return {
      ...form,
      assigneeId: form.assigneeId || null,
      maxRetries: Number(form.maxRetries),
    };
  }

  function clearMessages() {
    return;
  }

  function setError(error: unknown) {
    const errorText = error instanceof Error ? error.message : '请求失败，请稍后重试';
    message.showMessage(errorText, 'error');
  }

  function showToast(text: string, tone: 'success' | 'error') {
    message.showMessage(text, tone);
  }

  return {
    bugs,
    selectedBug,
    users,
    projects,
    projectVersions,
    bugListProjectKey,
    bugListVersionId,
    bugListVersions,
    bugListScope,
    bugFailureReason,
    form,
    currentView,
    isLoading,
    isSubmitting,
    navigateTo,
    setBugListScope,
    setBugFailureReason,
    setBugListVersion,
    changeBugStatus,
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
    markManualHandoff,
    startAgentRun,
    resetForm,
    resetEditForm,
  };
}
