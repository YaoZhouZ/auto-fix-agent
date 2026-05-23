<script setup lang="ts">
import LoginPage from './features/auth/pages/LoginPage.vue';
import MessageBanner from './features/bugs/components/MessageBanner.vue';
import BugWorkspaceLayout from './features/bugs/components/BugWorkspaceLayout.vue';
import { useAuth } from './features/auth/composables/useAuth';
import { useBugWorkspace } from './features/bugs/composables/useBugWorkspace';
import BugCreatePage from './features/bugs/pages/BugCreatePage.vue';
import BugDetailPage from './features/bugs/pages/BugDetailPage.vue';
import BugEditPage from './features/bugs/pages/BugEditPage.vue';
import BugListPage from './features/bugs/pages/BugListPage.vue';

const auth = useAuth();
const bugWorkspace = useBugWorkspace({ isAuthenticated: auth.isAuthenticated, token: auth.token });
</script>

<template>
  <div class="pointer-events-none fixed left-1/2 top-4 z-50 grid w-[min(92vw,420px)] -translate-x-1/2 gap-2">
    <MessageBanner
      v-for="toast in bugWorkspace.toastMessages.value"
      :key="toast.id"
      class="pointer-events-auto"
      :message="toast.message"
      :tone="toast.tone"
    />
  </div>

  <div v-if="auth.isInitializing.value" class="min-h-screen flex items-center justify-center bg-slate-100 text-sm text-slate-500">
    正在检查登录状态...
  </div>

  <LoginPage
    v-else-if="!auth.isAuthenticated.value"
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
      <BugListPage
        v-if="bugWorkspace.currentView.value === 'list'"
        :bugs="bugWorkspace.bugs.value"
        :is-loading="bugWorkspace.isLoading.value"
        :is-submitting="bugWorkspace.isSubmitting.value"
        @delete="bugWorkspace.deleteCurrentBug"
        @navigate="bugWorkspace.navigateTo"
      />

      <BugCreatePage
        v-else-if="bugWorkspace.currentView.value === 'create'"
        :form="bugWorkspace.form"
        :is-submitting="bugWorkspace.isSubmitting.value"
        @navigate="bugWorkspace.navigateTo"
        @reset="bugWorkspace.resetForm"
        @submit="bugWorkspace.submitBug"
      />

      <BugEditPage
        v-else-if="bugWorkspace.currentView.value === 'edit'"
        :form="bugWorkspace.form"
        :is-loading="bugWorkspace.isLoading.value"
        :is-submitting="bugWorkspace.isSubmitting.value"
        @navigate="bugWorkspace.navigateTo"
        @reset="bugWorkspace.resetEditForm"
        @submit="bugWorkspace.submitBugUpdate"
      />

      <BugDetailPage
        v-else
        :bug="bugWorkspace.selectedBug.value"
        :is-loading="bugWorkspace.isLoading.value"
        :is-submitting="bugWorkspace.isSubmitting.value"
        :enable-mock-agent="bugWorkspace.enableMockAgent"
        @cancel="bugWorkspace.cancelCurrentBug"
        @delete="bugWorkspace.deleteCurrentBug"
        @navigate="bugWorkspace.navigateTo"
        @qa-accept="bugWorkspace.acceptQaResult"
        @qa-reject="bugWorkspace.rejectQaResult"
        @resolve="bugWorkspace.markResolved"
        @save-preview-url="bugWorkspace.savePreviewUrl"
        @start-agent="bugWorkspace.startAgentRun"
      />
    </div>
  </BugWorkspaceLayout>
</template>
