# AutoFix Agent

AutoFix Agent 是一个轻量级自动化缺陷修复平台。平台收集测试反馈的 Bug，编排提示词并调度 OpenAI Codex CLI 修改目标仓库代码，后续会接入验证命令和 Pull Request 创建流程。

当前代码处于 Phase 2：Bug CRUD API 阶段，已具备 Bug 创建、列表、详情、更新和解决状态流转能力。

## 技术栈

- 包管理器：pnpm workspace
- 后端：NestJS
- 前端：Vue 3 + Vite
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

## 后续计划

下一阶段进入 Phase 3：前端 Bug 管理页面，重点实现 Bug 列表、创建和详情页，并接入后端 API。
