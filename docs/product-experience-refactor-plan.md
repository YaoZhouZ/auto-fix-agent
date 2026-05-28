# AutoFix Agent

AutoFix Agent 是一个轻量级自动化缺陷修复平台。平台收集测试反馈的 Bug，编排提示词并调度 OpenAI Codex CLI 修改目标仓库代码，后续会接入验证命令和 Pull Request 创建流程。

当前代码进入产品体验改造 PX-6：失败人工处理与可观测性阶段，已新增结构化失败原因、人工处理、失败原因筛选和带阶段耗时的 AgentRun 日志。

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

首次启动会自动初始化默认管理员：

```text
用户名：admin
密码：admin123456
```

可在 `apps/server/.env` 中通过 `DEFAULT_ADMIN_USERNAME`、`DEFAULT_ADMIN_PASSWORD` 和 `AUTH_SESSION_SECRET` 调整。生产或共享环境必须修改默认密码和 session secret。

启动本地静态预览服务：

```bash
pnpm preview:server
```

一键创建演示仓库：

```bash
pnpm demo:repo
```

完整演示流程见 `docs/demo-guide.md`，常见失败排查见 `docs/troubleshooting.md`，Prompt 模板说明见 `docs/prompt-template.md`。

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

- 实现 `POST /api/bugs/:id/start-agent` 手动触发 Agent。
- 实现 `GET /api/bugs/:id/runs` 查询 AgentRun 历史记录。
- 后端异步执行 Agent Runner，不阻塞 HTTP 请求。
- Bug 状态从 `PENDING` 或 `FAILED` 进入 `PROCESSING`。
- Agent 成功后更新为 `PENDING_QA`，该状态在 UI 层展示为待验收。
- Agent 失败后更新为 `FAILED`，并保存错误信息。
- 前端详情页支持启动 Agent，并轮询展示执行日志。

## Phase 5 交付内容

- 实现 `GET /api/bugs/:id/events` SSE 事件接口。
- 增加 `AgentEventsService`，在 Agent 创建、日志追加、状态完成时广播事件。
- 前端详情页使用 `EventSource` 订阅执行事件。
- 移除 Phase 4 轮询刷新，任务完成后自动关闭 SSE 连接。
- 详情页继续通过历史 `AgentRun.logs` 支持刷新后查看日志。

## Phase 6 交付内容

- 增加早期项目配置服务，支持按 `projectKey` 读取仓库、默认分支和验证命令。
- 当前版本已改为从数据库维护项目配置，不再读取本地配置文件。
- Agent 启动时创建 `/tmp/autofix/{bugId}/{runId}/repo` 隔离工作区。
- 执行 `git clone`、`git checkout {targetBranch}` 和 `git checkout -B {fixBranch}`。
- 将实际仓库工作区路径保存到 `AgentRun.workspacePath`。
- clone 或 checkout 失败时更新 `AgentRun` 和 `Bug` 为 `FAILED`。

## Phase 7 交付内容

- 增加 `PromptBuilderService`，按 Bug 信息、项目配置和约束组装 Codex Prompt。
- 增加 `CodexExecRunnerService`，通过 `child_process.spawn` 调用 `codex exec`。
- 支持 `codex exec --cd {workspace} --full-auto --json --output-last-message {file} -`。
- 捕获 stdout JSONL、stderr、退出码和超时。
- 将 Codex 输出持续写入 `AgentRun.logs` 并通过 SSE 推送。
- 将 `--output-last-message` 内容保存到 `Bug.agentSummary`。
- 前端详情页增加“真实 Codex 执行”入口。
- 已移除模拟执行入口，统一使用真实 Codex 执行链路。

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
- 成功后将真实 PR/分支链接写入 `Bug.prUrl`，不再写 模拟 PR 链接。

## Phase 10 交付内容

- 扩展 `Bug` 数据模型，增加 `branchName`、`commitSha`、`reviewUrl`、`previewUrl`、`qaFeedback`。
- Agent 修复成功后写入交付字段并进入 `PENDING_QA`，不再把 PR 链接等同于最终解决。
- 后端新增 `POST /api/bugs/:id/qa/accept` 和 `POST /api/bugs/:id/qa/reject`。
- 验收通过只允许从 `PENDING_QA` 进入 `RESOLVED`，验收不通过后保存反馈并进入可重试的 `QA_REJECTED`。
- 前端详情页新增“交付信息”和“测试验收”区域，展示单一 Bug 状态、Review 链接、验收链接和反馈。

## Phase 10.1 交付内容

