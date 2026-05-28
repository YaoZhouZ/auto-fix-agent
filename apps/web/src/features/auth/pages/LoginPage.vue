<script setup lang="ts">
import { ref } from 'vue';
import BaseButton from '../../../components/BaseButton.vue';
import type { LoginPayload } from '../../../types/auth';

defineProps<{
  form: LoginPayload;
  isSubmitting: boolean;
  errorMessage: string;
}>();

const emit = defineEmits<{
  submit: [rememberLogin: boolean];
}>();

const isPasswordVisible = ref(false);
const rememberLogin = ref(true);
</script>

<template>
  <div class="relative h-screen overflow-hidden bg-slate-100 px-6 py-6 text-slate-900">
    <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(15,23,42,0.08)_1px,transparent_0)] opacity-40 [background-size:26px_26px]" />
    <div class="pointer-events-none absolute -left-28 top-12 h-72 w-72 rounded-full bg-brand-300/30 blur-3xl" />
    <div class="pointer-events-none absolute -right-24 bottom-8 h-80 w-80 rounded-full bg-blue-500/15 blur-3xl" />
    <div class="pointer-events-none absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/45 blur-3xl" />

    <div class="relative z-10 h-full flex items-center justify-center">
      <section class="w-full max-w-md rounded-3xl border border-white/80 bg-white/95 p-7 shadow-[0_30px_80px_rgba(15,23,42,0.12)] ring-1 ring-black/5 backdrop-blur">
        <div class="mb-7 text-center">
          <div class="mx-auto mb-5 h-14 w-14 flex items-center justify-center rounded-2xl bg-brand-600 text-base text-white font-bold shadow-lg shadow-brand-500/30 ring-1 ring-brand-400/30">
            AF
          </div>
          <h1 class="text-2xl text-slate-950 font-semibold tracking-tight">登录 AutoFix Agent</h1>
          <p class="mt-2 text-sm text-slate-500">进入 AI 缺陷修复与测试验收工作台。</p>
        </div>

        <form class="grid gap-6" @submit.prevent="emit('submit', rememberLogin)">
          <label class="grid gap-1.5 text-sm font-medium text-slate-700">
            用户名
            <input
              v-model="form.username"
              class="h-12 rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-500 focus:ring-3 focus:ring-brand-100"
              autocomplete="username"
              placeholder="请输入用户名"
            />
          </label>

          <label class="grid gap-1.5 text-sm font-medium text-slate-700">
            密码
            <span class="relative block">
              <input
                v-model="form.password"
                class="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 pr-11 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-brand-500 focus:ring-3 focus:ring-brand-100 [&::-ms-clear]:hidden [&::-ms-reveal]:hidden"
                :type="isPasswordVisible ? 'text' : 'password'"
                autocomplete="new-password"
                placeholder="请输入密码"
              />
              <button
                class="absolute right-3 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                type="button"
                :aria-label="isPasswordVisible ? '隐藏密码' : '显示密码'"
                @click="isPasswordVisible = !isPasswordVisible"
              >
                <svg v-if="isPasswordVisible" class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M3 3l18 18" />
                  <path d="M10.58 10.58a2 2 0 0 0 2.83 2.83" />
                  <path d="M9.88 4.24A10.7 10.7 0 0 1 12 4c5 0 9 4.5 10 8a11.8 11.8 0 0 1-2.34 4.02" />
                  <path d="M6.61 6.61C4.8 7.88 3.53 9.84 2 12c1 3.5 5 8 10 8a10.6 10.6 0 0 0 4.39-.95" />
                </svg>
                <svg v-else class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
            </span>
          </label>

          <div class="flex items-center justify-between gap-4 text-sm">
            <label class="inline-flex items-center gap-2 text-slate-600">
              <input
                v-model="rememberLogin"
                class="h-4 w-4 rounded border-slate-300 accent-brand-600 focus:ring-2 focus:ring-brand-100"
                type="checkbox"
              />
              保持登录
            </label>
            <span class="text-xs text-slate-500">忘记密码？请联系管理员</span>
          </div>

          <p v-if="errorMessage" class="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">
            {{ errorMessage }}
          </p>

          <BaseButton class="h-12 rounded-xl text-sm shadow-[0_18px_40px_rgba(37,99,235,0.18)]" type="submit" variant="primary" block :disabled="isSubmitting">
            {{ isSubmitting ? '登录中...' : '登录' }}
          </BaseButton>
        </form>
      </section>
    </div>
  </div>
</template>
