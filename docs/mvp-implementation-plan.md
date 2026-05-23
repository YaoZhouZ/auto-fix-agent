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

**当前进度：已完成。**

完成时间：2026-05-23。

完成说明：已新增 `DeliveryService`，使用 `git status --porcelain` 收集包含未追踪文件在内的所有变更；没有变更时拒绝提交。验证通过后执行 `git add --all`、`git commit` 和 `git push -u origin {fixBranch}`，并根据 GitHub/GitLab 远程地址生成 PR 创建链接；非 GitHub/GitLab 远程地址写入 `branch:{fixBranch}` 作为可追踪分支标识。成功后将真实 PR/分支链接写入 `Bug.prUrl`，移除 Codex 成功路径的 mock PR 链接。已通过本地 bare Git 仓库验证提交、推送、远程分支生成和 changedFiles 正确记录。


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

## 13. Phase 10：交付物模型与测试验收状态

**当前进度：已完成。**

完成时间：2026-05-23。

完成说明：已扩展 `Bug` 模型和迁移，新增 `QaStatus`、交付字段与 QA 反馈字段；Agent 成功交付后进入 `PENDING_QA`，Mock 成功路径同步更新为等待验收状态。后端新增 `POST /api/bugs/:id/qa/accept` 与 `POST /api/bugs/:id/qa/reject`，验收通过只允许从 `PENDING_QA` 将 Bug 置为 `RESOLVED/ACCEPTED`，验收不通过会保存反馈并回到 `FAILED/REJECTED` 的可重试状态。前端详情页已新增交付信息、QA 状态 Badge、验收通过/不通过操作和反馈录入。已通过 `pnpm build`、Mock Agent 成功后 QA accept/reject 接口路径验证。

### 背景调整

项目目标从“Agent 修复后生成 PR”进一步明确为“Agent 修复后让测试可以直接验收”。因此 Phase 10 之后的核心交付物不再只围绕 `prUrl`，而是围绕测试验收所需的 `previewUrl`、修复分支、提交信息和验收状态。

PR/Review 链接仍然保留，但它是研发兜底 Review 入口，不是测试验收的主入口。

### 目标

建立面向测试验收的交付模型，让平台可以清楚表达：Agent 修复了什么、代码交付在哪里、测试应该在哪里验收、验收结果是什么。

### 任务

1. 梳理现有 `Bug.prUrl` 的产品含义，前端展示改为“代码 Review / PR 创建链接”。
2. 增加交付相关字段，建议包括 `branchName`、`commitSha`、`reviewUrl`、`previewUrl`、`qaStatus`、`qaFeedback`。
3. 新增测试验收状态枚举，建议 `PENDING_QA`、`ACCEPTED`、`REJECTED`。
4. Agent 修复成功后，不再把“有 PR 链接”作为测试验收完成条件。
5. 前端详情页增加“交付信息”区域，展示修复分支、提交 SHA、Review 链接、验收链接。
6. 前端详情页增加测试操作按钮：`验收通过`、`验收不通过`。
7. 后端增加验收接口，例如 `POST /api/bugs/:id/qa/accept` 和 `POST /api/bugs/:id/qa/reject`。
8. 测试验收不通过时允许填写反馈，并允许再次触发 Agent 修复。

### 验收标准

- Agent 修复成功后，Bug 可以进入“等待测试验收”的状态，而不是直接视为最终解决。
- 测试可以在详情页看到修复分支、提交 SHA 和 Review 链接。
- 测试可以点击“验收通过”，Bug 状态进入 `RESOLVED` 或 `ACCEPTED`。
- 测试可以点击“验收不通过”，填写反馈后 Bug 状态进入 `QA_REJECTED` 或 `FAILED` 的可重试状态。
- `prUrl` 不再被误认为一定是真实 PR 链接。

### 可合并产物

- 产品语义已在 UI 和 `qaStatus` 层过渡到“等待测试验收”，底层 `BugStatus.PR_READY` 后续可单独迁移为 `READY_FOR_QA`。
- 测试验收闭环的状态和字段准备完成。
- 后续可以接入预览环境部署。

## 13.1 Phase 10.1：基础管理与调试入口收口

**当前进度：已完成。**

完成时间：2026-05-23。

