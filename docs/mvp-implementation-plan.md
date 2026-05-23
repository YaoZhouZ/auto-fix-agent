# AutoFix Agent MVP 迭代实施计划

## 1. 计划目标

本计划用于指导 AutoFix Agent 从当前空项目逐步完成 MVP。整体原则是小步快跑、每个阶段都可独立验证、每个阶段都尽量可合并到主分支，避免长时间开发偏离主干。

MVP 完成标准：

1. 用户可以在平台提交 Bug。
2. 用户可以查看 Bug 状态和 Agent 执行日志。
3. 后端可以为 Bug 创建独立工作区。
4. 后端可以调用 `codex exec` 自动修改目标仓库代码。
5. 后端可以执行验证命令并根据结果更新状态。
6. 验证成功后可以提交修复分支并生成 PR 链接。

## 2. 开发节奏规则

### 2.1 分支规则

- 主分支：`main`，始终保持可启动、可演示。
- 功能分支：按阶段创建，例如 `feat/phase-01-scaffold`。
- 每个 Phase 最多持续 1 到 2 天，完成后立即合并。
- 禁止多个 Phase 长时间堆在同一个分支里开发。
- 如果一个 Phase 过大，必须拆成 `phase-x-a`、`phase-x-b`。

### 2.2 合并规则

每个 Phase 合并前必须满足：

- 代码可以启动。
- 不破坏已有页面和 API。
- 至少完成该 Phase 的验收标准。
- README 或文档同步更新必要的启动方式。
- 不把临时密钥、真实 Token、私有仓库凭据提交进仓库。

### 2.3 验证规则

MVP 阶段优先使用轻量验证：

- 后端：能启动、核心接口可调用。
- 前端：能启动、页面能完成主要操作。
- Agent：先用 Mock，再接真实 `codex exec`。
- Git/PR：先用本地 Git 流程，再接远程 API。

## 3. Phase 0：项目初始化

**当前进度：已完成。**

完成时间：2026-05-22。

完成说明：已建立 pnpm monorepo，包含 `apps/server` NestJS 后端、`apps/web` Vue 3 + Vite 前端、根 README、`.gitignore` 和本地 Git 仓库初始化。已验证依赖安装、前后端构建、后端健康检查和前端启动。

### 目标

建立可运行的 Monorepo 骨架，统一后续开发目录和命令。

### 任务

1. 初始化根目录 `package.json`。
2. 选择包管理器，建议使用 `pnpm`。
3. 创建 `apps/server` 作为 NestJS 后端。
4. 创建 `apps/web` 作为 Vue 3 前端。
5. 增加根目录 README，记录启动命令。
6. 增加基础 `.gitignore`。

### 验收标准

- 根目录执行安装命令成功。
- 后端可以单独启动。
- 前端可以单独启动。
- README 中有清晰启动步骤。

### 可合并产物

- 项目骨架。
- 无业务功能。
- 可作为后续所有阶段的主干基线。

## 4. Phase 1：后端基础与数据库模型

**当前进度：已完成。**

完成时间：2026-05-22。

完成说明：已接入 Prisma + SQLite，定义 `Bug`、`AgentRun`、`BugStatus`、`AgentRunStatus`，生成并应用初始迁移，增加全局 `PrismaService`，健康检查接口会校验数据库连通性，并增加统一异常返回格式。

### 目标

完成后端基础结构、SQLite/Prisma 接入、Bug 和 AgentRun 数据模型。

### 任务

1. 接入 Prisma 和 SQLite。
2. 定义 `Bug`、`AgentRun`、状态枚举。
3. 增加数据库迁移。
4. 增加基础健康检查接口 `GET /api/health`。
5. 增加统一异常返回格式。

### 验收标准

- 可以执行数据库迁移。
- SQLite 数据库文件可以生成。
- `GET /api/health` 返回正常。
- Prisma Client 可以在后端服务中正常注入使用。

### 可合并产物

- 后端有数据层能力。
- 暂无前端业务页面依赖。

## 5. Phase 2：Bug CRUD API

**当前进度：已完成。**

完成时间：2026-05-22。

完成说明：已实现 Bug 创建、列表、详情、更新和解决接口，接入 DTO 校验、非法字段拦截和基础状态流转限制。已通过本地 API 工具验证创建、查询、更新、解决、非法更新和非法 DTO 场景。


### 目标

完成平台最基础的 Bug 管理能力。

### 任务

