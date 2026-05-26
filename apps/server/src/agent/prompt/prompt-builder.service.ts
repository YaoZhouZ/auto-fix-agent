import { Injectable } from '@nestjs/common';

type BuildPromptInput = {
  title: string;
  description: string;
  reproduceSteps: string;
  expectedResult: string;
  actualResult: string;
  environment: string;
  repoUrl: string;
  targetBranch: string;
  projectKey: string;
  validationCommands: string[];
  qaFeedback?: string | null;
  agentSummary?: string | null;
  attachments?: Array<{ originalName: string; mimeType: string; size: number; path: string }>;
};

@Injectable()
export class PromptBuilderService {
  build(input: BuildPromptInput) {
    return [
      '[任务目标]',
      '修复测试反馈的缺陷，并保持代码改动最小。',
      '',
      '[缺陷信息]',
      `标题：${input.title}`,
      `现象：${input.description}`,
      `复现步骤：${input.reproduceSteps}`,
      `期望结果：${input.expectedResult}`,
      `实际结果：${input.actualResult}`,
      `环境：${input.environment}`,
      '',
      '[上一轮测试反馈]',
      input.qaFeedback ? input.qaFeedback : '暂无',
      '',
      '[下一轮修复重点]',
      input.agentSummary ? input.agentSummary : '暂无',
      '',
      '[附件信息]',
      this.formatAttachments(input.attachments),
      '',
      '[项目上下文]',
      `项目标识：${input.projectKey}`,
      `仓库：${input.repoUrl}`,
      `目标分支：${input.targetBranch}`,
      `验证命令：${input.validationCommands.length ? input.validationCommands.join(' && ') : '暂无，按项目现有脚本自行判断最小验证'}`,
      '',
      '[修改约束]',
      '1. 优先自主阅读仓库结构并定位相关文件。',
      '2. 只修改与该缺陷直接相关的代码。',
      '3. 不要做无关重构、格式化或依赖升级。',
      '4. 不要引入新的第三方依赖，除非明确必要并说明原因。',
      '5. 如果无法安全修复，请说明原因并尽量保留工作区干净。',
      '',
      '[输出要求]',
      '请在最终回复中总结修复内容、修改文件和已执行的验证命令。',
    ].join('\n');
  }

  private formatAttachments(attachments: BuildPromptInput['attachments']) {
    if (!attachments?.length) {
      return '暂无';
    }

    return attachments.map((attachment, index) => [
      `${index + 1}. ${attachment.originalName}`,
      `   类型：${attachment.mimeType || '未知'}`,
      `   大小：${attachment.size} bytes`,
      `   服务器本地路径：${attachment.path}`,
    ].join('\n')).join('\n');
  }
}
