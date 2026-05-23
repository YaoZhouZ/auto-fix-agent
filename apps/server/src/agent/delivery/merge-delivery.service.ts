import { BadRequestException, Injectable } from '@nestjs/common';
import { AgentRunStatus, Bug } from '@prisma/client';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { AgentEventsService } from '../agent-events.service';
import { runCommand } from '../workspace/command-runner';
import { PrismaService } from '../../prisma/prisma.service';

export type MergeDeliveryResult = {
  runId: string;
  workspacePath: string;
  targetBranch: string;
  branchName: string;
  remoteBranchDeleted: boolean;
  workspaceCleaned: boolean;
};

@Injectable()
export class MergeDeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly agentEvents: AgentEventsService,
  ) {}

  async mergeAcceptedBug(bug: Bug): Promise<MergeDeliveryResult> {
    const run = await this.prisma.agentRun.findFirst({
      where: {
        bugId: bug.id,
        status: AgentRunStatus.SUCCESS,
      },
      orderBy: { startedAt: 'desc' },
    });

    if (!bug.branchName) {
      throw new BadRequestException('验收通过失败：缺少修复分支 branchName，需要人工介入');
    }

    if (!bug.targetBranch) {
      throw new BadRequestException('验收通过失败：缺少目标分支 targetBranch，需要人工介入');
    }

    if (!run?.workspacePath) {
      throw new BadRequestException('验收通过失败：缺少成功 AgentRun 工作区，需要人工介入');
    }

    const input = {
      bugId: bug.id,
      runId: run.id,
      workspacePath: run.workspacePath,
      targetBranch: bug.targetBranch,
      branchName: bug.branchName,
      title: bug.title,
    };

    try {
      await this.appendRunLog(input, `开始最终交付：合并 ${input.branchName} -> ${input.targetBranch}`);
      await this.runGit(input, ['fetch', 'origin'], '同步远端分支信息');
      await this.runGit(input, ['checkout', input.targetBranch], `切换到目标分支 ${input.targetBranch}`);
      await this.runGit(input, ['pull', '--ff-only', 'origin', input.targetBranch], `快进同步 origin/${input.targetBranch}`);

      const mergeRef = await this.resolveMergeRef(input);
      await this.runGit(
        input,
        ['-c', 'user.name=AutoFix Agent', '-c', 'user.email=autofix-agent@example.local', 'merge', '--no-ff', mergeRef, '-m', this.buildMergeMessage(input)],
        `合并修复分支 ${mergeRef}`,
      );
      await this.runGit(input, ['push', 'origin', input.targetBranch], `推送目标分支 ${input.targetBranch}`);

      const remoteBranchDeleted = await this.deleteRemoteBranch(input);
      const workspaceCleaned = await this.cleanupWorkspace(input);
      await this.appendRunLog(input, workspaceCleaned
        ? '最终交付完成：目标分支已更新，本地工作区已清理'
        : '最终交付完成：目标分支已更新，本地工作区清理失败，需人工清理');

      return {
        runId: input.runId,
        workspacePath: input.workspacePath,
        targetBranch: input.targetBranch,
        branchName: input.branchName,
        remoteBranchDeleted,
        workspaceCleaned,
      } satisfies MergeDeliveryResult;
    } catch (error) {
      const message = error instanceof Error ? error.message : '最终交付失败';
      await this.appendRunLog(input, `最终交付失败：${message}`);
      throw new BadRequestException(`验收通过失败，代码未完成自动合并：${message}`);
    }
  }

  private async resolveMergeRef(input: {
    bugId: string;
    runId: string;
    workspacePath: string;
    branchName: string;
  }) {
    const localBranch = await runCommand('git', ['show-ref', '--verify', `refs/heads/${input.branchName}`], {
      cwd: input.workspacePath,
    }).then(() => input.branchName).catch(() => null);

    if (localBranch) {
      await this.appendRunLog(input, `使用本地修复分支合并：${localBranch}`);
      return localBranch;
    }

    const remoteRef = `origin/${input.branchName}`;
    const remoteBranch = await runCommand('git', ['show-ref', '--verify', `refs/remotes/${remoteRef}`], {
      cwd: input.workspacePath,
    }).then(() => remoteRef).catch(() => null);

    if (remoteBranch) {
      await this.appendRunLog(input, `使用远端修复分支合并：${remoteBranch}`);
      return remoteBranch;
    }

    throw new Error(`找不到修复分支：${input.branchName}`);
  }

  private async deleteRemoteBranch(input: {
    bugId: string;
    runId: string;
    workspacePath: string;
    branchName: string;
  }) {
    try {
      await this.runGit(input, ['push', 'origin', '--delete', input.branchName], `删除远端修复分支 ${input.branchName}`);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : '删除远端修复分支失败';
      await this.appendRunLog(input, `远端修复分支删除失败，需人工清理：${message}`);
      return false;
    }
  }

  private async cleanupWorkspace(input: {
    bugId: string;
    runId: string;
  }) {
    const workspaceRoot = join('/tmp', 'autofix', input.bugId);

    try {
      await rm(workspaceRoot, { recursive: true, force: true });
      await this.appendRunLog(input, `已清理本地工作区：${workspaceRoot}`);
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : '本地工作区清理失败';
      await this.appendRunLog(input, `本地工作区清理失败，需人工清理：${message}`);
      return false;
    }
  }

  private async runGit(input: {
    bugId: string;
    runId: string;
    workspacePath: string;
  }, args: string[], label: string) {
    await this.appendRunLog(input, `${label}：git ${args.join(' ')}`);
    const result = await runCommand('git', args, { cwd: input.workspacePath });

    if (result.stdout.trim()) {
      await this.appendRunLog(input, `[merge:stdout] ${result.stdout.trim()}`);
    }

    if (result.stderr.trim()) {
      await this.appendRunLog(input, `[merge:stderr] ${result.stderr.trim()}`);
    }

    return result;
  }

  private async appendRunLog(input: { bugId: string; runId: string }, message: string) {
    const run = await this.prisma.agentRun.findUnique({ where: { id: input.runId } });
    if (!run) {
      return;
    }

    const logLine = `[${new Date().toISOString()}] ${message}\n`;
    await this.prisma.agentRun.update({
      where: { id: input.runId },
      data: {
        logs: `${run.logs}${logLine}`,
      },
    });

    this.agentEvents.emit({
      type: 'log',
      bugId: input.bugId,
      runId: input.runId,
      message: logLine,
    });
  }

  private buildMergeMessage(input: { bugId: string; title: string; branchName: string }) {
    return `merge: ${input.title} (${input.bugId.slice(0, 8)})\n\nSource branch: ${input.branchName}`;
  }
}
