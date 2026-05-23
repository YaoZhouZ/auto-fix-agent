# AutoFix Agent

AutoFix Agent 是一个轻量级自动化缺陷修复平台。平台收集测试反馈的 Bug，编排提示词并调度 OpenAI Codex CLI 修改目标仓库代码，后续会接入验证命令和 Pull Request 创建流程。

当前代码处于 Phase 10：交付物模型与测试验收状态阶段，已具备修复交付信息、QA 验收状态、验收通过/不通过接口与前端验收操作能力。

## 技术栈

- 包管理器：pnpm workspace
- 后端：NestJS
- 前端：Vue 3 + Vite + UnoCSS
- 数据库：Prisma + SQLite

## 目录结构

```text
.
├── apps
│   ├── server       # NestJS API 服务
│   └── web          # Vue 3 Web 控制台
├── docs             # 需求与 MVP 实施计划
├── package.json
└── pnpm-workspace.yaml
```

## 环境要求

- Node.js >= 20.11.0
- pnpm >= 9.0.0

当前本地验证环境：Node.js 22.13.1，pnpm 10.4.0。

## 快速启动

安装依赖：

```bash
pnpm install
```

初始化数据库：

```bash
cp apps/server/.env.example apps/server/.env
pnpm --filter @autofix/server prisma:migrate --name init
```

启动后端：

```bash
pnpm dev:server
```

后端启动时会读取 `apps/server/.env`。后端默认监听 `http://localhost:3000`，如需修改监听地址，可设置 `HOST` 和 `PORT` 环境变量。

健康检查地址：

```bash
curl http://localhost:3000/api/health
```

启动前端：

```bash
pnpm dev:web
```

前端默认监听 `http://localhost:5173`。

同时启动前后端：

```bash
pnpm dev
```

## 构建

构建全部应用：

```bash
pnpm build
```

单独构建后端：

```bash
pnpm build:server
```

单独构建前端：

```bash
pnpm build:web
```

## Phase 0 交付内容

- 根目录 pnpm monorepo 配置。
- `apps/server` NestJS 最小服务。
- `apps/web` Vue 3 + Vite 最小页面。
- 根目录 `.gitignore`。
- 基础启动和构建说明。

## Phase 1 交付内容

- 接入 Prisma 和 SQLite。
- 定义 `Bug`、`AgentRun`、`BugStatus`、`AgentRunStatus` 数据模型。
- 增加初始数据库迁移。
- 增加全局 `PrismaService` 注入能力。
- 健康检查接口验证数据库连通性。
- 增加统一 API 异常返回格式。

## Phase 2 交付内容

- 实现 `POST /api/bugs` 创建 Bug。
- 实现 `GET /api/bugs` 查询 Bug 列表。
- 实现 `GET /api/bugs/:id` 查询 Bug 详情和历史运行记录。
- 实现 `PATCH /api/bugs/:id` 更新 Bug 基础信息。
- 实现 `POST /api/bugs/:id/resolve` 标记 Bug 为 `RESOLVED`。
- 增加 DTO 校验和非法字段拦截。
- 限制 `RESOLVED`、`PROCESSING`、`CANCELED` 等状态下的非法更新。

## Phase 3 交付内容

- 实现 B 端风格前端工作台布局。
- 接入 UnoCSS，页面样式改为原子类方式编写。
- 按 `api/`、`types/`、`features/bugs/` 重组前端目录。
- 通过 `composables/useBugWorkspace` 承载页面逻辑，页面组件专注模板展示。
- 实现 Bug 列表页，展示状态、项目、分支和创建时间。
- 实现 Bug 创建页，提交完整缺陷字段。
- 实现 Bug 详情页，展示复现步骤、期望/实际结果、仓库、环境和 PR 链接。
- 接入后端 Bug API，并支持详情页标记解决。
- 使用 hash 路由保证页面刷新后仍能回到当前视图。

## Phase 4 交付内容

- 实现 `POST /api/bugs/:id/start-agent` 手动触发 Mock Agent。
- 实现 `GET /api/bugs/:id/runs` 查询 AgentRun 历史记录。
- 后端异步执行 Mock Runner，不阻塞 HTTP 请求。
- Bug 状态从 `PENDING` 或 `FAILED` 进入 `PROCESSING`。
- Mock 成功后更新为 `PR_READY` 并进入 `PENDING_QA`，该状态在 UI 层展示为等待验收。
- Mock 失败后更新为 `FAILED`，并保存错误信息。
- 前端详情页支持启动成功/失败 Mock Agent，并轮询展示执行日志。

## Phase 5 交付内容

