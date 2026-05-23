import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AgentRunStatus, BugStatus } from '@prisma/client';
import { join } from 'node:path';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { AgentEventsService } from './agent-events.service';
import { AgentRunnerType, MockAgentResult, StartAgentDto } from './dto/start-agent.dto';
import { PromptBuilderService } from './prompt/prompt-builder.service';
import { CodexExecRunnerService } from './runner/codex-exec-runner.service';
import { runCommand } from './workspace/command-runner';
import { WorkspaceService } from './workspace/workspace.service';

const MOCK_STEPS = [
  '接收缺陷单，准备分析上下文',
  '读取项目配置和目标分支信息',
  '组装 Codex CLI Prompt',
  '模拟执行代码定位和修复',
  '模拟运行验证命令',
];

type AgentBug = {
  id: string;
  title: string;
  description: string;
  reproduceSteps: string;
  expectedResult: string;
  actualResult: string;
  environment: string;
  projectKey: string;
  repoUrl: string;
  targetBranch: string;
};

type RuntimeProject = {
  projectKey: string;
  repoUrl: string;
  defaultBranch: string;
  validationCommands: string[];
};

@Injectable()
export class AgentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly agentEvents: AgentEventsService,
    private readonly projectsService: ProjectsService,
    private readonly workspaceService: WorkspaceService,
    private readonly promptBuilder: PromptBuilderService,
    private readonly codexExecRunner: CodexExecRunnerService,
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

    const runId = crypto.randomUUID();
    const branchName = `fix/agent-bug-${bug.id.slice(0, 8)}-${runId.slice(0, 8)}`;
    const workspacePath = join('/tmp', 'autofix', bug.id, runId, 'repo');
    const runtimeProject = this.resolveRuntimeProject(bug);
    const runner = startAgentDto.runner ?? 'MOCK';
    const prompt = this.promptBuilder.build({
      ...bug,
      repoUrl: runtimeProject.repoUrl,
      targetBranch: bug.targetBranch || runtimeProject.defaultBranch,
      validationCommands: runtimeProject.validationCommands,
    });

    const run = await this.prisma.agentRun.create({
      data: {
        id: runId,
        bugId: bug.id,
        status: AgentRunStatus.RUNNING,
        workspacePath,
        branchName,
        prompt,
        logs: this.formatLog(`${runner} Runner 任务已创建`),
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
      message: `${runner} Runner 任务已创建`,
    });

    void this.runAgent({
      bug,
      runId: run.id,
      branchName,
      prompt,
      runtimeProject,
      runner,
      mockResult: startAgentDto.mockResult ?? 'SUCCESS',
    });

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

  private async runAgent(input: {
    bug: AgentBug;
    runId: string;
    branchName: string;
    prompt: string;
    runtimeProject: RuntimeProject;
    runner: AgentRunnerType;
    mockResult: MockAgentResult;
  }) {
    try {
      if (!input.runtimeProject.repoUrl) {
        throw new BadRequestException(`Bug ${input.bug.id} has no repoUrl configured`);
      }

      const workspace = await this.workspaceService.prepare({
        bugId: input.bug.id,
        runId: input.runId,
        repoUrl: input.runtimeProject.repoUrl,
        targetBranch: input.bug.targetBranch || input.runtimeProject.defaultBranch,
        branchName: input.branchName,
      });

      await this.prisma.agentRun.update({
        where: { id: input.runId },
        data: {
          workspacePath: workspace.repoPath,
        },
      });

      await this.appendRunLog(input.runId, input.bug.id, `工作区已准备完成：${workspace.repoPath}`);

      if (input.runner === 'CODEX') {
        await this.runCodexAgent(input.bug.id, input.runId, workspace.repoPath, input.prompt);
        return;
      }

      await this.runMockAgent(input.bug.id, input.runId, input.mockResult);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Agent 执行异常';
      await this.failRun(input.bug.id, input.runId, message);
    }
  }

  private async runMockAgent(bugId: string, runId: string, mockResult: MockAgentResult) {
    for (const step of MOCK_STEPS) {
      await this.sleep(700);
      await this.appendRunLog(runId, bugId, step);
    }

    if (mockResult === 'FAILED') {
      await this.failRun(bugId, runId, 'Mock Agent 模拟失败：验证命令未通过');
      return;
    }

    await this.completeRun(bugId, runId, 'Mock Agent 已完成缺陷分析、代码修复和验证。');
  }

  private async runCodexAgent(bugId: string, runId: string, workspacePath: string, prompt: string) {
    const result = await this.codexExecRunner.run({
      workspacePath,
      prompt,
      onLog: (message) => this.appendRunLog(runId, bugId, message),
    });

    if (result.exitCode !== 0) {
      const reason = result.timedOut
        ? `Codex Exec 执行超时，退出码：${result.exitCode}`
        : `Codex Exec 执行失败，退出码：${result.exitCode}`;
      await this.failRun(bugId, runId, reason);
      return;
    }

    await this.completeRun(bugId, runId, result.lastMessage || 'Codex Exec 已完成修复。');
  }

  private async completeRun(bugId: string, runId: string, summary: string) {
    await this.appendRunLog(runId, bugId, summary);
    await this.prisma.agentRun.update({
      where: { id: runId },
      data: {
        status: AgentRunStatus.SUCCESS,
        changedFiles: await this.collectChangedFiles(runId),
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
    if (!message) {
      return;
    }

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

  private resolveRuntimeProject(bug: AgentBug) {
    return this.projectsService.resolveRuntimeConfig({
      projectKey: bug.projectKey,
      repoUrl: bug.repoUrl,
      targetBranch: bug.targetBranch,
    });
  }

  private async collectChangedFiles(runId: string) {
    const run = await this.prisma.agentRun.findUnique({ where: { id: runId } });
    if (!run) {
      return [];
    }

    const result = await runCommand('git', ['diff', '--name-only'], { cwd: run.workspacePath }).catch(() => ({
      stdout: '',
      stderr: '',
    }));

    return result.stdout
      .split('\n')
      .map((file) => file.trim())
      .filter(Boolean);
  }

  private formatLog(message: string) {
    return `[${new Date().toISOString()}] ${message}\n`;
  }

  private sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
