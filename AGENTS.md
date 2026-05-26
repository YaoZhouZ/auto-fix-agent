# AGENTS.md

本文件适用于整个 `auto-fix-agent` 仓库。所有 AI Agent 或协作者在修改本项目时必须遵守以下约定。

## 项目定位

这是一个本地优先的 AutoFix Agent 平台，用于：

- 管理项目、版本、Bug、用户和权限。
- 调用 Codex CLI 在独立修复分支中自动修复 Bug。
- 构建并部署 `/tmp` 静态预览供测试验收。
- 测试验收通过后自动合并修复分支到版本目标分支。

当前项目尚未正式上线，允许做必要的彻底重构，但必须保持实现简洁、可维护、无冗余代码。

## 技术栈

- 包管理：pnpm workspace。
- 前端：Vue 3、Vite、Vue Router、TypeScript、UnoCSS。
- 后端：NestJS、TypeScript、Prisma、SQLite。
- Agent：通过本机 Codex CLI 执行修复、验证、构建、预览和合并流程。

## 常用命令

在仓库根目录执行：

```sh
pnpm dev                 # 同时启动前后端
pnpm dev:web             # 启动前端
pnpm dev:server          # 启动后端
pnpm build               # 构建前后端
pnpm build:web           # 仅构建前端
pnpm build:server        # 仅构建后端
pnpm --filter @autofix/server prisma:validate
pnpm --filter @autofix/server prisma:migrate
pnpm --filter @autofix/server prisma:generate
```

提交或交付前优先执行：

```sh
git diff --check
pnpm --filter @autofix/server prisma:validate
pnpm build
```

如修改了 Prisma schema，必须新增迁移文件，不要直接修改已存在迁移。

## 代码管理约定

- 不要自动提交 Git commit，除非用户明确要求。
- 不要随意执行 `git reset --hard`、大范围删除或清理工作区。
- 不要修改与当前任务无关的文件。
- 不要保留无引用代码、临时 mock、调试输出、无意义注释。
- 发现历史遗留问题时，若不属于当前任务范围，只在最终说明中提示。
- 每次完成阶段性开发后，需要同步更新相关计划文档，优先更新 `docs/product-experience-refactor-plan.md`。

## 文件命名与组织

- TypeScript 文件使用小写短横线命名，例如 `merge-delivery.service.ts`。
- Vue 页面与组件使用 PascalCase，例如 `BugListPage.vue`、`BaseButton.vue`。
- DTO 文件放在对应领域的 `dto/` 目录。
- 前端业务类型统一放在 `apps/web/src/types/`。
- 前端 API 请求统一放在 `apps/web/src/api/`。
- 前端全局组件放在 `apps/web/src/components/`。
- 前端业务模块按领域放在 `apps/web/src/features/<domain>/`，相关页面、组件、组合式函数必须就近组织。

## 前端开发规范

### 目录结构

- 页面组件放在 `apps/web/src/features/<domain>/pages/`。
- 业务组件放在 `apps/web/src/features/<domain>/components/`。
- 页面逻辑放在 `apps/web/src/features/<domain>/composables/`。
- 通用组合式函数放在 `apps/web/src/composables/`。
- 通用 UI 组件放在 `apps/web/src/components/`。

### 组件与逻辑

- 页面应尽量保持模板表达清晰，复杂逻辑下沉到 composable。
- 组件通信优先使用 props + emit，不要跨组件直接修改外部状态。
- 前端路由统一维护在 `apps/web/src/router/`。
- 接口类型必须在 `apps/web/src/types/` 中定义，避免在页面中重复声明。
- API 调用必须通过 `apps/web/src/api/` 封装，不要在页面中直接拼接 `fetch`。

### UI 与样式

- 样式优先使用 UnoCSS 原子类。
- 不要新增大块全局 CSS；确有必要时保持最小范围。
- UI 风格应符合 B 端办公系统：清晰、紧凑、稳定、可维护。
- 常用 UI 能力要组件化，例如按钮、选择器、弹窗、头像、面包屑、消息提示。
- SVG 图标应封装在组件或就近保持简洁，不要复制大量重复 SVG。
- Header、页面滚动、弹窗、消息提示等全局体验必须保持一致。

