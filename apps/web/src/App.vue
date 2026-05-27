<script setup lang="ts">
import { computed } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import MessageBanner from './features/bugs/components/MessageBanner.vue';
import BugWorkspaceLayout from './features/bugs/components/BugWorkspaceLayout.vue';
import { useAuth } from './features/auth/composables/useAuth';
import { useBugWorkspace } from './features/bugs/composables/useBugWorkspace';
import { useMessage } from './composables/useMessage';

const route = useRoute();
const auth = useAuth();
const bugWorkspace = useBugWorkspace({ isAuthenticated: auth.isAuthenticated, token: auth.token });
const message = useMessage();
const isLoginRoute = computed(() => route.name === 'login');
const isProjectRoute = computed(() => typeof route.name === 'string' && route.name.startsWith('project'));
const isDashboardRoute = computed(() => route.name === 'dashboard');
const isUsersRoute = computed(() => typeof route.name === 'string' && route.name.startsWith('user'));

function assignBugToCurrentUser() {
  const user = auth.currentUser.value;
  if (!user) {
    return;
  }

  void bugWorkspace.assignCurrentBug(user.id);
}
</script>

<template>
  <div class="pointer-events-none fixed left-1/2 top-4 z-50 grid w-[min(92vw,420px)] -translate-x-1/2 gap-2">
    <MessageBanner
      v-for="toast in message.messages.value"
      :key="toast.id"
      class="pointer-events-auto"
      :message="toast.message"
      :tone="toast.tone"
    />
  </div>

  <div v-if="auth.isInitializing.value" class="min-h-screen flex items-center justify-center bg-slate-100 text-sm text-slate-500">
    正在检查登录状态...
  </div>

  <RouterView v-else v-slot="{ Component }">
    <component
      :is="Component"
      v-if="isLoginRoute"
      :form="auth.form"
      :is-submitting="auth.isSubmitting.value"
      :error-message="auth.errorMessage.value"
      @submit="auth.submitLogin"
    />

    <BugWorkspaceLayout
      v-else
      :current-view="bugWorkspace.currentView.value"
      :current-user="auth.currentUser.value"
      @logout="auth.submitLogout"
      @navigate="bugWorkspace.navigateTo"
    >
      <div class="grid gap-4">
        <component
          :is="Component"
          v-if="isDashboardRoute || isProjectRoute"
        />

        <component
          :is="Component"
          v-else-if="isUsersRoute"
          :current-user="auth.currentUser.value"
          @navigate="bugWorkspace.navigateTo"
        />

        <component
          :is="Component"
          v-else-if="bugWorkspace.currentView.value === 'list'"
          :bugs="bugWorkspace.bugs.value"
          :is-loading="bugWorkspace.isLoading.value"
          :is-submitting="bugWorkspace.isSubmitting.value"
          :scope="bugWorkspace.bugListScope.value"
          :failure-reason="bugWorkspace.bugFailureReason.value"
          :projects="bugWorkspace.projects.value"
          :project-key="bugWorkspace.bugListProjectKey.value"
          :project-versions="bugWorkspace.bugListVersions.value"
          :version-id="bugWorkspace.bugListVersionId.value"
          @delete="bugWorkspace.deleteCurrentBug"
          @failure-reason-change="bugWorkspace.setBugFailureReason"
          @navigate="bugWorkspace.navigateTo"
          @scope-change="bugWorkspace.setBugListScope"
          @status-change="bugWorkspace.changeBugStatus"
          @version-change="bugWorkspace.setBugListVersion"
        />

        <component
          :is="Component"
          v-else-if="bugWorkspace.currentView.value === 'create'"
          :form="bugWorkspace.form"
          :current-user="auth.currentUser.value"
          :is-submitting="bugWorkspace.isSubmitting.value"
          :projects="bugWorkspace.projects.value"
          :project-versions="bugWorkspace.projectVersions.value"
          :users="bugWorkspace.users.value"
          @navigate="bugWorkspace.navigateTo"
          @project-change="bugWorkspace.changeBugProject"
          @reset="bugWorkspace.resetForm"
          @submit="bugWorkspace.submitBug"
          @version-change="bugWorkspace.changeBugVersion"
        />

        <component
          :is="Component"
          v-else-if="bugWorkspace.currentView.value === 'edit'"
          :form="bugWorkspace.form"
          :current-user="auth.currentUser.value"
          :is-loading="bugWorkspace.isLoading.value"
          :is-submitting="bugWorkspace.isSubmitting.value"
          :projects="bugWorkspace.projects.value"
          :project-versions="bugWorkspace.projectVersions.value"
          :users="bugWorkspace.users.value"
          @navigate="bugWorkspace.navigateTo"
          @project-change="bugWorkspace.changeBugProject"
          @reset="bugWorkspace.resetEditForm"
          @submit="bugWorkspace.submitBugUpdate"
          @version-change="bugWorkspace.changeBugVersion"
        />

        <component
          :is="Component"
          v-else
          :bug="bugWorkspace.selectedBug.value"
          :is-loading="bugWorkspace.isLoading.value"
          :is-submitting="bugWorkspace.isSubmitting.value"
          :users="bugWorkspace.users.value"
          :current-user="auth.currentUser.value"
          @cancel="bugWorkspace.cancelCurrentBug"
          @delete="bugWorkspace.deleteCurrentBug"
          @assign="bugWorkspace.assignCurrentBug"
          @assign-to-me="assignBugToCurrentUser"
          @handoff="bugWorkspace.markManualHandoff"
          @handoff-delivery="bugWorkspace.handoffCurrentBug"
          @navigate="bugWorkspace.navigateTo"
          @qa-accept="bugWorkspace.acceptQaResult"
          @qa-reject="bugWorkspace.rejectQaResult"
          @resolve="bugWorkspace.markResolved"
          @start-agent="bugWorkspace.startAgentRun"
        />
      </div>
    </BugWorkspaceLayout>
  </RouterView>
</template>
