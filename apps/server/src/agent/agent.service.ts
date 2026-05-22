import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AgentRunStatus, BugStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AgentEventsService } from './agent-events.service';
import { MockAgentResult, StartAgentDto } from './dto/start-agent.dto';

const MOCK_STEPS = [
  '接收缺陷单，准备分析上下文',
  '读取项目配置和目标分支信息',
  '组装 Codex CLI Prompt',
  '模拟执行代码定位和修复',
  '模拟运行验证命令',
];

@Injectable()
export class AgentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly agentEvents: AgentEventsService,
  ) {}

  async startMockRun(bugId: string, startAgentDto: StartAgentDto = {}) {
    const bug = await this.prisma.bug.findUnique({ where: { id: bugId } });

    if (!bug) {
      throw new NotFoundException(`Bug ${bugId} not found`);
    }

    if (bug.status === BugStatus.PROCESSING) {
      throw new BadRequestException(`Bug ${bugId} is already processing`);
    }

    if (bug.status === BugStatus.RESOLVED || bug.status === BugStatus.CANCELED) {
      throw new BadRequestException(`Bug ${bugId} cannot start agent from ${bug.status}`);
    }

    const run = await this.prisma.agentRun.create({
      data: {
        bugId: bug.id,
        status: AgentRunStatus.RUNNING,
        workspacePath: `/tmp/autofix/${bug.id}/mock`,
        branchName: `fix/agent-bug-${bug.id.slice(0, 8)}`,
        prompt: this.buildMockPrompt(bug),
        logs: this.formatLog('Mock Agent 任务已创建'),
        changedFiles: [],
      },
    });

    await this.prisma.bug.update({
      where: { id: bug.id },
      data: {
        status: BugStatus.PROCESSING,
        retryCount: { increment: 1 },
        prUrl: null,
        agentSummary: null,
      },
    });

    this.agentEvents.emit({
      type: 'run-created',
      bugId: bug.id,
      runId: run.id,
      status: AgentRunStatus.RUNNING,
      message: 'Mock Agent 任务已创建',
    });

    void this.runMockAgent(bug.id, run.id, startAgentDto.mockResult ?? 'SUCCESS');

    return run;
  }

  findRuns(bugId: string) {
    return this.prisma.agentRun.findMany({
      where: { bugId },
      orderBy: { startedAt: 'desc' },
    });
  }

  observeEvents(bugId: string) {
    return this.agentEvents.observe(bugId);
  }

  private async runMockAgent(bugId: string, runId: string, mockResult: MockAgentResult) {
    try {
      for (const step of MOCK_STEPS) {
        await this.sleep(700);
        await this.appendRunLog(runId, bugId, step);
      }

      if (mockResult === 'FAILED') {
        await this.failRun(bugId, runId, 'Mock Agent 模拟失败：验证命令未通过');
        return;
      }

      await this.completeRun(bugId, runId);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Mock Agent 执行异常';
      await this.failRun(bugId, runId, message);
    }
  }

  private async completeRun(bugId: string, runId: string) {
    const summary = 'Mock Agent 已完成缺陷分析、代码修复和验证。';

    await this.appendRunLog(runId, bugId, summary);
    await this.prisma.agentRun.update({
      where: { id: runId },
      data: {
        status: AgentRunStatus.SUCCESS,
        changedFiles: ['src/mock-fixed-file.ts'],
        finishedAt: new Date(),
      },
    });
    await this.prisma.bug.update({
      where: { id: bugId },
      data: {
        status: BugStatus.PR_READY,
        prUrl: `https://example.com/mock-pr/${bugId}`,
        agentSummary: summary,
      },
    });

    this.agentEvents.emit({
      type: 'status',
      bugId,
      runId,
      status: BugStatus.PR_READY,
      message: summary,
    });

    this.agentEvents.emit({
      type: 'finished',
      bugId,
      runId,
      status: AgentRunStatus.SUCCESS,
      message: summary,
    });
  }

  private async failRun(bugId: string, runId: string, message: string) {
    await this.appendRunLog(runId, bugId, message);
    await this.prisma.agentRun.update({
      where: { id: runId },
      data: {
        status: AgentRunStatus.FAILED,
        errorMessage: message,
        finishedAt: new Date(),
      },
    });
    await this.prisma.bug.update({
      where: { id: bugId },
      data: {
        status: BugStatus.FAILED,
        agentSummary: message,
      },
    });

    this.agentEvents.emit({
      type: 'status',
      bugId,
      runId,
      status: BugStatus.FAILED,
      message,
    });

    this.agentEvents.emit({
      type: 'finished',
      bugId,
      runId,
      status: AgentRunStatus.FAILED,
      message,
    });
  }

  private async appendRunLog(runId: string, bugId: string, message: string) {
    const run = await this.prisma.agentRun.findUnique({ where: { id: runId } });

    if (!run) {
      return;
    }

    const logLine = this.formatLog(message);

    await this.prisma.agentRun.update({
      where: { id: runId },
      data: {
        logs: `${run.logs}${logLine}`,
      },
    });

    this.agentEvents.emit({
      type: 'log',
      bugId,
      runId,
      message: logLine,
    });
  }

  private buildMockPrompt(bug: {
    title: string;
    description: string;
    reproduceSteps: string;
    expectedResult: string;
    actualResult: string;
    environment: string;
    repoUrl: string;
    targetBranch: string;
  }) {
    return [
      '[任务目标] 修复测试反馈的缺陷，并保持代码改动最小。',
      `[标题] ${bug.title}`,
      `[现象] ${bug.description}`,
      `[复现步骤] ${bug.reproduceSteps}`,
      `[期望结果] ${bug.expectedResult}`,
      `[实际结果] ${bug.actualResult}`,
      `[环境] ${bug.environment}`,
      `[仓库] ${bug.repoUrl}`,
      `[目标分支] ${bug.targetBranch}`,
    ].join('\n');
  }

  private formatLog(message: string) {
    return `[${new Date().toISOString()}] ${message}\n`;
  }

  private sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
