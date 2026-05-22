# AutoFix Agent

AutoFix Agent 是一个轻量级自动化缺陷修复平台。平台收集测试反馈的 Bug，编排提示词并调度 OpenAI Codex CLI 修改目标仓库代码，后续会接入验证命令和 Pull Request 创建流程。

当前代码处于 Phase 0：项目初始化阶段，只包含可运行的 monorepo 骨架。

## 技术栈

- 包管理器：pnpm workspace
- 后端：NestJS
- 前端：Vue 3 + Vite
- 数据库：后续 Phase 接入 Prisma + SQLite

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

启动后端：

```bash
pnpm dev:server
```

后端默认监听 `http://localhost:3000`。如需修改监听地址，可设置 `HOST` 和 `PORT` 环境变量。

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

## 后续计划

下一阶段进入 Phase 1：后端基础与数据库模型，重点接入 Prisma、SQLite、Bug 与 AgentRun 数据模型，以及统一异常返回格式。