完成说明：已抽取 `BugForm` 组件并新增编辑页，创建/编辑复用同一套表单；前端接入 `PATCH /api/bugs/:id` 支持基础字段编辑。后端新增 `POST /api/bugs/:id/cancel` 和 `DELETE /api/bugs/:id`，禁止删除 `PROCESSING`，删除时会级联删除运行记录并清理 `/tmp/autofix/{bugId}` 本地工作区。详情页默认隐藏 Mock/模拟失败调试入口，只保留“开始自动修复”主按钮并默认调用真实 `CODEX` Runner；`VITE_ENABLE_MOCK_AGENT=true` 时才展示 Mock 成功/失败入口。列表页已精简为缺陷标题、状态、验收状态和创建时间，操作栏改为 SVG 图标按钮避免换行；新建 Bug 入口仅保留在 Bug 列表页顶部，移除 Header 和侧边栏重复入口；顶部 Header 已固定，Bug 列表支持点击整行进入详情，仅保留删除 SVG 图标操作；列表删除后本地移除当前行，不重新拉取列表，避免滚动位置回到顶部；成功/错误提示改为窗口顶部居中的 Toast 队列，2 秒自动消失，最多同时展示 3 条；详情页右侧栏增加宽度约束，并新增全局 `BaseModal` 弹窗组件，Agent 执行记录点击后在弹窗中查看完整日志；详情页操作按钮已收口为固定宽度操作面板，长链接、仓库地址和日志使用截断或滚动，避免按钮和长文本引发布局变化。当前删除会清理数据库记录、级联 AgentRun 和 `/tmp/autofix/{bugId}` 工作区；后续 Phase 12/13 引入预览部署后，需要在删除流程中同步清理该 Bug 的部署目录和访问记录。已通过 `pnpm build` 验证。

### 背景

Phase 10 已经把产品语义调整为“测试验收闭环”，但当前前端仍暴露了 Mock Agent、模拟失败等开发调试入口，并且缺少 Bug 编辑、删除/取消等基础管理能力。进入 Phase 11 之前，需要先把页面从“开发调试台”收口成“测试可使用的平台”。

### 目标

完善 Bug 基础管理能力，隐藏默认调试入口，让测试和日常用户只看到清晰的主流程：提交 Bug、开始自动修复、查看交付信息、测试验收。

### 任务

1. 前端增加 Bug 编辑入口，复用创建表单或抽取 `BugForm` 组件。
2. 接入已有 `PATCH /api/bugs/:id`，支持编辑标题、描述、复现步骤、期望结果、实际结果、环境、项目、仓库、分支和最大重试次数。
3. 增加删除或关闭能力；MVP 中关闭表示将 Bug 标记为 `CANCELED` 并保留记录。
4. 后端如选择取消：新增 `POST /api/bugs/:id/cancel`，将状态更新为 `CANCELED`。
5. 如同时提供硬删除：新增 `DELETE /api/bugs/:id`，禁止删除 `PROCESSING`，并明确会级联删除 `AgentRun`。
6. 默认隐藏 `Mock Agent` 和“模拟失败”按钮。
7. 前端只保留一个主按钮：`开始自动修复`，默认调用真实 `CODEX` Runner。
8. 增加开发调试开关，例如 `VITE_ENABLE_MOCK_AGENT=true` 时才显示 Mock/模拟失败入口。
9. 调整按钮显示规则：`PENDING`、`FAILED`、`qaStatus=REJECTED` 时可开始自动修复；`PROCESSING` 时锁定编辑/取消。
10. 列表页或详情页展示取消状态，取消后的 Bug 不再允许触发 Agent。

### 验收标准

- 用户可以编辑未处理或失败状态的 Bug。
- 用户可以关闭非 `PROCESSING` 状态的 Bug。
- 默认页面不再展示 Mock Agent 和模拟失败按钮。
- 默认主按钮 `开始自动修复` 走真实 Codex Runner。
- 开发模式开启 `VITE_ENABLE_MOCK_AGENT=true` 后，才显示 Mock/模拟失败调试入口。
- `PROCESSING` 状态下不能编辑、取消或删除。
- 构建通过，既有 Agent、QA 验收和日志流程不受影响。

### 可合并产物

- 页面从开发调试状态收口为测试可用状态。
- Bug 基础管理能力补齐。
- 为 Phase 11 的验收链接流程提供更干净的产品界面。

## 14. Phase 11：手动预览链接与验收闭环

**当前进度：已完成。**

完成时间：2026-05-23。

