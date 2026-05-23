<script setup lang="ts">
import type { LoginPayload } from '../../../types/auth';

defineProps<{
  form: LoginPayload;
  isSubmitting: boolean;
  errorMessage: string;
}>();

const emit = defineEmits<{
  submit: [];
}>();
</script>

<template>
  <div class="min-h-screen flex items-center justify-center bg-slate-100 px-6 py-10 text-slate-900">
    <section class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-200/70">
      <div class="mb-8 text-center">
        <div class="mx-auto mb-4 h-12 w-12 flex items-center justify-center rounded-xl bg-brand-600 text-base text-white font-bold">
          AF
        </div>
        <h1 class="text-2xl font-semibold">登录 AutoFix Agent</h1>
        <p class="mt-2 text-sm text-slate-500">请输入账号密码进入缺陷工作台。</p>
      </div>

      <form class="grid gap-4" @submit.prevent="emit('submit')">
        <label class="grid gap-2 text-sm font-medium text-slate-700">
          用户名
          <input
            v-model="form.username"
            class="h-10 rounded-lg border border-slate-300 px-3 text-sm outline-none transition focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
            autocomplete="username"
            placeholder="admin"
          />
        </label>
        <label class="grid gap-2 text-sm font-medium text-slate-700">
          密码
          <input
            v-model="form.password"
            class="h-10 rounded-lg border border-slate-300 px-3 text-sm outline-none transition focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
            type="password"
            autocomplete="current-password"
            placeholder="请输入密码"
          />
        </label>

        <p v-if="errorMessage" class="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
          {{ errorMessage }}
        </p>

        <button
          class="h-10 rounded-lg bg-brand-600 px-4 text-sm text-white font-semibold transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          :disabled="isSubmitting"
          type="submit"
        >
          {{ isSubmitting ? '登录中...' : '登录' }}
        </button>
      </form>

      <p class="mt-5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 leading-5">
        初始管理员账号默认为 <span class="font-semibold text-slate-700">admin / admin123456</span>，可通过后端环境变量调整。
      </p>
    </section>
  </div>
</template>