1. 实现 `POST /api/bugs`。
2. 实现 `GET /api/bugs`。
3. 实现 `GET /api/bugs/:id`。
4. 实现 `PATCH /api/bugs/:id`。
5. 实现 `POST /api/bugs/:id/resolve`。
6. 增加基础 DTO 校验。

### 验收标准

- 可以创建 Bug。
- 可以查看 Bug 列表和详情。
- 可以更新 Bug 基础信息。
- 可以将 Bug 标记为 `RESOLVED`。
- 非法状态流转会被拒绝。

### 可合并产物

- 后端 CRUD 闭环完成。
- 可用 API 工具手动验证。

## 6. Phase 3：前端 Bug 管理页面

**当前进度：已完成。**

完成时间：2026-05-22。

完成说明：已实现 B 端风格前端工作台布局、Bug 列表页、创建页和详情页，接入后端 Bug API，展示状态、目标仓库、目标分支、PR 链接等字段，并通过 hash 路由支持刷新后恢复当前页面。前端已重构为 UnoCSS 原子类样式，按 `api/`、`types/`、`features/bugs/` 模块化组织，并采用 composable + template 分层。已验证前端构建和本地页面响应。


### 目标

完成一个极简但可用的 Bug 管理前端。

### 任务

1. 创建基础布局。
2. 实现 Bug 列表页。
3. 实现 Bug 创建页。
4. 实现 Bug 详情页。
5. 接入后端 Bug CRUD API。
6. 展示状态、目标仓库、目标分支、PR 链接等字段。

### 验收标准

- 用户可以通过页面创建 Bug。
- 用户可以查看 Bug 列表。
- 用户可以进入详情页。
- 页面刷新后数据仍存在。
- 页面能清楚展示当前状态。

### 可合并产物

- 第一个可演示版本。
- 不包含真实 Agent 执行。

## 7. Phase 4：Agent 任务状态与 Mock Runner

**当前进度：已完成。**

完成时间：2026-05-22。

完成说明：已实现 `AgentService` 和 Mock Runner，支持 `POST /api/bugs/:id/start-agent` 手动触发异步任务，成功路径会将 Bug 从 `PROCESSING` 更新为 `PR_READY` 并写入模拟 PR 链接，失败路径会更新为 `FAILED` 并保存错误信息。AgentRun 会保存 prompt、日志、工作区路径、分支名和执行结果。前端详情页已支持启动成功/失败 Mock Agent，并通过轮询展示执行日志。已验证成功和失败状态流转闭环。


### 目标

在不接真实 Codex CLI 的情况下，先跑通后台异步任务、状态流转和日志展示。

### 任务

1. 实现 `POST /api/bugs/:id/start-agent`。
2. 创建 `AgentService`。
3. 点击启动后创建 `AgentRun`。
4. Bug 状态从 `PENDING` 变为 `PROCESSING`。
5. Mock Runner 分阶段写入日志。
6. Mock 成功后将状态更新为 `PR_READY`，生成假的 PR 链接。
7. Mock 失败后将状态更新为 `FAILED`。

### 验收标准

- 前端可以触发 Agent。
- 任务不会阻塞 HTTP 请求。
- Bug 状态会自动变化。
- AgentRun 会保存执行日志。
- 成功和失败路径都可模拟。

### 可合并产物

- 平台状态机闭环完成。
- 后续替换真实 Codex Runner 时不影响前端主流程。

## 8. Phase 5：SSE 实时日志

**当前进度：已完成。**

完成时间：2026-05-22。

完成说明：已实现 `GET /api/bugs/:id/events` SSE 事件接口，新增 `AgentEventsService` 管理订阅并在 Mock Agent 创建、日志追加、状态完成时广播事件。前端详情页已使用 `EventSource` 订阅事件，替代 Phase 4 轮询刷新；任务完成后自动关闭 SSE 连接，页面刷新后仍可通过历史 `AgentRun.logs` 查看日志。已通过本地 curl 订阅 SSE 并触发 Mock Agent 验证实时事件流。


### 目标

让用户在 Bug 详情页实时看到 Agent 执行过程。

### 任务

1. 实现 `GET /api/bugs/:id/events`。
2. 后端 Agent 日志写入时广播事件。
3. 前端使用 `EventSource` 订阅日志。
4. Bug 详情页增加终端风格日志面板。
5. 断线后允许重新进入页面加载历史日志。

### 验收标准

- Mock Runner 执行时，前端可以实时看到日志。
- 页面刷新后可以看到历史日志。
- 任务完成后状态自动刷新或提示用户刷新。