完成说明：已新增 `PATCH /api/bugs/:id/preview-url` 支持手动填写/更新测试验收链接；前端详情页在交付信息中突出展示 `previewUrl`，无链接时显示“等待填写验收链接”，并支持保存/更新链接。QA 验收不通过反馈会保存为 `qaFeedback`，再次触发 Agent 时会追加进 Prompt 的“上一轮测试反馈”区域。已通过 `pnpm build` 验证。

### 目标

在暂不接自动部署系统的情况下，先用“手动填写预览链接”的方式跑通测试验收闭环。

这是最小可落地方案，可以先验证产品流程是否真的减少研发/测试沟通。

### 任务

1. 增加 `previewUrl` 字段保存测试验收入口。
2. 在 Bug 详情页提供“填写/更新验收链接”的入口。
3. 支持 Agent 修复成功后，运营者或研发手动填入部署好的测试地址。
4. 前端详情页突出展示 `previewUrl`，测试可以一键打开验收。
5. 测试点击“验收通过”后，Bug 进入已解决状态。
6. 测试点击“验收不通过”后，填写失败原因，并允许带着反馈再次触发 Agent。
7. 再次触发 Agent 时，将上一轮测试验收反馈追加进 Prompt。

### 验收标准

- Agent 修复成功后，平台可以展示“等待填写验收链接”或“等待测试验收”。
- 手动填写 `previewUrl` 后，测试可以从详情页直接打开环境。
- 测试验收通过后，Bug 完成闭环。
- 测试验收不通过后，反馈会保存，并能作为下一轮 Agent 修复上下文。
- 不依赖自动部署系统也能完成端到端演示。

### 可合并产物

- 第一个真正面向测试验收的 MVP 闭环。
- 可以用手动部署地址演示完整流程。

## 15. Phase 12：前端静态预览配置与部署服务

**当前进度：已完成。**

完成时间：2026-05-23。

完成说明：已扩展项目配置 `preview`，支持 `MANUAL` 与 `STATIC_NGINX`；新增 `PreviewDeploymentService`，支持 `{previewId}`、`{branchName}`、`{commitSha}` 变量替换，执行构建命令、校验 `distDir`、复制静态产物到 `{deployRoot}/{previewId}`，并生成 `{publicBaseUrl}/{previewId}/`。Codex 修复验证和分支交付成功后会自动尝试部署静态预览，并将成功生成的 `previewUrl` 写回 Bug；部署失败只写入日志，不阻塞人工补填链接。删除 Bug 时会根据项目预览配置清理对应静态预览目录，并继续清理 `/tmp/autofix/{bugId}` 工作区。已通过 `pnpm build` 验证。

### 范围说明

MVP 阶段只考虑前端项目，优先支持 Vue/React/Vite/Webpack 等可以构建出静态产物的项目。后端服务、底层库、Docker 临时环境暂不纳入当前 MVP。

### 目标

实现服务器本地静态预览能力：Agent 修复完成后，在服务器执行前端构建，把构建产物部署到 Nginx 静态目录，并生成测试可点击的 `previewUrl`。

### 推荐预览结构

```text
/var/www/autofix-previews/
  previews/
    {previewId}/
      index.html
      assets/
```

对应访问地址：

```text
https://preview.your-domain.com/previews/{previewId}/
```

### 项目配置建议

在 `projects.json` 中增加前端静态预览配置：

```json
{
  "projectKey": "web-demo",
  "repoUrl": "git@github.com:org/web-demo.git",
  "defaultBranch": "main",
  "validationCommands": ["pnpm build"],
  "preview": {
    "provider": "STATIC_NGINX",
    "buildCommand": "pnpm build -- --base=/previews/{previewId}/",
    "distDir": "dist",
    "deployRoot": "/var/www/autofix-previews/previews",
    "publicBaseUrl": "https://preview.your-domain.com/previews"
  }
}
```

### 任务

1. 定义 `PreviewDeploymentService`，只实现 `STATIC_NGINX` 和 `MANUAL` 两种模式。
2. 定义 `previewId` 生成规则，例如 `{bugId短码}-{runId短码}`。
3. 支持构建命令变量替换：`{previewId}`、`{branchName}`、`{commitSha}`。
4. 在工作区执行 `preview.buildCommand`。
5. 校验 `preview.distDir` 是否存在。
6. 将 `distDir` 内容复制到 `{deployRoot}/{previewId}`。
7. 生成 `previewUrl = {publicBaseUrl}/{previewId}/`。
8. 将部署日志写入 `AgentRun.logs`。
9. 部署失败时进入“预览部署失败/可人工补填链接”的状态。
10. 保留 Phase 11 的手动 `previewUrl` 作为兜底。
11. 实现预览部署产物清理接口，确保删除 Bug 时同步删除对应 `{deployRoot}/{previewId}` 目录。