- 抽取 `BugForm` 组件，创建页和编辑页复用同一套字段模板。
- 新增编辑页，接入 `PATCH /api/bugs/:id`，支持待处理、失败或验收不通过状态修改 Bug 基础信息。
- 后端新增 `POST /api/bugs/:id/cancel` 和 `DELETE /api/bugs/:id`，禁止删除 `PROCESSING`，删除时会级联删除运行记录并清理 `/tmp/autofix/{bugId}` 本地工作区。
- 前端详情页默认只展示主按钮“开始自动修复”，默认调用真实 `CODEX` Runner。
- 已移除前端模拟成功/失败调试入口，启动自动修复统一调用真实 Codex Agent。
- 列表页仅保留缺陷标题、单一状态和必要处理人信息，项目/分支信息留待项目上下文中展示。
- 详情页操作区改为固定宽度操作面板，长链接和日志使用截断或滚动，避免按钮和长文本撑开布局。
- 列表操作栏改为 SVG 图标按钮，避免文字按钮导致列宽不足和换行。
- 新建 Bug 入口仅保留在 Bug 列表页顶部，避免 Header、侧边栏和列表重复出现入口。
- 顶部 Header 固定在页面顶部；Bug 列表点击整行进入详情，仅保留删除图标操作。
- Bug 列表删除后本地移除当前行，不重新拉取列表，避免滚动位置回到顶部。
- 成功/错误提示改为窗口顶部居中的 Toast 队列，2 秒自动消失，最多同时展示 3 条。
- 详情页右侧栏和 Agent 日志增加宽度约束，避免长日志撑出窗口导致横向滚动。
- 新增全局 `BaseModal` 弹窗组件，Agent 执行记录点击后在弹窗中查看完整日志。
- 后续 Phase 12/13 引入预览部署后，`DELETE /api/bugs/:id` 必须同步清理该 Bug 产生的部署目录和访问记录。

## Phase 11 交付内容

- 前端详情页在“交付信息”中展示 Agent 生成的 `previewUrl`，无链接时提示等待 Agent 生成验收链接。
- 验收链接只能由 Agent 预览部署流程生成，不再支持人工填写或更新。
- QA 验收不通过反馈会保存到 `qaFeedback`，再次触发 Agent 时会追加进 Prompt 的“上一轮测试反馈”。
- 验收通过后 Bug 进入 `RESOLVED`，验收不通过后进入可重试的 `QA_REJECTED`。

## Phase 12 交付内容

- 扩展项目配置 `preview`，支持静态预览部署模式。
- 新增 `PreviewDeploymentService`，支持构建命令变量替换、静态产物校验、复制到独立预览目录并生成 `previewUrl`。
- Codex 修复验证和分支交付成功后，会自动尝试静态预览部署；部署失败时不阻塞交付，但不会生成验收链接。
- 删除 Bug 时会根据项目预览配置清理对应静态预览目录，并继续清理 `/tmp/autofix/{bugId}` 工作区。
- 静态预览部署位置由后端环境变量控制，默认部署到 `/tmp/autofix-previews/previews`。

## Phase 13 交付内容

- 扩展 `PreviewConfig`，新增 `AI_STATIC` 预览 provider 与 `buildCommandHint`、`artifactCandidates`、`allowModifyBuildConfig` 配置；资源基础路径由平台自动生成。
- 新增 `PreviewAdapterService`，通过独立 Prompt 调用 Codex CLI 只做预览适配，并要求输出 `.autofix-preview-manifest.json`。
- `PreviewDeploymentService` 支持解析 AI manifest，校验 `artifactDir` 位于 workspace 内且包含 `index.html`，再复制到后端受控预览目录。
- 新一轮 Agent 启动会清空旧 `previewUrl`，避免测试误点上一轮验收链接。
- 删除 Bug 时 `STATIC_NGINX` 与 `AI_STATIC` 都会根据 `previewUrl` 清理对应预览目录。
- AI 静态预览同样使用后端受控预览目录，项目只维护构建提示和产物候选目录。

## Phase 14 交付内容

- 新增 `pnpm preview:server`，默认从 `/tmp/autofix-previews` 提供本地静态预览访问。
- 本地预览服务支持 `/previews/{previewId}/` 目录访问和 SPA fallback，便于模拟 Nginx 静态预览。
- 预览响应默认 `no-store`，减少重复验收时浏览器缓存干扰。
- README 增加本地预览联调步骤、Nginx 示例和常见访问失败排查。
- 已用真实生成的 `previewUrl` 验证本地静态访问链路。

## Phase 14.1 交付内容

- 新增 `MergeDeliveryService`，在 QA 验收通过时执行最终 Git 交付。
- `POST /api/bugs/:id/qa/accept` 会先合并 `branchName` 到 `targetBranch`，再更新为 `RESOLVED`。
- 合并前执行 `git fetch origin`、切换目标分支并 `git pull --ff-only origin {targetBranch}`。
- 合并成功后 push 目标分支，并尝试删除远端修复分支；删除失败会写入 AgentRun 日志但不回滚已合并结果。
- 成功闭环后尽力清理 `/tmp/autofix/{bugId}` 工作区；清理失败只记录日志，不阻断验收通过。
- 合并冲突、pull 失败或 push 失败时，不标记 `RESOLVED`，前端会展示失败原因供人工处理。

