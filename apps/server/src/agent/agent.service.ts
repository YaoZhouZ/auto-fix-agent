import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AgentRunStatus, BugStatus } from '@prisma/client';
import { join } from 'node:path';
import { classifyFailureReason } from '../bugs/failure-reason';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { AgentEventsService } from './agent-events.service';
import { AgentTaskLockService } from './agent-task-lock.service';
import { DeliveryService } from './delivery/delivery.service';
import { PromptBuilderService } from './prompt/prompt-builder.service';
import { PreviewDeploymentService } from './preview/preview-deployment.service';
import { CodexExecRunnerService } from './runner/codex-exec-runner.service';
import { redactSensitiveText } from './log-redactor';
import { runCommand, runShellCommand } from './workspace/command-runner';
import { DependencyPreparationService } from './workspace/dependency-preparation.service';
import { WorkspaceService } from './workspace/workspace.service';

type AgentBug = {
  id: string;
  title: string;
  description: string;
  reproduceSteps: string;
  expectedResult: string;
  actualResult: string;
  environment: string;
  projectKey: string;
  projectVersionId: string | null;
  repoUrl: string;
  targetBranch: string;
  maxRetries: number;
  qaFeedback: string | null;
  agentSummary: string | null;
  attachments?: Array<{ originalName: string; mimeType: string; size: number; path: string }>;
};

type RuntimeProject = {
  projectKey: string;
  repoUrl: string;
  defaultBranch: string;
  validationCommands: string[];
  preview?: import('../projects/projects.config').PreviewConfig;
};