### 验收标准

- 前端项目修复成功后，可以自动构建静态产物。
- 构建产物会被复制到独立预览目录，不覆盖其他 Bug 的预览。
- 平台可以生成可点击的 `previewUrl`。
- 构建或复制失败时，错误日志清楚展示，且允许人工补填验收链接。
- 不引入后端临时服务、Docker 环境或第三方部署平台依赖。
- 删除 Bug 后，对应预览部署目录也会被清理，不遗留无主静态产物。

### 可合并产物

- 前端静态预览部署基础能力完成。
- 测试验收链接可以由系统自动生成。

## 16. Phase 13：AI 预览适配器与受控静态发布

**当前进度：已完成。**

完成时间：2026-05-23。

### 目标

将 Phase 12 中固定 `buildCommand + distDir` 的部署方式升级为“AI 负责项目适配，平台负责安全发布”。AI 根据项目配置和仓库内容判断构建方式、静态产物目录和 base path，输出标准 manifest；平台只根据 manifest 做目录校验、静态文件复制和 `previewUrl` 写回。

核心原则：AI 可以分析和构建前端项目，但不直接操作 Nginx、不直接决定服务器部署根目录、不绕过平台的安全发布流程。

### 职责边界

- AI 负责：识别项目类型、选择构建命令、处理 base path、定位静态产物目录、输出 manifest。
- 平台负责：准备 `previewId`、约束部署配置、校验产物目录、复制静态文件、生成验收链接、清理预览产物、更新 Bug 状态。
- 项目配置负责：提供部署目标、公开访问前缀、候选构建命令、候选产物目录、是否允许 AI 修改构建配置等边界条件。

### 项目配置建议

在 `projects.json` 中新增或扩展 AI 静态预览配置：

```json
{
  "projectKey": "web-demo",
  "repoUrl": "git@github.com:org/web-demo.git",
  "defaultBranch": "main",
  "validationCommands": ["pnpm build"],
  "preview": {
    "provider": "AI_STATIC",
    "buildCommandHint": "pnpm build",
    "basePath": "/previews/{previewId}/",
    "deployRoot": "/var/www/autofix-previews/previews",
    "publicBaseUrl": "https://preview.your-domain.com/previews",
    "artifactCandidates": [
      "dist",
      "build",
      "out",
      ".output/public",
      "apps/web/dist"
    ],
    "allowModifyBuildConfig": false
  }
}
```

说明：

- `provider = AI_STATIC` 表示构建和产物定位由 Codex CLI 完成适配。
- `deployRoot` 和 `publicBaseUrl` 仍由平台配置控制，AI 不允许自行决定。
- `artifactCandidates` 是提示和兜底，不要求平台硬编码所有前端框架。
- `allowModifyBuildConfig = false` 时，AI 应优先通过 CLI 参数或环境变量设置 base path，不直接修改 `vite.config.ts`、`next.config.js` 等构建配置文件。

### AI Manifest 规范

AI 适配完成后必须输出一个可解析的 JSON manifest，例如：

```json
{
  "success": true,
  "projectType": "vite",
  "buildCommand": "pnpm build -- --base=/previews/abc12345-def67890/",
  "artifactDir": "dist",
  "entryFile": "dist/index.html",
  "basePath": "/previews/abc12345-def67890/",
  "notes": "Vite 项目，通过构建参数设置 base path"
}
```

失败时也必须输出结构化信息：

```json
{
  "success": false,
  "reason": "未找到可用的静态构建脚本或构建失败",
  "triedCommands": ["pnpm build", "npm run build"],
  "notes": "需要人工补填 previewUrl 或补充项目配置"
}
```

### 任务