## Phase 14.2 交付内容

- 新增 `MergeConflictFixService`，专门处理最终交付阶段的 Git 合并冲突。
- 当 `git merge` 产生冲突时，系统自动收集冲突文件、`git status --short`、combined diff 和冲突文件内容。
- 调用 Codex CLI 只处理冲突文件，不允许 push、提交、删分支或顺手重构无关代码。
- AI 修复后由平台执行 `git add`、验证命令和 merge commit，然后继续 push 目标分支。
- 冲突修复最多重试 `MERGE_CONFLICT_FIX_MAX_ATTEMPTS` 次，默认 2 次；超过后转人工处理。
- 二进制文件、锁文件和所有 `.env*` 敏感文件冲突会拒绝 AI 自动修复。
- AI 修复后会校验非冲突文件快照，若冲突范围外文件被修改则终止自动修复并转人工。

## Phase 15 交付内容

- 扩展 `apps/server/.env.example`，补充服务端口、Codex 超时、冲突修复次数和预览服务配置。
- 新增 `pnpm demo:repo`，可创建稳定的本地静态站点演示仓库并输出 Bug 创建 payload。
- 新增 `docs/demo-guide.md`，覆盖提交 Bug、自动修复、预览验收、验收通过自动合并和冲突修复演示。
- 新增 `docs/troubleshooting.md`，整理 Codex、Git、预览、合并、工作区清理等常见失败原因。
- 新增 `docs/prompt-template.md`，说明默认修复 Prompt、预览适配 Prompt 和冲突修复 Prompt 的边界。
- 新增基础日志脱敏，AgentRun 日志和命令错误会隐藏常见 token、secret、password、Bearer token 和 URL basic auth。

## PX-0 交付内容

- 新增 `User` 数据模型和 `UserRole`，支持 `ADMIN`、`TESTER`、`DEVELOPER`。
- 新增用户名/密码登录，使用 PBKDF2 保存密码哈希，不在数据库保存明文密码。
- 新增 HMAC Bearer token 鉴权，提供 `POST /api/auth/login`、`POST /api/auth/logout`、`GET /api/auth/me`。
- 新增默认管理员初始化，首次启动无用户时创建 `admin / admin123456`。
- 新增管理员用户 API：`GET /api/users`、`POST /api/users`，用于后续创建用户。
- Bug 工作台接口已要求登录访问，SSE 事件订阅支持通过 token 鉴权。
- 前端新增 Vue Router 路由表，提供 `#/login`、`#/dashboard`、`#/bugs`、`#/bugs/new`、`#/bugs/:id`、`#/bugs/:id/edit`，登录成功后统一进入工作台。
- 前端新增登录页、本地登录态保存、请求自动携带 Authorization、路由级登录保护、顶部当前用户展示和退出登录。
- 新增用户管理页面 `#/users`，仅系统管理员可访问，支持查看、搜索、按角色/状态筛选、启停用用户、重置密码和软删除用户；新增/编辑用户统一走 `#/users/new` 与 `#/users/:id/edit` 独立表单页；软删除后后端用户列表不再返回该用户，入口位于顶部 Header 的“项目”旁。

## PX-0.5 交付内容

- Bug 数据模型新增 `reporterId`、`assigneeId`，并关联到 `User` 的报告与经办关系。
- 创建 Bug 时自动记录当前登录用户为报告人，历史数据兼容为空。
- `GET /api/bugs` 支持 `scope=REPORTED_BY_ME|ASSIGNED_TO_ME|PENDING_QA_ME` 个人视图筛选。
- 新增 `PATCH /api/bugs/:id/assignee`，管理员可指派或清空经办人。
- 前端列表增加“全部 / 我报告的 / 指派给我的 / 待我验收”筛选，并展示报告人、经办人摘要。
- 前端详情页展示报告人和经办人，管理员可直接修改经办人。

## PX-1 交付内容

