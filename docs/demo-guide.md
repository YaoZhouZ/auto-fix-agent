# AutoFix Agent MVP 演示指南

本指南用于稳定演示完整闭环：提交 Bug -> Codex 修复 -> 生成预览链接 -> 测试验收 -> 自动合并到目标分支。

## 1. 启动平台

```bash
pnpm install
cp apps/server/.env.example apps/server/.env
pnpm --filter @autofix/server prisma:migrate --name init
pnpm dev:server
pnpm dev:web
pnpm preview:server
```

默认访问地址：

- Web 控制台：`http://localhost:5173`
- API 服务：`http://localhost:3000/api/health`
- 静态预览：`http://localhost:8080/health`

## 2. 创建演示仓库

```bash
pnpm demo:repo
```

默认会创建本地仓库：`/tmp/autofix-demo-static-site`。该仓库是最小静态前端项目，包含 `package.json`、`build.mjs` 和 `src/index.html`，运行 `pnpm build` 后会输出 `dist/index.html`。

脚本会输出一份 Bug 创建 payload，其中：

- `projectKey` 使用 `ai-static-preview-demo`。
- `repoUrl` 指向刚创建的本地仓库。
- `targetBranch` 使用 `main`。
- 本地仓库已设置 `receive.denyCurrentBranch=updateInstead`，便于验收通过时 push 回非 bare 本地仓库。

如需自定义路径：

```bash
pnpm demo:repo /Users/you/Desktop/autofix-demo-static-site
```

## 3. 提交演示 Bug

在 Web 控制台新建 Bug，使用脚本输出的 payload 内容。推荐演示问题：

- 标题：`页面需要添加背景色`
- 现象：演示页面背景是纯白色，不符合视觉验收要求。
- 期望：页面应有明显、柔和的背景色或渐变背景。

## 4. 启动自动修复

进入 Bug 详情页，点击“开始自动修复”。成功后应看到：

- 修复分支：`fix/agent-bug-*`
- Review 链接或分支标识
- 测试验收链接：`http://localhost:8080/previews/{previewId}/`
- QA 状态：等待测试验收

如果预览链接无法访问，确认 `pnpm preview:server` 正在运行。

## 5. 测试验收

打开测试验收链接，确认背景色已修复。

- 验收通过：点击“验收通过”，平台会自动 merge 修复分支到 `main`，push 目标分支，删除远端修复分支，并尽力清理 `/tmp/autofix/{bugId}`。
- 验收不通过：填写反馈并提交，Bug 回到可重试状态；下一轮 Agent Prompt 会带上 QA 反馈。

## 6. 验证代码已合并

```bash
git -C /tmp/autofix-demo-static-site log --oneline --decorate -5
git -C /tmp/autofix-demo-static-site status --short
```

成功验收后，`main` 分支应包含 merge commit 或修复提交，工作区应保持干净。

## 7. 冲突修复演示

如需演示 Phase 14.2，可在 Agent 修复分支生成后、点击“验收通过”前，手动在目标仓库 `main` 上修改同一文件同一区域并提交。验收通过时如果产生冲突，平台会：

1. 检测冲突文件。
2. 收集 `git status --short`、combined diff 和冲突文件内容。
3. 调用 Codex CLI 只修复冲突文件。
4. 验证通过后继续 merge commit 和 push。

如果冲突涉及锁文件、二进制文件或 `.env*` 文件，会直接转人工处理。