1. 扩展 `PreviewConfig`，支持 `AI_STATIC` provider。
2. 新增 `PreviewAdapterService` 或等价模块，专门调用 Codex CLI 完成预览适配。
3. 为 AI 适配器准备独立 Prompt，明确只做构建适配和产物定位，不做业务修复。
4. 将 `previewId`、`basePath`、`artifactCandidates`、`buildCommandHint`、`allowModifyBuildConfig` 注入 Prompt。
5. 要求 Codex CLI 通过标准 manifest 文件输出结果，而不是只依赖自然语言日志。
6. 平台解析 manifest，并校验 `artifactDir` 必须位于当前 workspace 内。
7. 平台校验 `artifactDir/index.html` 存在，避免误发布普通目录。
8. 平台将产物复制到 `{deployRoot}/{previewId}`，生成 `{publicBaseUrl}/{previewId}/`。
9. 适配或发布失败时，写入清晰日志，但保留 Phase 11 的人工补填 `previewUrl` 兜底。
10. 新一轮 Agent 开始时清空旧 `previewUrl`，避免测试误点上一轮验收链接。
11. 清理逻辑支持删除当前 Bug 的预览产物，后续可继续增强为按 `bugId` 前缀清理历史预览。

### 完成说明

已扩展 `PreviewConfig` 支持 `AI_STATIC`，新增 `PreviewAdapterService` 通过独立 Codex CLI Prompt 执行预览适配，并要求输出 `.autofix-preview-manifest.json`。`PreviewDeploymentService` 已接入 AI manifest 解析、workspace 内路径校验、`index.html` 校验、受控复制到 `{deployRoot}/{previewId}` 与 `previewUrl` 生成；删除 Bug 时支持清理 `STATIC_NGINX` 和 `AI_STATIC` 产物。新一轮 Agent 启动会清空旧 `previewUrl`，避免测试误点旧验收环境。`projects.json` 已增加 `ai-static-preview-demo` 示例配置。

### 验收标准

- 至少支持一个 Vite/Vue 或 React 演示项目通过 AI 自动识别构建产物目录。
- 当产物目录不是 `dist` 时，可以通过 AI manifest 正确发布。
- `artifactDir` 必须经过平台校验，不能越权发布 workspace 外目录。
- `deployRoot` 和 `publicBaseUrl` 只能来自项目配置，不能由 AI 输出覆盖。
- 预览部署失败不影响修复分支交付，测试仍可人工补填验收链接。
- AgentRun 日志能清楚展示 AI 适配的构建命令、产物目录和失败原因。

### 可合并产物

- 前端预览部署从“固定 distDir”升级为“AI 适配 + 平台受控发布”。
- 不同前端项目结构具备更好的兼容性。

## 17. Phase 14：Nginx 静态预览联调与验收闭环

**当前进度：已完成。**

完成时间：2026-05-23。

完成说明：已新增 `pnpm preview:server` 本地静态预览服务，默认服务 `/tmp/autofix-previews`，支持 `/previews/{previewId}/` 目录访问、SPA fallback 和 `no-store` 缓存控制，用于模拟后续 Nginx 静态预览。README 已补充本地联调命令、Nginx 示例和常见访问失败排查。已用真实生成的 `previewUrl` 验证可返回 200 并展示 Agent 修复后的页面内容。

### 目标

完成服务器 Nginx 静态预览联调，让测试可以真正点击 `previewUrl` 验收 Agent 修复结果。

### 前置条件

服务器需要准备一个静态预览域名或路径，例如：

```text
https://preview.your-domain.com/previews/{previewId}/
```

Nginx 示例：

```nginx
server {
  listen 80;
  server_name preview.your-domain.com;

  root /var/www/autofix-previews;

  location ~ ^/previews/([^/]+)(/.*)?$ {
    try_files $uri $uri/ /previews/$1/index.html;
  }
}
```

实际 Nginx 配置可根据服务器路径调整，但必须保证每个 `{previewId}` 目录可以独立访问。

### 任务

1. 准备服务器预览目录，例如 `/var/www/autofix-previews/previews`。
2. 配置 Nginx 访问域名和静态目录。
3. 确认 Agent 进程有权限写入预览目录。
4. 用一个真实前端演示项目验证 AI manifest 中的 `basePath` 和 `artifactDir` 正确。
5. Agent 修复、验证、提交分支后自动执行 AI 预览适配和受控静态发布。
6. 部署成功后自动写入 `Bug.previewUrl`。
7. 前端详情页突出展示“测试验收链接”。
8. 测试点击链接验收后，可以选择“验收通过”或“验收不通过”。
9. 验收不通过时，反馈进入下一轮 Agent Prompt。
10. 增加旧预览目录清理说明，暂时可以手动清理。

