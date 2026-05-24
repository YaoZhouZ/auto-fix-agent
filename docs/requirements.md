# AutoFix Agent 极简平台需求文档

## 1. 项目目标

AutoFix Agent 是一个面向“研发完成需求后，测试反馈缺陷”的自动化修复平台。平台负责收集 Bug、维护状态、编排提示词、调度 OpenAI Codex CLI 修改代码，并在验证通过后创建 Pull Request。

本项目的目标不是替代完整缺陷管理系统，而是先做一个轻量可跑通的闭环：

1. 测试提交 Bug。
2. 平台创建修复任务。
3. 后台 Agent 拉取目标仓库和分支。
4. Agent 调用 `codex exec` 自动分析并修改代码。
5. 平台执行构建、类型检查或 E2E 验证。
6. 验证通过后创建 PR，验证失败则回写失败状态和日志。

## 2. 核心定位

### 2.1 外部 Agent 的职责

外部 Agent 不承担复杂代码检索能力，主要作为编排器使用：

- 接收缺陷单并结构化保存。
- 将缺陷描述、复现步骤、目标分支、项目约束组装成高质量 Prompt。
- 调用 Codex CLI 执行真实代码修改。
- 控制 Git 工作区、重试次数、验证命令和 PR 创建流程。
- 将状态、日志、PR 链接回写到平台。

### 2.2 Codex CLI 的职责

Codex CLI 是代码修改执行器：

- 在目标仓库工作区中读取代码。
- 根据 Prompt 自主定位相关文件。
- 修改代码并运行必要命令。
- 输出执行过程和最终结果。

## 3. MVP 范围

### 3.1 必须实现

- Bug 提交表单。
- Bug 列表和详情页。
- Bug 状态流转。
- Agent 执行日志展示。
- 手动触发 Agent 修复。
- 后台异步执行 Agent 任务。
- Codex CLI 非交互式调用。
- Git 分支创建、提交、推送和 PR 链接回写。

### 3.2 暂不实现

- 复杂权限系统。
- 多租户。
- Jira/TAPD 双向同步。
- 复杂代码 RAG 检索。
- 自动合并 PR。
- 自定义工作流引擎。

## 4. 推荐技术栈

### 4.1 后端

- NestJS：提供 API、任务调度、Agent 编排。
- Prisma：管理数据库模型。
- SQLite：MVP 阶段零运维，后续可迁移到 PostgreSQL。
- `child_process.spawn`：调用 `git`、`codex exec`、验证命令。
- SSE：向前端推送实时日志。

### 4.2 前端

- Vue 3。
- Vite。
- Tailwind CSS 或 UnoCSS。
- 原生 `EventSource` 接收 SSE 日志。

## 5. 状态机设计

Bug 只需要围绕 Agent 生命周期设计简单状态。

| 状态 | 含义 | 可执行动作 |
| --- | --- | --- |
| `PENDING` | 已提交，待处理 | 编辑、触发 Agent、人工处理 |
| `PROCESSING` | 修复中，可能是 Agent 自动修复或人工处理 | Agent 自动修复时查看日志；人工处理时手动流转 |
| `PENDING_QA` | 修复完成，等待测试验收 | 打开验收页面、验收通过、验收不通过 |
| `QA_REJECTED` | 验收不通过 | 编辑、重新触发 Agent、人工处理 |
| `FAILED` | Agent 修复失败 | 查看日志、重新触发、人工处理 |
| `RESOLVED` | 已解决 | 查看归档 |
| `CANCELED` | 已取消 | 查看归档 |

## 6. 数据模型

### 6.1 Bug 表