### 可合并产物

- 可观测性闭环完成。
- 为真实 Codex CLI 长时间执行做好 UI 准备。

## 9. Phase 6：项目配置与工作区准备

**当前进度：已完成。**

完成时间：2026-05-22。

完成说明：已增加 `apps/server/config/projects.json` 项目配置文件和 `ProjectsService`，支持按 `projectKey` 读取仓库、默认分支和验证命令。Agent 启动时会为每次 `AgentRun` 创建 `/tmp/autofix/{bugId}/{runId}/repo` 隔离工作区，执行 `git clone`、`git checkout {targetBranch}` 和 `git checkout -B {fixBranch}`，并将实际工作区路径保存到 `AgentRun.workspacePath`。clone 或 checkout 失败会更新 `AgentRun` 和 `Bug` 为 `FAILED`。已通过本地临时 Git 仓库验证成功路径和失败路径。


### 目标

让平台知道每个 Bug 应该在哪个仓库和分支上执行，并能创建隔离工作区。

### 任务

1. 增加项目配置能力，可以先使用配置文件，不急着做 UI。
2. 配置字段包含 `projectKey`、`repoUrl`、默认分支、验证命令。
3. Agent 启动时创建 `/tmp/autofix/{bugId}/{runId}` 工作区。
4. 执行 `git clone`。
5. 执行 `git checkout {targetBranch}`。
6. 创建修复分支 `fix/agent-bug-{bugId}`。
7. 将工作区路径保存到 `AgentRun`。

### 验收标准

- 每个任务都有独立工作区。
- 可以成功 clone 指定仓库。
- 可以成功 checkout 指定分支。
- 并发任务不会复用同一个目录。
- clone 或 checkout 失败时状态更新为 `FAILED`。

### 可合并产物

- Git 工作区准备完成。
- 仍不调用真实 Codex CLI。

## 10. Phase 7：Codex Exec Runner

**当前进度：已完成。**

完成时间：2026-05-23。

完成说明：已增加 `PromptBuilderService` 和 `CodexExecRunnerService`，支持在隔离工作区中通过 `child_process.spawn` 调用 `codex exec --cd {workspace} --full-auto --json --output-last-message {file} -`。Runner 会通过 stdin 传入 Prompt，解析 stdout JSONL/捕获 stderr，将执行日志写入 `AgentRun.logs` 并通过 SSE 推送，保存最后消息到 `Bug.agentSummary`。前端详情页已增加“真实 Codex 执行”入口，后端保留 Mock Runner 作为兜底。已用本地临时 Git 仓库验证 Codex Runner 调用链路、日志落库和状态流转。


### 目标

接入真实 `codex exec`，让 Agent 可以修改目标仓库代码。

### 任务

1. 实现 Prompt Builder。
2. 将 Bug 信息、项目配置、约束条件拼成 Prompt。
3. 使用 `child_process.spawn` 调用 `codex exec`。
4. 使用 stdin 传入 Prompt。
5. 使用 `--json` 解析 JSONL 输出。
6. 使用 `--output-last-message` 保存最终摘要。
7. 捕获 stdout、stderr、退出码和超时。

### 推荐调用

```bash
codex exec --cd /path/to/workspace --full-auto --json --output-last-message /path/to/last-message.txt -
```

### 验收标准

- 可以对一个测试仓库执行真实 Codex 修复。
- Codex 输出可以写入 AgentRun 日志。
- Codex 最终摘要可以保存到 Bug 或 AgentRun。
- Codex 执行失败时状态更新为 `FAILED`。
- 超时后可以终止子进程。

### 可合并产物

- 核心能力首次跑通。
- 暂不强制要求验证和 PR 创建完全自动化。

## 11. Phase 8：验证命令与自愈重试

**当前进度：已完成。**

完成时间：2026-05-23。

完成说明：已在 Codex 执行后增加 `git status --short` 变更判空，未产生代码变更会作为失败进入下一轮重试；已从项目配置读取 `validationCommands` 并在工作区执行验证命令，验证 stdout/stderr 会写入 `AgentRun.logs` 并通过 SSE 展示。每轮失败后执行 `git reset --hard` 和 `git clean -fd` 回滚工作区，下一轮 Prompt 会附加上一轮失败信息；达到 `maxRetries` 后将 `Bug` 和 `AgentRun` 标记为 `FAILED`。已用短超时验证失败重试与回滚链路，并验证 Mock Runner 成功路径未受影响。