### 验收标准

- 至少一个前端演示项目可以自动生成真实可打开的预览链接。
- 预览链接中的静态资源路径正确，不出现 `/assets` 串到其他预览的问题。
- 平台最终发布的目录来自 AI manifest，但部署根目录和公开 URL 必须来自项目配置。
- 测试无需拉代码、切分支或本地启动项目。
- 验收通过后 Bug 完成闭环。
- 验收不通过后可以保存反馈并重新触发 Agent。
- 预览部署失败时仍可以人工补填 `previewUrl` 继续流程。

### 可合并产物

- 前端项目的“自动修复 + 自动生成验收链接 + 测试验收”闭环完成。
- MVP 核心价值可以演示：减少研发/测试沟通。

## 18. Phase 14.1：验收通过后的自动合并与清理

**当前进度：已完成。**

完成时间：2026-05-23。

完成说明：已新增 `MergeDeliveryService`，`POST /api/bugs/:id/qa/accept` 会基于当前 Bug 的 `branchName`、`targetBranch` 和最近一次成功 `AgentRun.workspacePath` 执行最终交付：`git fetch origin`、切换并快进同步目标分支、非交互 merge 修复分支、push 目标分支、尝试删除远端修复分支，并在成功后尽力清理 `/tmp/autofix/{bugId}` 工作区。合并、pull 或 push 失败会拒绝验收通过并保留 `PENDING_QA`；远端修复分支删除失败或本地工作区清理失败只记录日志，不阻断已完成的验收通过，避免代码已交付但平台状态未闭环。失败原因通过接口错误和 AgentRun 日志暴露给前端。已用本地 bare git 仓库验证合并、push 和远端修复分支删除流程。

### 背景

Phase 14 已经让测试可以直接打开 `previewUrl` 验收 Agent 修复结果，但当前“验收通过”只更新数据库状态，并不会把修复分支合并回目标分支。这会导致代码仍停留在 `fix/agent-bug-*` 分支，目标分支没有真正获得修复，工作区和临时分支也会继续残留。

因此在 MVP 收口前，需要补齐最后一段交付闭环：测试点击“验收通过”后，平台自动完成代码合并、远端分支清理和本地工作区清理。

### 目标

将 QA 验收通过从单纯的状态更新升级为最终交付动作：

```text
PENDING_QA
  -> 测试点击验收通过
  -> 合并 fix/agent-bug-* 到 targetBranch
  -> push targetBranch
  -> 删除远端修复分支
  -> 清理 /tmp/autofix/{bugId}
  -> RESOLVED / ACCEPTED
```

### 任务

1. 新增 `MergeDeliveryService` 或等价模块，负责验收通过后的 Git 合并与清理。
2. `POST /api/bugs/:id/qa/accept` 不再直接更新为 `RESOLVED/ACCEPTED`，而是先执行最终交付流程。
3. 根据 Bug 的 `targetBranch`、`branchName` 和最近一次成功 `AgentRun.workspacePath` 执行 Git 操作。
4. 合并前执行 `git fetch origin`，确保目标分支和修复分支信息是最新的。
5. 切换到目标分支并同步远端，例如 `git checkout targetBranch`、`git pull --ff-only origin targetBranch`。
6. 将修复分支合并到目标分支，优先使用非交互方式，例如 `git merge --no-ff branchName -m "merge: ..."`。
7. 合并成功后执行 `git push origin targetBranch`。
8. 推送成功后删除远端修复分支，例如 `git push origin --delete branchName`；删除失败不应回滚已合并结果，但必须记录日志。
9. 合并和 push 成功后，将 Bug 更新为 `RESOLVED/ACCEPTED`，并清空 `qaFeedback`。
10. 合并失败、冲突、pull 失败或 push 失败时，不允许标记验收通过，应保留或恢复为 `PENDING_QA`，并展示失败原因。
11. 成功闭环后尽力清理 `/tmp/autofix/{bugId}` 工作区；清理失败只记录日志，不阻断 `RESOLVED/ACCEPTED`。预览目录是否清理保持可配置，MVP 可暂时保留，方便测试回看验收页面。
12. 在 AgentRun 或 Bug 详情日志中记录最终交付动作，包括目标分支、修复分支、merge 结果、push 结果和清理结果。

### 安全约束