核心字段如下：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | String | UUID |
| `title` | String | 缺陷标题 |
| `description` | Text | 缺陷描述 |
| `reproduceSteps` | Text | 复现步骤 |
| `expectedResult` | Text | 期望结果 |
| `actualResult` | Text | 实际结果 |
| `environment` | Text | 浏览器、系统、Node 版本等 |
| `projectKey` | String | 目标项目标识 |
| `repoUrl` | String | Git 仓库地址 |
| `targetBranch` | String | 缺陷所在分支 |
| `status` | Enum | 当前状态 |
| `retryCount` | Int | 当前重试次数 |
| `maxRetries` | Int | 最大重试次数，默认 3 |
| `prUrl` | String? | PR 链接 |
| `agentSummary` | Text? | Agent 最终摘要 |
| `createdAt` | DateTime | 创建时间 |
| `updatedAt` | DateTime | 更新时间 |

### 6.2 AgentRun 表

用于记录每一次 Agent 执行。

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | String | UUID |
| `bugId` | String | 关联 Bug |
| `status` | Enum | `RUNNING`、`SUCCESS`、`FAILED`、`CANCELED` |
| `workspacePath` | String | 本次任务工作目录 |
| `branchName` | String | Agent 修复分支 |
| `prompt` | Text | 实际传给 Codex 的 Prompt |
| `logs` | Text | 关键日志，可存 JSONL 或纯文本 |
| `changedFiles` | Json | 修改文件列表 |
| `errorMessage` | Text? | 失败原因 |
| `startedAt` | DateTime | 开始时间 |
| `finishedAt` | DateTime? | 结束时间 |

## 7. API 设计

### 7.1 Bug API

- `POST /api/bugs`：提交 Bug。
- `GET /api/bugs`：查询 Bug 列表。
- `GET /api/bugs/:id`：查询 Bug 详情。
- `PATCH /api/bugs/:id`：更新 Bug 基础信息。
- `POST /api/bugs/:id/start-agent`：手动触发 Agent 修复。
- `POST /api/bugs/:id/cancel`：取消正在执行的任务。
- `POST /api/bugs/:id/resolve`：人工标记已解决。

### 7.2 日志 API

- `GET /api/bugs/:id/events`：SSE 实时推送状态和日志。
- `GET /api/bugs/:id/runs`：查询历史执行记录。

## 8. Agent 执行流程

### 8.1 任务启动

1. 用户提交 Bug 或点击“开始修复”。
2. 后端创建 `AgentRun`。
3. Bug 状态更新为 `PROCESSING`。
4. 后台异步启动 Agent，不阻塞 HTTP 请求。

### 8.2 工作区准备

1. 创建独立临时目录，例如 `/tmp/autofix/{bugId}/{runId}`。
2. `git clone` 目标仓库。
3. `git checkout` 目标分支。
4. 创建修复分支，例如 `fix/agent-bug-{bugId}`。

### 8.3 Prompt 组装

Prompt 应包含以下内容：

```text
[任务目标]
修复测试反馈的缺陷，并保持代码改动最小。

[缺陷信息]
标题：{title}
现象：{description}
复现步骤：{reproduceSteps}
期望结果：{expectedResult}
实际结果：{actualResult}
环境：{environment}

[项目上下文]
仓库：{repoUrl}
目标分支：{targetBranch}
技术栈：{projectTechStack}

[修改约束]
1. 优先自主阅读仓库结构并定位相关文件。
2. 只修改与该缺陷直接相关的代码。
3. 不要做无关重构、格式化或依赖升级。
4. 不要引入新的第三方依赖，除非明确必要并说明原因。
5. 保持现有 TypeScript 类型、接口签名和代码风格。

[验证要求]
修改完成后，请优先运行与改动相关的测试、类型检查或构建命令。
如果无法运行，请说明原因。

[输出要求]
最后总结修改文件、修复思路、已运行的验证命令和剩余风险。
```

### 8.4 Codex CLI 调用方式

本机 Codex CLI 已支持 `codex exec` 非交互模式。MVP 推荐用 stdin 传入 Prompt，避免 shell 引号转义问题。

推荐命令：