### 目标

在 Codex 修改代码后，执行外层验证，并在失败时进行有限重试。

### 任务

1. 从项目配置读取验证命令。
2. Codex 执行前记录初始 Git 状态。
3. Codex 执行后运行验证命令。
4. 验证成功则进入交付流程。
5. 验证失败则收集日志。
6. 执行 `git reset --hard` 回到本轮初始状态。
7. 将失败日志追加到下一轮 Prompt。
8. 最大重试次数默认 3 次。

### 验收标准

- 验证命令成功时状态进入下一步。
- 验证命令失败时会重试。
- 重试次数达到上限后状态更新为 `FAILED`。
- 每次失败原因都能在前端日志中看到。
- 不会在失败状态下留下脏工作区作为最终结果。

### 可合并产物

- Agent 自愈闭环完成。
- 已具备基本生产可用性。

## 12. Phase 9：提交分支与 PR 链接

### 目标

验证通过后自动提交修复分支，并创建或记录 PR。

### 任务

1. 收集 `git diff --name-only`。
2. 如果没有代码变更，任务标记为 `FAILED` 并说明原因。
3. 执行 `git add`。
4. 执行 `git commit`。
5. 执行 `git push origin fix/agent-bug-{bugId}`。
6. 接入 GitHub 或 GitLab API 创建 PR。
7. 将 PR 链接写入 Bug。
8. Bug 状态更新为 `PR_READY`。

### 验收标准

- 验证通过后会产生一个远程修复分支。
- PR 标题包含 Bug ID 和标题。
- PR 描述包含缺陷信息、Agent 摘要、验证结果。
- 前端可以展示 PR 链接。
- 默认不自动合并 PR。

### 可合并产物

- MVP 主链路完整闭环。
- 人工 Review 仍作为最后防线。

## 13. Phase 10：MVP 收口与演示用例

### 目标

修补 MVP 的体验、文档和演示流程，确保可以稳定演示。

### 任务

1. 增加 README 快速启动说明。
2. 增加 `.env.example`。
3. 增加一个测试仓库或演示仓库配置说明。
4. 增加常见失败原因说明。
5. 整理默认 Prompt 模板。
6. 检查日志脱敏逻辑。
7. 增加工作区清理说明，明确 `/tmp/autofix` 的保留和手动清理方式。
8. 完成一次端到端演示。

### 验收标准

- 新人可以按照 README 启动平台。
- 可以从提交 Bug 一路走到 PR_READY。
- 失败路径也可以被清楚展示。
- 敏感配置不会出现在仓库中。

### 可合并产物

- MVP 版本完成。
- 后续可以进入增强阶段。

## 14. 推荐执行顺序

| 顺序 | Phase | 是否必须合并后再继续 | 说明 |
| --- | --- | --- | --- |
| 1 | Phase 0 | 是 | 建立项目骨架 |
| 2 | Phase 1 | 是 | 数据库和后端基础 |
| 3 | Phase 2 | 是 | Bug API 闭环 |
| 4 | Phase 3 | 是 | 前端可演示 |
| 5 | Phase 4 | 是 | Mock Agent 状态流转 |
| 6 | Phase 5 | 是 | 实时日志闭环 |
| 7 | Phase 6 | 是 | Git 工作区隔离 |
| 8 | Phase 7 | 是 | 真实 Codex 接入 |
| 9 | Phase 8 | 是 | 验证和自愈 |
| 10 | Phase 9 | 是 | PR 交付闭环 |
| 11 | Phase 10 | 是 | MVP 收口 |

## 15. 每个 Phase 的交付模板

每完成一个 Phase，建议在 PR 描述中使用以下模板：

```text
## 本阶段目标
- 

## 完成内容
- 

## 验证方式
- 

## 未完成/后续
- 

## 风险点
- 
```

## 16. MVP 后增强方向

MVP 完成后再考虑以下增强，避免前期过度设计：

1. Jira/TAPD Webhook 接入。
2. 项目配置 UI。
3. Docker 隔离执行环境。
4. Playwright E2E 验证。
5. 任务队列和并发控制。
6. Token 成本统计。
7. 自动代码 Review Agent。
8. 多模型或多执行器支持。
9. 工作区生命周期管理：支持手动清理、定期清理、失败任务保留策略，以及 `AUTOFIX_WORKSPACE_RETENTION_DAYS`、`AUTOFIX_WORKSPACE_ROOT` 等配置。