- 只允许合并当前 Bug 记录里的 `branchName` 到当前 Bug 记录里的 `targetBranch`，禁止前端传入任意分支名覆盖。
- 如果 `branchName`、`targetBranch`、`workspacePath` 或成功运行记录缺失，应拒绝验收通过并提示需要人工介入。
- 如果目标分支是受保护分支且服务器账号没有 push 权限，应明确提示权限问题，不要吞掉错误。
- 合并失败时不能删除修复分支，方便研发人工排查。
- 不使用 `git reset --hard` 修改远端目标分支，不做 force push。

### 验收标准

- 测试点击“验收通过”后，修复提交可以出现在目标分支。
- 验收通过成功后，远端修复分支被删除或至少记录删除失败原因。
- 验收通过成功后，`/tmp/autofix/{bugId}` 工作区被清理。
- 合并冲突或 push 失败时，Bug 不会被错误标记为 `RESOLVED/ACCEPTED`。
- 前端能看到最终交付失败原因，并可转人工处理。
- 使用本地 bare git 仓库完成一次自动合并验证，不依赖真实 GitHub 权限。

### 可合并产物

- 测试验收通过后，代码真正进入目标分支。
- 修复分支和临时工作区完成自动清理。
- MVP 从“验收状态闭环”升级为“代码交付闭环”。

## 19. Phase 14.2：Git 冲突的 AI 自动修复

**当前进度：已完成。**

完成时间：2026-05-23。

完成说明：已新增 `MergeConflictFixService`，`MergeDeliveryService` 在 `git merge` 失败后会检测未合并冲突文件；若存在可自动处理的文本冲突，则收集 `git status --short`、combined diff 和冲突文件内容，调用 Codex CLI 进行最多 `MERGE_CONFLICT_FIX_MAX_ATTEMPTS` 次冲突修复。AI 只允许处理冲突文件，不允许提交、push 或删除分支；平台会在冲突标记清除后执行 `git add`、项目验证命令和 merge commit，然后继续 push 目标分支、删除远端修复分支和清理工作区。锁文件、二进制文件和所有 `.env*` 敏感文件冲突会直接转人工；AI 修复后会对非冲突文件做快照对比，发现冲突范围外文件被修改时终止自动修复。已通过 `pnpm build` 验证编译链路。

### 背景

在 Phase 14.1 的自动合并流程中，如果修复分支和目标分支同时修改了同一片代码，`git merge` 可能会产生冲突。对于这类冲突，完全交给系统人工处理会削弱自动化价值；但如果完全让系统盲目重试，也容易进入死循环或引入错误合并。

因此在 MVP 的自动交付链路中，应该增加一个“冲突后调用 AI 修复”的子流程：系统负责检测冲突、收集上下文、限定修改范围；AI 负责分析冲突并修改冲突文件；系统负责再次验证、提交和继续合并。

### 目标

当 `git merge` 失败并出现冲突时，平台不要直接终止整个验收流程，而是自动进入冲突修复循环：

```text
git merge 失败
  -> 收集冲突文件与上下文
  -> 调用 Codex CLI 修复冲突
  -> git add / 继续合并
  -> build / test
  -> 成功则完成验收，失败则重试或转人工
```

### 任务

1. 新增 `MergeConflictFixService` 或等价模块，专门处理合并冲突后的 AI 修复流程。
2. 在 `MergeDeliveryService` 中捕获 `git merge` 返回的冲突状态，不立即失败，而是进入冲突修复子流程。
3. 收集冲突文件列表、`git status --short`、冲突标记内容和相关 diff 作为 AI 上下文。
4. 生成专门的冲突修复 Prompt，明确只允许修改当前冲突文件，不允许引入新功能或重构无关代码。
5. 允许 AI 读取目标分支版本、修复分支版本和当前冲突版本的差异，以判断应该保留哪些变更。
6. AI 修复后再次执行 `git add`、`git merge --continue` 或等价提交动作。
7. 冲突修复后继续执行构建/验证命令，确保最终交付结果可运行。
8. 如果 AI 修复后仍然冲突，允许最多重试固定次数，例如 2 到 3 次；超过次数后转人工。
9. 冲突修复过程中必须持续写入 AgentRun 日志，便于前端查看每一次尝试和失败原因。
10. 只允许对代码文件启用 AI 冲突修复；二进制文件、锁文件、明显不可语义合并的配置文件默认转人工。
11. 若 AI 冲突修复失败，必须保留当前工作区或恢复到可分析状态，不允许直接把 Bug 标记为 `RESOLVED/ACCEPTED`。