@Injectable()
export class AgentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly agentEvents: AgentEventsService,
    private readonly taskLocks: AgentTaskLockService,
    private readonly projectsService: ProjectsService,
    private readonly workspaceService: WorkspaceService,
    private readonly dependencyPreparation: DependencyPreparationService,
    private readonly promptBuilder: PromptBuilderService,
    private readonly codexExecRunner: CodexExecRunnerService,
    private readonly deliveryService: DeliveryService,
    private readonly previewDeploymentService: PreviewDeploymentService,
  ) {}

  async startRun(bugId: string) {
    const bug = await this.prisma.bug.findUnique({
      where: { id: bugId },
      include: {
        attachments: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!bug) {
      throw new NotFoundException(`Bug ${bugId} not found`);
    }

    if (bug.manualProcessing) {
      throw new BadRequestException(`Bug ${bugId} is already in manual intervention`);
    }

    if (bug.status === BugStatus.PROCESSING) {
      throw new BadRequestException(`Bug ${bugId} is already processing`);
    }

    if (bug.status === BugStatus.RESOLVED || bug.status === BugStatus.CANCELED) {
      throw new BadRequestException(`Bug ${bugId} cannot start agent from ${bug.status}`);
    }

    const releaseBugLock = this.taskLocks.acquireNow(
      AgentTaskLockService.bugLockKey(bug.id),
      `Agent 修复：${bug.title}`,
    );
    if (!releaseBugLock) {
      throw new BadRequestException(`Bug ${bugId} already has an active Agent task`);
    }

    try {
      const runId = crypto.randomUUID();
      const branchName = `fix/agent-bug-${bug.id.slice(0, 8)}-${runId.slice(0, 8)}`;
      const workspacePath = join('/tmp', 'autofix', bug.id, runId, 'repo');
      const runtimeProject = await this.resolveRuntimeProject(bug);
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
          logs: this.formatLog('Codex Runner 任务已创建'),
          changedFiles: [],
        },
      });

      await this.prisma.bug.update({
        where: { id: bug.id },
        data: {
          status: BugStatus.PROCESSING,
          manualProcessing: false,
          retryCount: { increment: 1 },
          prUrl: null,
          branchName: null,
          commitSha: null,
          reviewUrl: null,
          previewUrl: null,
          qaFeedback: null,
          agentSummary: null,
          failureReason: null,
          failureDetail: null,
        },
      });

      this.agentEvents.emit({
        type: 'run-created',
        bugId: bug.id,
        runId: run.id,
        status: AgentRunStatus.RUNNING,
        message: 'Codex Runner 任务已创建',
      });

      void this.runAgent({
        bug,
        runId: run.id,
        branchName,
        prompt,
        runtimeProject,
        releaseBugLock,
      });

      return run;
    } catch (error) {
      releaseBugLock();
      throw error;
    }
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
    releaseBugLock: () => void;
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
      await this.dependencyPreparation.prepare({
        workspacePath: workspace.repoPath,
        onLog: (message) => this.appendRunLog(input.runId, input.bug.id, message),
      });

      await this.runCodexAgent({
        bug: input.bug,
        runId: input.runId,
        branchName: input.branchName,
        workspacePath: workspace.repoPath,
        prompt: input.prompt,
        validationCommands: input.runtimeProject.validationCommands,
        preview: input.runtimeProject.preview,
        maxAttempts: input.bug.maxRetries,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Agent 执行异常';
      await this.failRun(input.bug.id, input.runId, message);
    } finally {
      input.releaseBugLock();
    }
  }

  private async runCodexAgent(input: {
    bug: AgentBug;
    runId: string;
    branchName: string;
    workspacePath: string;
    prompt: string;
    validationCommands: string[];
    preview?: import('../projects/projects.config').PreviewConfig;
    maxAttempts: number;
  }) {
    const maxAttempts = Math.max(1, input.maxAttempts || 1);
    let lastFailure = '';

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      await this.appendRunLog(input.runId, input.bug.id, `开始 Codex 修复尝试 ${attempt}/${maxAttempts}`);

      const prompt = lastFailure
        ? `${input.prompt}

[上一轮失败信息]
${lastFailure}
请基于失败原因重新修复。`
        : input.prompt;

      const result = await this.codexExecRunner.run({
        workspacePath: input.workspacePath,
        prompt,
        onLog: (message) => this.appendRunLog(input.runId, input.bug.id, message),
      });

      if (result.exitCode !== 0) {
        lastFailure = result.timedOut
          ? `Codex Exec 执行超时，退出码：${result.exitCode}`
          : `Codex Exec 执行失败，退出码：${result.exitCode}`;
        await this.appendRunLog(input.runId, input.bug.id, lastFailure);
        await this.resetWorkspace(input.runId, input.bug.id, input.workspacePath);
        continue;
      }

      const changedFiles = await this.deliveryService.collectChangedFiles(input.workspacePath);
      if (changedFiles.length === 0) {
        lastFailure = 'Codex Exec 未产生任何代码变更';
        await this.appendRunLog(input.runId, input.bug.id, lastFailure);
        await this.resetWorkspace(input.runId, input.bug.id, input.workspacePath);
        continue;
      }

      const validationResult = await this.runValidationCommands(
        input.runId,
        input.bug.id,
        input.workspacePath,
        input.validationCommands,
      );

      if (!validationResult.success) {
        lastFailure = validationResult.message;
        await this.resetWorkspace(input.runId, input.bug.id, input.workspacePath);
        continue;
      }

      await this.completeRun(input.bug.id, input.runId, result.lastMessage || 'Codex Exec 已完成修复。', input.bug.title, input.branchName, input.preview);
      return;
    }

    await this.failRun(input.bug.id, input.runId, lastFailure || 'Codex Exec 达到最大重试次数后仍未成功');
  }

  private async completeRun(bugId: string, runId: string, summary: string, bugTitle: string, branchName: string, preview?: import('../projects/projects.config').PreviewConfig) {
    await this.appendRunLog(runId, bugId, summary);
    const run = await this.prisma.agentRun.findUnique({ where: { id: runId } });
    if (!run) {
      await this.failRun(bugId, runId, 'AgentRun 不存在，无法交付修复分支');
      return;
    }

    const delivery = await this.deliveryService.deliver({
      workspacePath: run.workspacePath,
      branchName,
      bugId,
      bugTitle,
      summary,
    });

    await this.appendRunLog(runId, bugId, `修复分支已提交：${delivery.commitSha}`);
    await this.appendRunLog(runId, bugId, `修复分支已推送：${delivery.branchUrl}`);

    let previewUrl: string | null = null;
    try {
      const previewResult = await this.previewDeploymentService.deploy({
        preview,
        workspacePath: run.workspacePath,
        bugId,
        runId,
        branchName,
        commitSha: delivery.commitSha,
      });
      for (const log of previewResult.logs) {
        await this.appendRunLog(runId, bugId, log);
      }
      previewUrl = previewResult.previewUrl ?? null;
      if (!previewUrl) {
        throw new Error('预览部署未生成测试验收链接，请检查项目预览配置');
      }
      await this.appendRunLog(runId, bugId, `测试验收链接：${previewUrl}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : '预览部署失败';
      await this.appendRunLog(runId, bugId, `预览部署失败，未生成验收链接：${message}`);
      await this.cleanupFailedPreviewBranch(run.workspacePath, branchName, runId, bugId);
      await this.failRun(bugId, runId, message);
      return;
    }

    await this.prisma.agentRun.update({
      where: { id: runId },
      data: {
        status: AgentRunStatus.SUCCESS,
        changedFiles: delivery.changedFiles,
        finishedAt: new Date(),
      },
    });
    await this.prisma.bug.update({
      where: { id: bugId },
      data: {
        status: BugStatus.PENDING_QA,
        manualProcessing: false,
        prUrl: null,
        branchName,
        commitSha: delivery.commitSha,
        reviewUrl: null,
        previewUrl,
        qaFeedback: null,
        agentSummary: redactSensitiveText(summary),
        failureReason: null,
        failureDetail: null,
      },
    });

    this.agentEvents.emit({
      type: 'status',
      bugId,
      runId,
      status: BugStatus.PENDING_QA,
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


  private async cleanupFailedPreviewBranch(workspacePath: string, branchName: string, runId: string, bugId: string) {
    try {
      await this.deliveryService.deleteRemoteBranch(workspacePath, branchName);
      await this.appendRunLog(runId, bugId, `预览失败后已删除远端修复分支：${branchName}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : '删除远端修复分支失败';
      await this.appendRunLog(runId, bugId, `预览失败后远端修复分支清理失败，需人工清理：${message}`);
    }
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
        manualProcessing: false,
        agentSummary: redactSensitiveText(message),
        failureReason: classifyFailureReason(message),
        failureDetail: redactSensitiveText(message),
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

    const redactedMessage = redactSensitiveText(message);
    const logLine = this.formatLog(this.formatStageLog(run.startedAt, redactedMessage));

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
      projectVersionId: bug.projectVersionId,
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

  private async runValidationCommands(
    runId: string,
    bugId: string,
    workspacePath: string,
    validationCommands: string[],
  ) {
    if (validationCommands.length === 0) {
      await this.appendRunLog(runId, bugId, '未配置验证命令，跳过外层验证');
      return { success: true, message: '未配置验证命令' };
    }

    for (const command of validationCommands) {
      await this.appendRunLog(runId, bugId, `执行验证命令：${command}`);

      try {
        const result = await runShellCommand(command, { cwd: workspacePath });
        if (result.stdout.trim()) {
          await this.appendRunLog(runId, bugId, `[validation:stdout] ${result.stdout.trim()}`);
        }
        if (result.stderr.trim()) {
          await this.appendRunLog(runId, bugId, `[validation:stderr] ${result.stderr.trim()}`);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : `验证命令失败：${command}`;
        await this.appendRunLog(runId, bugId, message);
        return { success: false, message };
      }
    }

    await this.appendRunLog(runId, bugId, '所有验证命令执行通过');
    return { success: true, message: '验证通过' };
  }

  private async resetWorkspace(runId: string, bugId: string, workspacePath: string) {
    await this.appendRunLog(runId, bugId, '回滚工作区到本轮初始状态');

    try {
      await runCommand('git', ['reset', '--hard'], { cwd: workspacePath });
      await runCommand('git', ['clean', '-fd'], { cwd: workspacePath });
    } catch (error) {
      const message = error instanceof Error ? error.message : '工作区回滚失败';
      await this.appendRunLog(runId, bugId, message);
    }
  }


  private formatStageLog(startedAt: Date, message: string) {
    const stage = this.inferLogStage(message);
    const elapsedMs = Math.max(0, Date.now() - startedAt.getTime());
    return `[${stage}][+${this.formatDuration(elapsedMs)}] ${message}`;
  }

  private inferLogStage(message: string) {
    if (/工作区|clone|checkout|branch/.test(message)) {
      return '准备工作区';
    }

    if (/依赖|install|node_modules|package|lockfile/.test(message)) {
      return '依赖准备';
    }

    if (/Codex|AI|修复尝试|代码变更/.test(message)) {
      return 'Codex 修复';
    }

    if (/验证|validation|test|build/.test(message)) {
      return '验证';
    }

    if (/预览|验收链接|preview|deploy/.test(message)) {
      return '预览部署';
    }

    if (/交付|合并|PR|修复分支|commit|push/.test(message)) {
      return '自动合并';
    }

    if (/失败|错误|超时|异常/.test(message)) {
      return '失败诊断';
    }

    return '执行';
  }

  private formatDuration(durationMs: number) {
    if (durationMs < 1000) {
      return `${durationMs}ms`;
    }

    const seconds = Math.floor(durationMs / 1000);
    if (seconds < 60) {
      return `${seconds}s`;
    }

    const minutes = Math.floor(seconds / 60);
    return `${minutes}m${seconds % 60}s`;
  }

  private formatLog(message: string) {
    return `[${new Date().toISOString()}] ${message}\n`;
  }

  private sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