## 后端开发规范

### 模块组织

- 每个业务领域使用 Nest Module/Controller/Service 组织。
- 领域代码放在 `apps/server/src/<domain>/`。
- DTO 放在对应领域的 `dto/` 目录，并使用 `class-validator` 做参数校验。
- Prisma 访问优先集中在 Service 层，不要在 Controller 中写业务查询。
- 业务异常使用 Nest 标准异常，例如 `BadRequestException`、`ForbiddenException`、`NotFoundException`。

### Prisma 与数据库

- 修改 `apps/server/prisma/schema.prisma` 后必须新增迁移。
- 不要修改已经提交或已应用的旧迁移文件。
- 关联删除要同步考虑文件、工作区、预览目录、Agent 产物等外部资源清理。
- 删除项目、版本、Bug 时必须检查是否存在 Agent 正在处理的任务，避免破坏运行中的工作区。

### Agent 与任务流程

- Agent 修复必须在独立工作区和独立修复分支中执行。
- Agent 修复完成后进入 `PENDING_QA`，不要直接标记 `RESOLVED`。
- 测试验收通过后才执行自动合并，合并成功后再标记 `RESOLVED`。
- 合并、push、清理等长任务应异步执行，并通过日志/SSE 反馈进度。
- 同一个 Bug 同一时间只能有一个 Agent/验收合并任务。
- 同一项目同一目标分支的合并任务必须串行，避免 push 竞态。
- Codex 执行、依赖安装、验证命令必须有超时或失败处理，不允许无限阻塞。
- 依赖安装产生的非忽略文件变更不能混入 AI 修复 diff。

### 文件与附件

- Bug 附件上传文件默认保存到 `AUTOFIX_UPLOAD_ROOT`，未配置时使用 `/tmp/autofix-uploads`。
- 上传文件落盘后，如果 DTO 校验、业务校验或数据库写入失败，必须清理已上传文件。
- 删除 Bug、项目、版本时，必须清理关联附件、Agent 工作区和预览产物。
- 不要直接暴露服务器文件目录；如需下载附件，应增加带鉴权的接口。

## 状态模型约定

Bug 当前只使用一个主状态字段 `status`，不要再新增重复表达验收状态的字段。

- `PENDING`：待处理。
- `PROCESSING`：修复中或合并中。
- `PENDING_QA`：待验收。
- `QA_REJECTED`：验收不通过。
- `FAILED`：修复、预览、合并或推送失败。
- `RESOLVED`：已解决且代码已合并。
- `CANCELED`：已取消。

`manualProcessing` 是隐藏布尔字段：

- `false` 且 `status = PROCESSING` 表示 Agent 正在处理，用户不能手动改状态或删除。
- `true` 表示人工处理，不再展示或触发 AI 流程。

## 配置与环境

- 后端运行时环境变量应通过明确的 env 加载逻辑读取。
- 不要把本机绝对路径、私密 token、账号密码写死在代码中。
- 预览部署根目录、公开访问地址等服务器权限相关配置必须由后端环境变量控制，不允许普通用户在前端填写服务器路径。
- 项目用户最多配置构建命令、产物目录、验证命令等项目级信息。

## 文档约定

- 产品体验和阶段计划维护在 `docs/product-experience-refactor-plan.md`。
- MVP 历史计划维护在 `docs/mvp-implementation-plan.md`。
- 使用说明、排障和演示流程分别维护在 `README.md`、`docs/troubleshooting.md`、`docs/demo-guide.md`。
- 修改核心流程、状态机、配置项或部署方式时，必须同步更新文档。

## 验收标准

完成任何功能时应满足：

- 前后端构建通过。
- Prisma schema 校验通过。
- 没有无引用代码、无意义 mock、调试日志或重复状态字段。
- UI 与现有 B 端风格一致。
- 删除、失败、异常路径有资源清理和用户提示。
- Agent 日志能帮助定位失败原因。