### 安全约束

- AI 只能修改冲突文件和与冲突直接相关的文件，不能顺手重构无关模块。
- 不允许 AI 直接 push 或删除分支；这些仍由平台在冲突修复成功后执行。
- 如果冲突修复涉及敏感文件、二进制文件或锁文件，应立即终止 AI 自动修复并转人工。
- 每次 AI 修复后都必须重新跑验证，不能只看 diff 通过。
- 冲突修复必须有最大重试次数，防止无限循环。

### 验收标准

- 代码在目标分支和修复分支都改到同一位置时，平台可以自动进入冲突修复流程。
- AI 能读取冲突文件并生成可应用的修改。
- 冲突修复后可以继续完成合并、push、删除远端修复分支和清理工作区。
- 超过重试次数后会转人工处理，而不是无限卡住。
- 前端可以看到冲突文件、AI 修复过程和最终是否成功。

### 可合并产物

- 自动合并链路具备冲突自愈能力。
- MVP 更适合处理中小型前端项目的常见 merge 冲突。

## 20. Phase 15：MVP 收口与演示用例

**当前进度：已完成。**

完成时间：2026-05-23。

完成说明：已补齐 MVP 收口交付：扩展 `apps/server/.env.example`，新增 `pnpm demo:repo` 演示仓库脚本，新增 `docs/demo-guide.md` 端到端演示指南、`docs/troubleshooting.md` 常见失败排查和 `docs/prompt-template.md` 默认 Prompt 模板说明；README 已更新快速启动、演示入口和 Phase 15 交付内容。后端新增基础日志脱敏工具，AgentRun 日志与命令错误会隐藏常见 token、secret、password、Bearer token 和 URL basic auth。已通过演示仓库脚本、构建、Prisma validate 和 diff 检查验证。

### 目标

修补 MVP 的体验、文档和演示流程，确保可以稳定演示“测试提交问题 -> Agent 修复 -> 生成验收链接 -> 测试验收”的完整闭环。

### 任务

1. 增加 README 快速启动说明。
2. 增加 `.env.example`。
3. 增加一个测试仓库或演示仓库配置说明。
4. 增加常见失败原因说明。
5. 整理默认 Prompt 模板。
6. 检查日志脱敏逻辑。
7. 增加工作区清理说明，明确 `/tmp/autofix` 的保留和手动清理方式。
8. 准备一个可稳定演示的 Bug 样例。
9. 完成一次端到端演示：提交 Bug、Agent 修复、验证、推送修复分支、生成或填写验收链接、测试验收通过、自动合并到目标分支并清理工作区；如遇冲突可自动调用 AI 修复。

### 验收标准

- 新人可以按照 README 启动平台。
- 可以从提交 Bug 一路走到测试验收通过，并确认修复提交已进入目标分支；遇到冲突时可自动进入 AI 修复流程。
- 验收失败路径也可以被清楚展示，并能重新触发 Agent。
- 敏感配置不会出现在仓库中。
- 平台界面能清楚区分 Review 链接和测试验收链接。

### 可合并产物

- 面向测试验收的 MVP 版本完成。
- 后续可以进入增强阶段。

## 21. 推荐执行顺序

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
| 10 | Phase 9 | 是 | 修复分支交付 |
| 11 | Phase 10 | 是 | 测试验收模型 |
| 12 | Phase 10.1 | 是 | 基础管理与调试收口 |
| 13 | Phase 11 | 是 | 手动验收链接闭环 |
| 14 | Phase 12 | 是 | 前端静态预览部署 |
| 15 | Phase 13 | 是 | AI 预览适配与受控发布 |
| 16 | Phase 14 | 是 | Nginx 预览验收闭环 |
| 17 | Phase 14.1 | 是 | 验收通过后自动合并与清理 |
| 18 | Phase 14.2 | 是 | Git 冲突的 AI 自动修复 |
| 19 | Phase 15 | 是 | MVP 收口 |

## 22. 每个 Phase 的交付模板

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

## 20. MVP 后增强方向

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
10. GitHub/GitLab API 自动创建真实 PR，并把真实 `/pull/:id` 或 Merge Request URL 写入 `reviewUrl`。
11. 后续如需覆盖后端或全栈项目，再评估 Docker 临时验收环境；当前 MVP 不纳入。