- 新增 `Project` 数据模型，维护 `projectKey`、项目名称、仓库地址、验证命令和预览配置。
- 新增项目管理 API：`GET /api/projects`、`GET /api/projects/:projectKey`、`POST /api/projects`、`PATCH /api/projects/:projectKey`、`DELETE /api/projects/:projectKey`。
- 项目运行时配置统一从数据库读取，不再读取本地项目配置文件。
- 前端新增 `#/projects`、`#/projects/new`、`#/projects/:projectKey`、`#/projects/:projectKey/edit` 项目管理页面。
- Bug 表单支持从已创建项目中选择版本，并由版本决定目标分支。
- 项目详情页支持删除项目；存在修复中 Bug 时禁止删除，删除成功会同步删除项目版本、Bug、AgentRun、工作区和预览产物。
- 项目卡片点击进入 `#/bugs?projectKey=...`，Bug 列表会显示当前项目与当前版本，并通过版本下拉切换不同版本下的 Bug。
- 从项目/版本上下文提交新 Bug 时会自动带入所属项目和项目版本，避免测试人员重复选择。
- 新建 Bug 支持设置经办人，并抽取公共用户头像组件，在 Header、列表、详情和版本看板保持一致展示。
- 抽取全局 `BaseButton` 组件，核心业务页面主操作按钮统一通过 variant 切换样式，便于后续整体调整。
- 抽取全局 `BreadcrumbHeader` 组件，项目、Bug 页面标题统一为“项目管理”起始的面包屑；Bug 列表支持在面包屑中切换当前版本。
- 抽取全局 `BaseSelect` 组件，项目/版本/筛选/经办人下拉统一为轻量文本式样式，并通过右侧箭头表达可下拉。
- Bug 列表从表格改为三列看板布局，按“待办 / 处理中 / 完成”聚合状态展示卡片，并支持拖拽到业务泳道更新状态。待办列展示待处理、待验收、验收不通过和修复失败，其中投放块仅保留“待处理 / 待验收”；处理中支持人工拖入，并通过 `manualProcessing` 持久标记该 Bug 已人工处理；拖拽时可投放列会变成高亮虚线投放区域，完成列拆分为“已解决 / 已取消”两个状态投放块，完成卡片也可拖回待办或处理中；拖拽改状态接口限制为管理员或当前经办人；一旦 Bug 被标记人工处理，后续无论状态如何都不再展示 AI 修复阶段进度和测试验收动作，也禁止再次启动 Agent。

## PX-2 交付内容

- 新增 `ProjectVersion` 数据模型和 `ProjectVersionStatus`，版本归属于具体项目。
- Bug 新增 `projectVersionId`，新建 Bug 可绑定项目版本。
- 新增项目版本 API：`GET /api/projects/:projectKey/versions`、`GET /api/projects/:projectKey/versions/active`、`POST /api/projects/:projectKey/versions`、`PATCH /api/projects/:projectKey/versions/:versionId`、`DELETE /api/projects/:projectKey/versions/:versionId`。
- Bug 创建时通过 `projectVersionId` 自动解析项目仓库、版本目标分支、验证命令和预览配置。
- 前端项目详情页展示版本列表，版本新增和编辑统一进入独立的 `new/edit` 表单页，Bug 表单支持选择项目版本并自动带出目标分支。
- 项目详情中的版本列表仅展示版本名称、目标分支、说明和操作，不再展示状态、统计和归档操作；版本支持图标删除，但项目必须至少保留一个版本。

## PX-3 交付内容

- 新增项目看板接口 `GET /api/projects/:projectKey/board`，返回项目基础信息、项目级 Bug 统计和版本列表。
- 项目详情页展示总 Bug、待修复、修复中、待验收、失败和已完成等统计指标。
- 项目版本统计不再平铺在项目详情版本列表中，版本行点击后直接进入对应项目和版本的 Bug 看板。
- 左侧导航新增项目看板列表和“我的待验收”快捷入口，降低多项目场景下的定位成本。

## PX-4 交付内容

- Bug 表单重构为“选择项目与版本 -> 填写缺陷内容”的测试反馈流程。
- 普通测试人员不再需要填写 `repoUrl`、`projectKey`、`targetBranch` 等研发配置字段。
- 复现步骤新增结构化模板，覆盖操作路径、输入数据、实际结果、期望结果和环境信息。
- Project 新增默认环境说明，选择项目后会自动带出环境信息。
- 管理员保留高级配置入口，可临时覆盖仓库、目标分支和最大重试次数。

## PX-5 交付内容

- `previewUrl` 在详情页升级为“打开验收页面”主按钮，降低测试验收入口成本。
- 验收通过前增加确认提示，明确会自动合并修复分支到目标分支。
- 验收不通过新增反馈模板：仍未修复、出现新问题、样式异常、复现步骤补充。
- 验收不通过后后端生成“下一轮修复重点”摘要，并在下一轮 Agent Prompt 中携带。
- Bug 详情页新增阶段进度展示：准备工作区、Codex 修复、验证、预览部署、等待验收、自动合并。
- Agent 执行记录默认展示关键阶段摘要，完整日志仍通过弹窗查看。

## PX-6 交付内容

