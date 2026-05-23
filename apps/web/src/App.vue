<script setup lang="ts">
import MessageBanner from './features/bugs/components/MessageBanner.vue';
import BugWorkspaceLayout from './features/bugs/components/BugWorkspaceLayout.vue';
import { useBugWorkspace } from './features/bugs/composables/useBugWorkspace';
import BugCreatePage from './features/bugs/pages/BugCreatePage.vue';
import BugDetailPage from './features/bugs/pages/BugDetailPage.vue';
import BugListPage from './features/bugs/pages/BugListPage.vue';

const bugWorkspace = useBugWorkspace();
</script>

<template>
  <BugWorkspaceLayout :current-view="bugWorkspace.currentView.value" @navigate="bugWorkspace.navigateTo">
    <div class="grid gap-4">
      <MessageBanner v-if="bugWorkspace.errorMessage.value" :message="bugWorkspace.errorMessage.value" tone="error" />
      <MessageBanner v-if="bugWorkspace.successMessage.value" :message="bugWorkspace.successMessage.value" tone="success" />

      <BugListPage
        v-if="bugWorkspace.currentView.value === 'list'"
        :bugs="bugWorkspace.bugs.value"
        :is-loading="bugWorkspace.isLoading.value"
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

      <BugDetailPage
        v-else
        :bug="bugWorkspace.selectedBug.value"
        :is-loading="bugWorkspace.isLoading.value"
        :is-submitting="bugWorkspace.isSubmitting.value"
        @navigate="bugWorkspace.navigateTo"
        @qa-accept="bugWorkspace.acceptQaResult"
        @qa-reject="bugWorkspace.rejectQaResult"
        @resolve="bugWorkspace.markResolved"
        @start-agent="bugWorkspace.startAgentRun"
      />
    </div>
  </BugWorkspaceLayout>
</template>
