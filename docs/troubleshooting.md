# AutoFix Agent 常见失败排查

## Codex CLI 无法启动

- 确认本机已安装并登录 Codex CLI。
- 后端进程需要能在 PATH 中找到 `codex`。
- 可通过 `CODEX_EXEC_TIMEOUT_MS` 调整执行超时。

## git clone 失败

- 确认 Bug 的 `repoUrl` 是真实存在的 Git 仓库路径或远程地址。
- 本地路径必须是 Git 仓库，而不是普通文件夹。
- 私有远程仓库需要后端运行账号具备拉取权限。

## push 到本地非 bare 仓库失败

如果看到 `refusing to update checked out branch`，说明远端是普通本地仓库且当前 checkout 在目标分支。演示环境可在目标仓库执行：

```bash
git config receive.denyCurrentBranch updateInstead
```

真实团队仓库建议使用 GitHub/GitLab 等远程仓库或 bare 仓库。

## 预览链接无法访问

- 本地演示需要运行 `pnpm preview:server`。
- 确认 `preview.publicBaseUrl` 与静态服务监听地址一致。
- 确认 `/tmp/autofix-previews/previews/{previewId}/index.html` 存在。

## AI 预览适配失败

- 检查 AgentRun 日志中的 manifest 失败原因。
- 项目可能缺少可用构建脚本或静态入口文件。
- 可先人工填写 `previewUrl` 继续 QA 流程。

## 验收通过但自动合并失败

- 检查目标分支是否可 push。
- 检查目标分支是否有新提交导致 `git pull --ff-only` 失败。
- 如果发生合并冲突，Phase 14.2 会尝试 AI 修复；锁文件、二进制文件或 `.env*` 冲突会转人工。

## 日志中出现敏感信息风险

AgentRun 日志会对常见 `TOKEN`、`SECRET`、`PASSWORD`、Bearer token、GitHub/GitLab token 和 URL basic auth 做脱敏。仍应避免把真实密钥写入 Bug 描述、项目配置或命令输出。

## 手动清理工作区

- Agent 工作区：`/tmp/autofix/{bugId}`
- 预览产物：`/tmp/autofix-previews/previews/{previewId}`

删除 Bug 会清理当前 Bug 的工作区和可识别的预览产物。验收通过会尽力清理工作区，但预览产物默认保留，便于测试回看。