- 新增 `BugFailureReason` 和失败详情字段，支持结构化记录失败原因。
- Agent 失败会自动识别 Codex 超时、合并冲突、构建/验证失败、权限不足、预览失败和未知原因。
- Bug 详情页新增失败诊断区，展示失败原因的人话解释、失败详情和人工处理入口。
- 新增 `POST /api/bugs/:id/manual-handoff`，可将失败 Bug 标记为人工处理并补充说明。
- Bug 列表支持按失败原因筛选，并在列表中展示失败原因标签。
- AgentRun 日志新增阶段标签和耗时，例如准备工作区、Codex 修复、验证、预览部署、自动合并。

## 静态预览联调

Phase 14 本地可以用内置静态服务模拟 Nginx 预览访问。Agent 生成的预览产物默认发布到 `/tmp/autofix-previews/previews/{previewId}`，对应访问地址为 `http://localhost:8080/previews/{previewId}/`。

启动本地预览服务：

```bash
pnpm preview:server
```

可选环境变量：

```bash
AUTOFIX_PREVIEW_ROOT=/tmp/autofix-previews AUTOFIX_PREVIEW_PORT=8080 pnpm preview:server
```

验证服务状态：

```bash
curl http://localhost:8080/health
```

如果部署到服务器，Nginx 可使用类似配置：

```nginx
server {
  listen 80;
  server_name preview.your-domain.com;

  root /var/www/autofix-previews;

  location ~ ^/previews/([^/]+)(/.*)?$ {
    try_files $uri $uri/ /previews/$1/index.html;
    add_header Cache-Control "no-store";
  }
}
```

常见失败排查：

- 链接无法连接：确认 `pnpm preview:server` 或 Nginx 已启动，并与 `AUTOFIX_PREVIEW_PUBLIC_BASE_URL` 或 `AUTOFIX_PREVIEW_HOST/PORT` 对应。
- 返回 404：确认 `/tmp/autofix-previews/previews/{previewId}/index.html` 存在。
- 静态资源路径错乱：优先检查平台生成的预览 base path 和 AI manifest 中的 `basePath` 是否与公开路径一致。
- 页面仍是旧内容：刷新浏览器缓存，或确认当前 Bug 的新一轮 Agent 已清空并重新写入 `previewUrl`。

## Bug 状态模型

Bug 现在只保留一个主状态字段 `status`，不再维护独立 `qaStatus`，避免“处理状态”和“验收状态”重复表达。当前状态流为：

- `PENDING`：待处理。
- `PROCESSING`：修复中。
- `manualProcessing` 为隐藏布尔字段：`true` 表示该 Bug 已人工处理，后续无论状态如何都不再展示 AI 流程且禁止再次启动 Agent；`false` 时若状态为 `PROCESSING` 则表示 Agent 正在执行，禁止用户手动改状态。
- `PENDING_QA`：待验收。
- `QA_REJECTED`：验收不通过，可再次触发修复。
- `FAILED`：修复失败，需要查看失败原因或转人工。
- `RESOLVED`：已完成。
- `CANCELED`：已取消。

## 项目配置

项目配置统一维护在数据库中，可通过前端“项目”页面或项目管理 API 创建和编辑。每个项目包含：

- `projectKey`：项目标识。
- `repoUrl`：仓库地址，Agent 会基于该地址创建修复工作区。
- `validationCommands`：Codex 修复后执行的验证命令列表。
- `previewConfig`：项目级预览构建配置，只允许维护构建命令、产物目录、AI 构建提示和候选产物目录；资源基础路径由平台自动生成。

预览部署根目录和访问基础地址由后端环境变量控制，项目用户不能指定服务器部署位置：

- `AUTOFIX_PREVIEW_ROOT`：预览文件根目录，实际产物发布到 `${AUTOFIX_PREVIEW_ROOT}/previews/{previewId}/`。
- `AUTOFIX_PREVIEW_PUBLIC_BASE_URL`：可选，公开访问地址前缀；未配置时使用 `AUTOFIX_PREVIEW_HOST` 和 `AUTOFIX_PREVIEW_PORT` 生成。

Agent 工作区默认创建在 `/tmp/autofix/{bugId}/{runId}/repo`。

## 前端代码组织

- API 请求统一放在 `apps/web/src/api`。
- 业务类型统一放在 `apps/web/src/types`。
- Bug 业务模块统一放在 `apps/web/src/features/bugs`。
- 页面逻辑优先放在 `composables`，页面和组件只保留必要模板绑定。
- 样式优先使用 UnoCSS 原子类，不再维护大块全局业务 CSS。




## Agent 并发与任务锁

当前采用内存级 `AgentTaskLockService` 控制 MVP 并发风险：

