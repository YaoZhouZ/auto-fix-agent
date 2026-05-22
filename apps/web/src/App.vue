<script setup lang="ts">
const phases = [
  '提交 Bug',
  'Agent 修复',
  '验证结果',
  '创建 PR',
];
</script>

<template>
  <main class="app-shell">
    <section class="hero-card">
      <p class="eyebrow">AutoFix Agent</p>
      <h1>自动化缺陷修复平台</h1>
      <p class="description">
        记录测试反馈的 Bug，编排 Codex CLI 自动修复，并在验证通过后交付 Pull Request。
      </p>
      <div class="phase-list">
        <span v-for="phase in phases" :key="phase">{{ phase }}</span>
      </div>
    </section>
  </main>
</template>
