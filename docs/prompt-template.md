# 默认 Prompt 模板

`PromptBuilderService` 会在每次真实 Codex Runner 执行前生成任务 Prompt。模板目标是让 Agent 聚焦缺陷修复，保持最小变更，并把上一轮 QA 反馈带入下一轮修复。

## 模板结构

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

[上一轮测试反馈]
{qaFeedback 或 暂无}

[项目上下文]
项目标识：{projectKey}
仓库：{repoUrl}
目标分支：{targetBranch}
验证命令：{validationCommands 或 暂无，按项目现有脚本自行判断最小验证}

[修改约束]
1. 优先自主阅读仓库结构并定位相关文件。
2. 只修改与该缺陷直接相关的代码。
3. 不要做无关重构、格式化或依赖升级。
4. 不要引入新的第三方依赖，除非明确必要并说明原因。
5. 如果无法安全修复，请说明原因并尽量保留工作区干净。

[输出要求]
请在最终回复中总结修复内容、修改文件和已执行的验证命令。
```

## 相关专用 Prompt

- AI 静态预览适配：`PreviewAdapterService` 独立生成 Prompt，只允许识别构建方式、执行构建并输出 `.autofix-preview-manifest.json`。
- Git 冲突修复：`MergeConflictFixService` 独立生成 Prompt，只允许修改冲突文件，不允许提交、push 或删除分支。

## 调整原则

- 优先补充约束和上下文，不把具体修复方案写死。
- 对高风险动作保持平台控制，例如 commit、push、部署目录复制和分支删除。
- QA 反馈应原样进入下一轮 Prompt，但日志展示会经过基础脱敏处理。