- `bug:{bugId}`：同一个 Bug 同一时间只允许一个 Agent 修复或验收合并任务，防止重复点击和并发请求造成重复运行。
- `codex:global`：所有 Codex CLI 调用共享全局并发槽，默认最多 2 个，可通过 `AUTOFIX_CODEX_CONCURRENCY` 调整；超出后任务进入等待队列并写入日志。
- `merge:{projectKey}:{targetBranch}`：同一项目同一目标分支的验收合并串行执行，后来的合并任务排队等待，避免多个 Bug 同时推同一分支造成竞态。
- 当前锁为单进程内存锁，适合本地和单实例部署；如果后续部署为多实例，需要升级为数据库锁、Redis 锁或正式任务队列。

## Agent 依赖准备策略

为避免每次修复因缺少 `node_modules` 导致验证命令失败，Agent 在 clone 并创建修复分支后、Codex 执行前会自动准备依赖：

- 仅在目标仓库存在 lockfile 时执行自动安装，支持 `pnpm-lock.yaml`、`package-lock.json`、`npm-shrinkwrap.json`、`yarn.lock`、`bun.lock` 和 `bun.lockb`。
- pnpm/npm/yarn 会使用 `/tmp/autofix-dependency-cache` 下的共享缓存，降低重复下载和磁盘成本；每个工作区仍只保留当前运行需要的 `node_modules`。
- 未检测到 lockfile 时不 fallback 到 `npm install`，避免生成新的锁文件污染修复分支。
- 依赖安装后会检查 `git status --porcelain`，如产生非忽略文件变更会先回滚并记录日志，确保后续 diff 只来自 Codex 修复。
- 如果 `node_modules` 被 Git 跟踪或未被忽略导致出现在变更中，会直接失败并提示先修正目标仓库 `.gitignore`。
- 可通过 `AUTOFIX_DEPENDENCY_INSTALL_TIMEOUT_MS` 配置安装超时，默认 10 分钟；可通过 `AUTOFIX_SKIP_DEPENDENCY_PREPARE=1` 临时跳过依赖准备。

## 分支修复与预览验收闭环

本轮已将交付语义调整为“修复分支 + 预览验收 + 验收后合并”：

- Agent 修复成功后只提交并推送独立修复分支，不再生成或展示 PR 作为测试入口。
- 预览部署成为进入 `PENDING_QA` 的必要条件，详情页优先展示 `/tmp` 静态预览验收链接。
- 测试点击“验收通过并合并代码”后，接口立即将 Bug 置为 `PROCESSING`，后台异步执行 fetch、checkout、pull、merge、最终验证、push 和清理。
- 合并日志通过现有 SSE 持续推送，前端不再等待 HTTP 长请求完成。
- 合并成功后 Bug 进入 `RESOLVED`，清理本地工作区、远端修复分支和预览产物；预览清理失败只记录日志，不阻断验收闭环。
- 如果项目仓库配置为本地非裸仓库，平台会先更新本地项目仓库，再继续推送该仓库的 upstream，确保开发人员能从真实远端同步自动修复代码。
- 如果推送目标分支或本地仓库 upstream 时发现远端已有新提交，平台会先 fetch 并合并最新远端；若产生冲突，则复用 AI 冲突修复流程，验证通过后再重试推送。
- 合并失败、冲突无法修复、验证失败或 push 失败时，Bug 进入 `FAILED` 并写入结构化失败原因和日志，避免误标记为已解决。
- 若预览部署失败，系统会将本次 Agent 标记失败，并尽量删除已推送的远端修复分支，避免遗留无效分支。
- 预览部署阶段的日志改为实时写入 AgentRun 并通过 SSE 推送，避免 AI 静态预览适配或构建长时间执行时页面看起来“无响应”。
- AI 静态预览适配提示词已明确要求构建命令必须非交互；如果遇到需要输入发布内容、选择打包页面或等待人工确认的构建流程，应尽快失败并提示配置非交互预览构建命令。
- `.autofix-preview-manifest.json` 属于平台内部临时文件，读取后立即清理；修复分支提交和研发推送前会再次清理 `.autofix-*` 内部产物，避免污染业务仓库。
- Agent 修复分支提交后会通过 `git show --format= --find-renames <commitSha>` 生成代码变更快照，保存到 `AgentRun.diffText`，前端使用 `diff2html` 只读展示，研发可先查看修改前后对比再决定是否推送修复分支。
- 代码变更快照默认最大保存 2MB，可通过 `AUTOFIX_MAX_DIFF_BYTES` 调整；Git diff 采集阶段会按字节限制输出并终止超限进程，超过上限时只保存提示信息，避免大 diff 压垮后端内存、数据库和页面。
- 项目列表卡片已改为更现代的 SaaS 质感：弱化边框、增强阴影层级、加入顶部强调色条、仓库徽标与底部操作栏，降低信息噪音并提升卡片可扫视性。
- Header 已优化为更克制的 B 端导航：品牌与业务导航通过细分割线区分，导航增加精细 active/hover 反馈，用户触发器默认弱化，下拉菜单改为更大留白、柔和阴影和带图标的操作项。
- 项目详情页已完成降噪和开发者体验优化：删除项目收纳到更多菜单，统计卡片使用语义色数字，仓库与环境说明合并为元数据区，仓库地址和验证命令支持一键复制，版本操作图标在行 hover 时增强反馈。
- Bug 详情页已完成浏览态降噪：删除 Bug 收纳到更多菜单，Bug ID 改为短码并支持复制，元数据合并为统一面板，描述/复现/结果区去掉重边框，交付信息补充提交 SHA/仓库路径复制，Agent 执行记录改为终端风格卡片。
- 登录页已升级为更轻盈的 SaaS 门户入口：增加网格与柔和光斑背景、强化卡片阴影、拉开表单节奏、提供密码显示切换与“保持登录”选项，并将登录态保存策略接入本地/会话存储。
- 登录页默认用户名已改为空，避免把示例管理员账号当作真实输入内容；占位符、密码可见性和辅助提示保持轻量化入口体验。
- 全局布局已收紧为单一内容区滚动：`html/body/#app` 统一隐藏外层滚动，仅保留业务布局内的内容滚动，避免新建页出现双滚动条。
- Bug 提交页已降低长表单填写压力：文本域默认高度缩小并支持输入时自适应高度，项目/版本控件统一为闭合边框样式，环境信息默认以只读信息块展示并可编辑，步骤序号弱化，附件上传按钮降噪，底部提交操作改为吸底毛玻璃栏并加入 AI 提示。
- Bug 详情页测试验收模块已优化 AI 输出体验：Agent 修复摘要改为安全 Markdown 富文本渲染，内联代码和代码块有专门样式；验收页面入口去重，仅在交付信息保留主入口；修改文件标签增加文件图标，提升可扫视性。
- Bug 详情页已进一步拆分为多个功能组件，页面仅保留状态编排与弹窗逻辑，降低单文件膨胀并提升后续维护性。


