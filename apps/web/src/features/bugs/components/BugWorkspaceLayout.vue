<script setup lang="ts">
defineProps<{
  currentView: 'list' | 'create' | 'detail';
}>();

const emit = defineEmits<{
  navigate: [hash: string];
}>();
</script>

<template>
  <div class="min-h-screen bg-slate-100 text-slate-900">
    <header class="border-b border-slate-200 bg-white">
      <div class="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <div class="flex items-center gap-3">
          <div class="h-9 w-9 flex items-center justify-center rounded-lg bg-brand-600 text-sm text-white font-semibold">
            AF
          </div>
          <div>
            <p class="text-base text-slate-900 font-semibold leading-5">AutoFix Agent</p>
            <p class="text-xs text-slate-500">自动化缺陷修复平台</p>
          </div>
        </div>
        <button
          class="rounded-md bg-brand-600 px-4 py-2 text-sm text-white font-medium hover:bg-brand-700"
          type="button"
          @click="emit('navigate', '#/bugs/new')"
        >
          提交 Bug
        </button>
      </div>
    </header>

    <div class="mx-auto grid max-w-7xl grid-cols-[220px_minmax(0,1fr)] gap-6 px-6 py-6 max-lg:grid-cols-1">
      <aside class="h-fit rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <nav class="grid gap-1">
          <button
            :class="[
              'rounded-md px-3 py-2 text-left text-sm font-medium',
              currentView === 'list' ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50',
            ]"
            type="button"
            @click="emit('navigate', '#/bugs')"
          >
            Bug 列表
          </button>
          <button
            :class="[
              'rounded-md px-3 py-2 text-left text-sm font-medium',
              currentView === 'create' ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50',
            ]"
            type="button"
            @click="emit('navigate', '#/bugs/new')"
          >
            提交 Bug
          </button>
        </nav>
      </aside>

      <main class="min-w-0">
        <slot />
      </main>
    </div>
  </div>
</template>