- 实现 `GET /api/bugs/:id/events` SSE 事件接口。
- 增加 `AgentEventsService`，在 Mock Agent 创建、日志追加、状态完成时广播事件。
- 前端详情页使用 `EventSource` 订阅执行事件。
- 移除 Phase 4 轮询刷新，任务完成后自动关闭 SSE 连接。
- 详情页继续通过历史 `AgentRun.logs` 支持刷新后查看日志。

## Phase 6 交付内容

- 增加 `apps/server/config/projects.json` 项目配置文件。
- 增加项目配置服务，支持按 `projectKey` 读取仓库、默认分支和验证命令。
- Agent 启动时创建 `/tmp/autofix/{bugId}/{runId}/repo` 隔离工作区。
- 执行 `git clone`、`git checkout {targetBranch}` 和 `git checkout -B {fixBranch}`。
- 将实际仓库工作区路径保存到 `AgentRun.workspacePath`。
- clone 或 checkout 失败时更新 `AgentRun` 和 `Bug` 为 `FAILED`。
- Phase 6 阶段仍使用 Mock Runner，不调用真实 Codex CLI。

## Phase 7 交付内容

- 增加 `PromptBuilderService`，按 Bug 信息、项目配置和约束组装 Codex Prompt。
- 增加 `CodexExecRunnerService`，通过 `child_process.spawn` 调用 `codex exec`。
- 支持 `codex exec --cd {workspace} --full-auto --json --output-last-message {file} -`。
- 捕获 stdout JSONL、stderr、退出码和超时。
- 将 Codex 输出持续写入 `AgentRun.logs` 并通过 SSE 推送。
- 将 `--output-last-message` 内容保存到 `Bug.agentSummary`。
- 前端详情页增加“真实 Codex 执行”入口。
- Mock Runner 保留为可演示兜底。

## Phase 8 交付内容

- Codex 执行后使用 `git status --short` 判断是否产生代码变更。
- 未产生代码变更时标记本轮失败，并触发下一轮重试。
- 从项目配置读取 `validationCommands` 并在工作区执行验证命令。
- 验证失败时收集 stdout/stderr 到 `AgentRun.logs`。
- 每轮失败后执行 `git reset --hard` 和 `git clean -fd` 回滚工作区。
- 下一轮 Prompt 会附加上一轮失败信息。
- 达到 `maxRetries` 后将 `Bug` 和 `AgentRun` 标记为 `FAILED`。

## Phase 9 交付内容

- 使用 `git status --porcelain` 收集所有变更，包含未追踪新文件。
- 没有代码变更时拒绝提交并标记失败。
- 执行 `git add --all` 和 `git commit` 生成修复提交。
- 执行 `git push -u origin {fixBranch}` 推送修复分支。
- GitHub/GitLab 远程地址生成 PR 创建链接。
- 非 GitHub/GitLab 远程地址写入 `branch:{fixBranch}` 作为可追踪分支标识。
- 成功后将真实 PR/分支链接写入 `Bug.prUrl`，不再写 mock PR 链接。

## Phase 10 交付内容

- 扩展 `Bug` 数据模型，增加 `branchName`、`commitSha`、`reviewUrl`、`previewUrl`、`qaStatus`、`qaFeedback`。
- 新增 `QaStatus` 枚举，支持 `NOT_READY`、`PENDING_QA`、`ACCEPTED`、`REJECTED`。
- Agent 修复成功后写入交付字段并进入 `PENDING_QA`，不再把 PR 链接等同于最终解决。
- 后端新增 `POST /api/bugs/:id/qa/accept` 和 `POST /api/bugs/:id/qa/reject`。
- 验收通过只允许从 `PENDING_QA` 进入 `RESOLVED/ACCEPTED`，验收不通过后保存反馈并回到可重试的 `FAILED/REJECTED`。
- 前端详情页新增“交付信息”和“测试验收”区域，展示 QA 状态、Review 链接、验收链接和反馈。

## 项目配置

后端从 `apps/server/config/projects.json` 读取项目配置。每个配置项包含：

- `projectKey`：项目标识。
- `repoUrl`：默认仓库地址，可为空；为空时使用 Bug 提交时的 `repoUrl`。
- `defaultBranch`：默认目标分支。
- `validationCommands`：Codex 修复后执行的验证命令列表。

Agent 工作区默认创建在 `/tmp/autofix/{bugId}/{runId}/repo`。

## 前端代码组织

- API 请求统一放在 `apps/web/src/api`。
- 业务类型统一放在 `apps/web/src/types`。
- Bug 业务模块统一放在 `apps/web/src/features/bugs`。
- 页面逻辑优先放在 `composables`，页面和组件只保留必要模板绑定。
- 样式优先使用 UnoCSS 原子类，不再维护大块全局业务 CSS。

## 后续计划

下一阶段进入 Phase 11：手动预览链接与验收闭环，重点支持人工填写 `previewUrl` 并把 QA 反馈带入下一轮 Agent 修复上下文。