## 局域网试用

如需让同事通过局域网访问本机 AutoFix Agent，请参考 `docs/lan-trial-guide.md`。

关键配置：

- 后端 `HOST=0.0.0.0`，`PORT=13080`。
- 前端使用 `pnpm dev:web:lan`，监听 `0.0.0.0:15173`。
- 预览服务使用 `pnpm preview:server:lan`，监听 `0.0.0.0:8080`。
- `AUTOFIX_PREVIEW_PUBLIC_BASE_URL` 必须配置为你的局域网 IP，例如 `http://192.168.1.23:8080/previews`，否则同事收到的验收链接可能是 `127.0.0.1`。

## 后续计划

MVP 主流程已完成：测试提交 Bug、Agent 自动修复、生成预览链接、测试验收、自动合并目标分支和基础冲突自愈。后续进入增强阶段，可逐步补充项目配置 UI、队列并发、Docker 隔离、真实 GitHub/GitLab PR API 和工作区生命周期管理。

## Bug 附件与 AI 上下文

Bug 新建和编辑支持上传附件，用于补充截图、日志、录屏或复现材料：

- 前端表单允许选择最多 6 个附件，单个文件最大 10MB；提交时使用 `multipart/form-data`，普通字段和附件一起提交。
- 后端将附件保存到 `AUTOFIX_UPLOAD_ROOT` 下的 `bug-attachments` 目录；未配置时默认使用 `/tmp/autofix-uploads/bug-attachments`。
- 附件元数据写入 `BugAttachment` 表，并随 Bug 详情返回；详情页展示文件名、类型、大小和服务器本地路径。
- Agent 构建 Prompt 时会附带每个附件的服务器本地路径，后续部署到服务器后可让 AI 基于这些路径读取辅助材料。
- 删除 Bug 时会同步删除附件文件和数据库关联记录；如果 Bug 创建或编辑中途失败，会尽量清理本次已上传文件，避免孤儿附件。
- 当前 MVP 不提供附件下载或在线预览接口，后续如需开放给浏览器访问，应增加鉴权下载接口，而不是直接暴露服务器文件目录。

## 后端服务职责拆分记录

本轮开始按“低风险、先抽公共能力”的顺序拆分后端重服务：