```bash
codex exec --cd /path/to/workspace --full-auto --json --output-last-message /path/to/last-message.txt -
```

参数说明：

- `exec`：非交互执行模式，适合后台任务和 CI。
- `--cd`：指定目标仓库工作目录。
- `--full-auto`：使用低摩擦自动执行模式，默认配合 `workspace-write` 沙盒。
- `--json`：输出 JSONL 事件，便于后端解析和存储日志。
- `--output-last-message`：把最终摘要写入文件，便于平台展示。
- `-`：从 stdin 读取 Prompt。

如果生产环境还有外层 Docker 隔离，也可以评估 `--dangerously-bypass-approvals-and-sandbox`，但 MVP 默认不使用。

### 8.5 验证与自愈

Codex 执行结束后，平台执行外层验证命令。

推荐顺序：

1. `npm run typecheck`。
2. `npm run lint`。
3. `npm run build`。
4. 有条件时执行关键 E2E，例如 Playwright。

失败处理：

1. 收集验证日志。
2. 如果 `retryCount < maxRetries`，执行 `git reset --hard` 回到本轮开始状态。
3. 将失败日志追加到下一轮 Prompt。
4. 再次调用 `codex exec`。
5. 超过最大重试次数后，状态更新为 `FAILED`。

成功处理：

1. 收集 `git diff --name-only`。
2. `git add` 和 `git commit`。
3. `git push origin fix/agent-bug-{bugId}`。
4. 写入修复分支、提交 SHA、Review 链接和预览验收链接。
5. Bug 状态更新为 `PENDING_QA`，等待测试验收。

## 9. 前端页面需求

### 9.1 Bug 列表页

- 展示标题、项目、目标分支、状态、创建时间、PR 链接。
- 支持按状态筛选。
- 支持进入详情页。

### 9.2 Bug 创建页

- 输入标题、描述、复现步骤、期望结果、实际结果、环境信息。
- 选择项目和目标分支。
- 提交后进入详情页。

### 9.3 Bug 详情页

- 展示 Bug 基础信息。
- 展示当前状态。
- 展示 Agent 执行日志。
- 展示执行历史。
- 展示 PR 链接。
- 在 `PENDING` 或 `FAILED` 状态下允许重新触发 Agent。

## 10. 安全约束

- 每个任务必须使用独立工作区，禁止多个 Bug 共用同一个物理目录。
- Agent 任务必须设置超时时间。
- 最大重试次数默认 3 次。
- 默认禁止自动合并 PR，必须人工 Review。
- 生产环境建议用 Docker 或独立用户隔离执行目录。
- 不要把平台服务的私密环境变量完整透传给 Codex 进程。
- 所有 Agent 输出日志需要脱敏后再展示给前端。

## 11. 里程碑

### Phase 1：平台骨架

- 完成 Bug CRUD。
- 完成状态机。
- 完成 AgentRun 日志记录。
- 完成前端列表页、创建页、详情页。

### Phase 2：Codex 闭环

- 接入 `codex exec`。
- 支持独立工作区 clone。
- 支持 Prompt 组装。
- 支持实时日志输出。

### Phase 3：验证与 PR

- 支持构建、类型检查和 lint。
- 支持失败重试和 Git 回滚。
- 支持推送分支和创建 PR。

### Phase 4：增强能力

- 接入 Playwright E2E。
- 接入 Jira/TAPD Webhook。
- 增加项目级配置。
- 增加资源限额和任务队列。

## 12. 待确认问题

1. 首个 MVP 只支持 GitHub，还是需要同时支持 GitLab？
2. 每个项目的验证命令是否固定，还是需要在平台中配置？
3. Agent 执行环境优先使用本机临时目录，还是一开始就使用 Docker？
4. Bug 是否需要关联原始需求文档，还是 MVP 阶段只依赖测试描述？
5. PR 创建后是否需要自动回写测试平台，还是先只在本平台展示？