- 新增 `AgentRunLogService`，统一 AgentRun 日志追加、敏感信息脱敏、SSE log 事件推送和阶段耗时格式化，替换 Agent 修复、验收合并、QA 合并等待日志中的重复写入逻辑。
- 新增 `BugAttachmentService`，统一附件嵌套入库参数构造、临时上传文件清理、Bug 附件物理文件清理，避免多个服务重复 `unlink`。
- 新增 `BugArtifactCleanupService` 和 `BugArtifactsModule`，统一清理 Bug 关联预览产物、附件文件和 `/tmp/autofix/{bugId}` 工作区，供 Bug 删除、项目删除、版本删除复用。
- 新增 `PreviewModule`，集中提供 `PreviewDeploymentService`，避免项目服务重复解析预览目录和公开访问地址。
- 当前仍保留 `BugsService` 中 QA 验收和状态流转编排、`MergeDeliveryService` 中 Git 合并策略，后续可继续拆 `BugWorkflowService`、`GitMergeService`、`TargetBranchSyncService`，并进一步收窄 `AgentModule` exports。

## Bug Workflow 拆分记录

本轮继续从 `BugsService` 中拆出 QA 验收工作流：

- 新增 `BugWorkflowService`，承接 `acceptQa`、`rejectQa`、验收通过后的后台合并、合并状态更新、合并失败落库和验收预览清理日志。
- `BugsController` 的 QA 接口改为调用 `BugWorkflowService`，`BugsService` 回归 CRUD、查询、编辑、删除和基础状态操作。
- 新增 `bug.prisma-select.ts`，统一 `bugInclude` 和 `bugIncludeWithRuns`，避免拆分服务后复制 Prisma include 结构。
- 后续可继续把人工介入、手动状态流转、取消/解决迁到 Workflow 服务，并进一步拆分 `MergeDeliveryService` 的 Git 操作。

## Merge 与 DTO 拆分记录

本轮继续完成后端重服务和重复 DTO 的整理：

- 新增 `GitMergeService`，统一封装最终交付中的 Git 命令执行、stdout/stderr 日志写入和本地项目仓库 Git 命令日志。
- 新增 `TargetBranchSyncService`，承接目标分支 push retry、non-fast-forward 同步、本地非裸仓库 upstream 推送和真实远端冲突自愈。
- `MergeDeliveryService` 进一步收敛为“验收合并编排”：准备合并上下文、执行修复分支 merge、最终验证、调用目标分支同步、删除修复分支和清理工作区。
- 新增 `AgentFacadeService`，`BugWorkflowService` 不再直接依赖 Agent 锁、日志和合并服务，`AgentModule` 导出面收窄为 `AgentEventsService`、`AgentFacadeService`、`AgentService`。
- 新增 Bug/Project 字段装饰器工具，减少 Create/Update DTO 中重复的 `class-validator` 声明，同时保持原有校验行为。

## 人工接管交付通道

本轮新增 `PENDING_QA` 阶段的开发接管能力，正常自动流程保持不变：

- 新增 `POST /api/bugs/:id/handoff`，仅研发人员可在 `PENDING_QA + manualProcessing=false` 时触发。
- 接管时复用 AI 修复工作区和修复分支：检查工作区、补充提交未提交变更、推送修复分支，并记录分支名、commit sha、分支链接、操作人和操作时间。
- 如果项目仓库配置为本地非裸仓库路径，研发接管推送会先推送到该本地仓库，再从本地仓库继续推送同名修复分支到它配置的真实远端，确保研发能从 Git 服务器看到修复分支。
- 推送成功后设置 `manualProcessing=true`，写入 Agent 日志，清空 `previewUrl`，并清理该 Bug 本轮本地修复工作区和测试预览产物；清理失败只记录日志，不回滚已推送分支。
- 推送失败时不清理工作区、不设置人工接管，Bug 继续停留在 `PENDING_QA`，便于开发人员排查后重试。
- `PENDING_QA + manualProcessing=true` 的 Bug 点击验收通过时，只更新为 `RESOLVED`，不再触发自动 merge/push/工作区清理。
- 人工接管后的验收不通过只写入 `QA_REJECTED` 和反馈，不自动重启 AI，避免覆盖开发人员后续处理。
- 前端详情页在测试验收操作位按角色展示动作：测试人员展示“验收通过并合并代码”和“验收不通过”反馈，研发人员只展示“推送修复分支”，避免两类交付动作同时出现在页面上。
- 后端 QA 验收接口同步收紧权限，`qa/accept` 和 `qa/reject` 仅允许测试人员调用，避免通过接口绕过前端限制。
- `RESOLVED` 语义调整为“测试确认问题已解决”，不再强绑定代码必须由系统自动合并完成。
- 手动标记已解决或拖拽到已解决时，会通过 `BugArtifactCleanupService` 统一清理该 Bug 的 `/tmp/autofix/{bugId}` 本地工作区。
- Codex Exec 默认超时时间调整为 30 分钟；仍可通过 `CODEX_EXEC_TIMEOUT_MS` 覆盖。
