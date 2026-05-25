import { BadRequestException, Injectable } from '@nestjs/common';
import { AgentRunStatus, Bug } from '@prisma/client';
import { access, rm } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ProjectsService } from '../../projects/projects.service';
import { redactSensitiveText } from '../log-redactor';
import { AgentEventsService } from '../agent-events.service';
import { MergeConflictFixService } from './merge-conflict-fix.service';
import { runCommand, runShellCommand } from '../workspace/command-runner';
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
    private readonly projectsService: ProjectsService,
    private readonly mergeConflictFixService: MergeConflictFixService,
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

    const runtimeProject = await this.projectsService.resolveRuntimeConfig({
      projectKey: bug.projectKey,
      repoUrl: bug.repoUrl,
      targetBranch: bug.targetBranch,
      projectVersionId: bug.projectVersionId,
    });

    const input = {
      bugId: bug.id,
      runId: run.id,
      workspacePath: run.workspacePath,
      targetBranch: bug.targetBranch,
      branchName: bug.branchName,
      title: bug.title,
      validationCommands: runtimeProject.validationCommands,
      repoUrl: runtimeProject.repoUrl,
    };

    try {
      await this.appendRunLog(input, `开始最终交付：合并 ${input.branchName} -> ${input.targetBranch}`);
      await this.runGit(input, ['fetch', 'origin'], '同步远端分支信息');
      await this.runGit(input, ['checkout', input.targetBranch], `切换到目标分支 ${input.targetBranch}`);
      await this.runGit(input, ['pull', '--ff-only', 'origin', input.targetBranch], `快进同步 origin/${input.targetBranch}`);

      const mergeRef = await this.resolveMergeRef(input);
      await this.mergeBranch(input, mergeRef);
      await this.runValidationCommands(input);
      await this.pushTargetBranch(input);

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
      const message = redactSensitiveText(error instanceof Error ? error.message : '最终交付失败');
      await this.appendRunLog(input, `最终交付失败：${message}`);
      throw new BadRequestException(`验收通过失败，代码未完成自动合并：${message}`);
    }
  }

  private async pushTargetBranch(input: {
    bugId: string;
    runId: string;
    workspacePath: string;
    targetBranch: string;
    branchName: string;
    title: string;
    validationCommands: string[];
    repoUrl: string;
  }) {
    const localRepoPath = await this.resolveLocalNonBareRepoPath(input.repoUrl);
    let updateInsteadConfigured = false;
    const maxAttempts = this.pushRetryAttempts();

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await this.runGit(input, ['push', 'origin', input.targetBranch], attempt === 1
          ? `推送目标分支 ${input.targetBranch}`
          : `重试推送目标分支 ${input.targetBranch} (${attempt}/${maxAttempts})`);
        if (localRepoPath) {
          await this.pushLocalRepoUpstream(input, localRepoPath);
        }
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : '推送目标分支失败';

        if (this.isCheckedOutBranchPushRejected(message) && localRepoPath && !updateInsteadConfigured) {
          updateInsteadConfigured = true;
          await this.appendRunLog(input, `检测到本地非裸仓库正在 checkout 目标分支，启用 receive.denyCurrentBranch=updateInstead 后重试推送：${localRepoPath}`);
          await runCommand('git', ['config', 'receive.denyCurrentBranch', 'updateInstead'], { cwd: localRepoPath });
          continue;
        }

        if (this.isNonFastForwardPushRejected(message) && attempt < maxAttempts) {
          await this.appendRunLog(input, `目标分支推送被拒绝，远端已有新提交，开始同步远端后重试：${message}`);
          await this.syncWorkspaceWithLatestOrigin(input);
          continue;
        }

        throw error;
      }
    }
  }

  private pushRetryAttempts() {
    const value = Number(process.env.AUTOFIX_PUSH_RETRY_ATTEMPTS ?? 2);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 2;
  }

  private async syncWorkspaceWithLatestOrigin(input: {
    bugId: string;
    runId: string;
    workspacePath: string;
    targetBranch: string;
    branchName: string;
    title: string;
    validationCommands: string[];
  }) {
    const mergeRef = `origin/${input.targetBranch}`;
    const mergeMessage = this.buildRemoteSyncMessage(input, mergeRef);

    await this.runGit(input, ['fetch', 'origin', `${input.targetBranch}:refs/remotes/origin/${input.targetBranch}`], `同步远端最新目标分支 ${mergeRef}`);

    try {
      await this.runGit(
        input,
        ['-c', 'user.name=AutoFix Agent', '-c', 'user.email=autofix-agent@example.local', 'merge', '--no-ff', mergeRef, '-m', mergeMessage],
        `合并远端最新目标分支 ${mergeRef}`,
      );
    } catch (error) {
      const hasConflicts = await this.mergeConflictFixService.hasUnmergedFiles(input.workspacePath);
      if (!hasConflicts) {
        throw error;
      }

      const message = error instanceof Error ? error.message : '同步远端最新目标分支产生冲突';
      await this.appendRunLog(input, `同步远端最新目标分支产生冲突，进入 AI 冲突修复流程：${message}`);
      const result = await this.mergeConflictFixService.fix({
        bugId: input.bugId,
        runId: input.runId,
        workspacePath: input.workspacePath,
        targetBranch: input.targetBranch,
        branchName: input.branchName,
        mergeRef,
        mergeMessage,
        validationCommands: input.validationCommands,
        onLog: (log) => this.appendRunLog(input, log),
      });
      await this.appendRunLog(input, `AI 已解决远端同步冲突：attempts=${result.attempts}, files=${result.conflictFiles.join(', ')}`);
    }

    await this.runValidationCommands(input);
  }

  private async mergeBranch(input: {
    bugId: string;
    runId: string;
    workspacePath: string;
    targetBranch: string;
    branchName: string;
    title: string;
    validationCommands: string[];
  }, mergeRef: string) {
    const mergeMessage = this.buildMergeMessage(input);

    try {
      await this.runGit(
        input,
        ['-c', 'user.name=AutoFix Agent', '-c', 'user.email=autofix-agent@example.local', 'merge', '--no-ff', mergeRef, '-m', mergeMessage],
        `合并修复分支 ${mergeRef}`,
      );
      return;
    } catch (error) {
      const hasConflicts = await this.mergeConflictFixService.hasUnmergedFiles(input.workspacePath);
      if (!hasConflicts) {
        throw error;
      }

      const message = error instanceof Error ? error.message : 'git merge 产生冲突';
      await this.appendRunLog(input, `合并产生冲突，进入 AI 冲突修复流程：${message}`);
      const result = await this.mergeConflictFixService.fix({
        bugId: input.bugId,
        runId: input.runId,
        workspacePath: input.workspacePath,
        targetBranch: input.targetBranch,
        branchName: input.branchName,
        mergeRef,
        mergeMessage,
        validationCommands: input.validationCommands,
        onLog: (log) => this.appendRunLog(input, log),
      });
      await this.appendRunLog(input, `AI 冲突修复成功：attempts=${result.attempts}, files=${result.conflictFiles.join(', ')}`);
    }
  }


  private async runValidationCommands(input: {
    bugId: string;
    runId: string;
    workspacePath: string;
    validationCommands: string[];
  }) {
    if (input.validationCommands.length === 0) {
      await this.appendRunLog(input, '最终合并未配置验证命令，跳过最小验证');
      return;
    }

    for (const command of input.validationCommands) {
      await this.appendRunLog(input, `最终合并后执行最小验证命令：${command}`);
      const result = await runShellCommand(command, {
        cwd: input.workspacePath,
        timeoutMs: this.mergeValidationTimeoutMs(),
      });
      if (result.stdout.trim()) {
        await this.appendRunLog(input, `[merge-validation:stdout] ${result.stdout.trim()}`);
      }
      if (result.stderr.trim()) {
        await this.appendRunLog(input, `[merge-validation:stderr] ${result.stderr.trim()}`);
      }
    }
  }


  private mergeValidationTimeoutMs() {
    return Number(process.env.AUTOFIX_MERGE_VALIDATION_TIMEOUT_MS ?? 10 * 60 * 1000);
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

  private async pushLocalRepoUpstream(input: {
    bugId: string;
    runId: string;
    targetBranch: string;
    branchName: string;
    title: string;
    validationCommands: string[];
  }, localRepoPath: string) {
    const upstream = await runCommand('git', ['rev-parse', '--abbrev-ref', `${input.targetBranch}@{upstream}`], {
      cwd: localRepoPath,
    }).then((result) => result.stdout.trim()).catch(() => '');

    if (!upstream) {
      throw new Error(`本地项目仓库 ${input.targetBranch} 没有配置 upstream，无法继续推送到真实远端`);
    }

    const [remoteName, ...remoteBranchParts] = upstream.split('/');
    const remoteBranch = remoteBranchParts.join('/');
    if (!remoteName || !remoteBranch) {
      throw new Error(`无法识别本地项目仓库 upstream：${upstream}`);
    }

    const maxAttempts = this.pushRetryAttempts();
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await this.appendRunLog(input, `本地项目仓库已更新，继续推送到真实远端：${remoteName}/${remoteBranch}`);
        await this.runLocalGit(input, localRepoPath, ['push', remoteName, `${input.targetBranch}:${remoteBranch}`], attempt === 1
          ? `推送本地项目仓库到真实远端 ${remoteName}/${remoteBranch}`
          : `重试推送本地项目仓库到真实远端 ${remoteName}/${remoteBranch} (${attempt}/${maxAttempts})`);
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : '推送本地项目仓库到真实远端失败';
        if (!this.isNonFastForwardPushRejected(message) || attempt >= maxAttempts) {
          throw error;
        }

        await this.appendRunLog(input, `真实远端推送被拒绝，远端已有新提交，开始同步远端后重试：${message}`);
        await this.syncLocalRepoWithUpstream(input, localRepoPath, remoteName, remoteBranch);
      }
    }
  }

  private async syncLocalRepoWithUpstream(input: {
    bugId: string;
    runId: string;
    targetBranch: string;
    branchName: string;
    title: string;
    validationCommands: string[];
  }, localRepoPath: string, remoteName: string, remoteBranch: string) {
    const status = await runCommand('git', ['status', '--porcelain'], { cwd: localRepoPath }).then((result) => result.stdout.trim());
    if (status) {
      throw new Error(`本地项目仓库工作区不干净，无法自动同步真实远端：\n${status}`);
    }

    const mergeRef = `${remoteName}/${remoteBranch}`;
    const mergeMessage = this.buildRemoteSyncMessage(input, mergeRef);

    await this.runLocalGit(input, localRepoPath, ['fetch', remoteName, `${remoteBranch}:refs/remotes/${remoteName}/${remoteBranch}`], `同步真实远端最新目标分支 ${mergeRef}`);
    await this.runLocalGit(input, localRepoPath, ['checkout', input.targetBranch], `切换本地项目仓库到目标分支 ${input.targetBranch}`);

    try {
      await this.runLocalGit(
        input,
        localRepoPath,
        ['-c', 'user.name=AutoFix Agent', '-c', 'user.email=autofix-agent@example.local', 'merge', '--no-ff', mergeRef, '-m', mergeMessage],
        `合并真实远端最新目标分支 ${mergeRef}`,
      );
    } catch (error) {
      const hasConflicts = await this.mergeConflictFixService.hasUnmergedFiles(localRepoPath);
      if (!hasConflicts) {
        throw error;
      }

      const message = error instanceof Error ? error.message : '同步真实远端最新目标分支产生冲突';
      await this.appendRunLog(input, `同步真实远端最新目标分支产生冲突，进入 AI 冲突修复流程：${message}`);
      const result = await this.mergeConflictFixService.fix({
        bugId: input.bugId,
        runId: input.runId,
        workspacePath: localRepoPath,
        targetBranch: input.targetBranch,
        branchName: input.branchName,
        mergeRef,
        mergeMessage,
        validationCommands: input.validationCommands,
        onLog: (log) => this.appendRunLog(input, log),
      });
      await this.appendRunLog(input, `AI 已解决真实远端同步冲突：attempts=${result.attempts}, files=${result.conflictFiles.join(', ')}`);
    }

    await this.runValidationCommands({
      ...input,
      workspacePath: localRepoPath,
    });
  }

  private async runLocalGit(input: { bugId: string; runId: string }, cwd: string, args: string[], label: string) {
    await this.appendRunLog(input, `${label}：git ${args.join(' ')}`);
    const result = await runCommand('git', args, { cwd });

    if (result.stdout.trim()) {
      await this.appendRunLog(input, `[local-repo:stdout] ${result.stdout.trim()}`);
    }

    if (result.stderr.trim()) {
      await this.appendRunLog(input, `[local-repo:stderr] ${result.stderr.trim()}`);
    }

    return result;
  }

  private isCheckedOutBranchPushRejected(message: string) {
    return /refusing to update checked out branch|branch is currently checked out/i.test(message);
  }

  private isNonFastForwardPushRejected(message: string) {
    return /non-fast-forward|fetch first|stale info|updates were rejected|tip of your current branch is behind|failed to push some refs/i.test(message);
  }

  private buildRemoteSyncMessage(input: { bugId: string; title: string }, mergeRef: string) {
    return `sync: ${input.title} (${input.bugId.slice(0, 8)})\n\nMerge latest remote target: ${mergeRef}`;
  }

  private async resolveLocalNonBareRepoPath(repoUrl: string) {
    const trimmedUrl = repoUrl.trim();
    if (!trimmedUrl) {
      return null;
    }

    let repoPath: string;
    if (trimmedUrl.startsWith('file://')) {
      repoPath = fileURLToPath(trimmedUrl);
    } else if (isAbsolute(trimmedUrl) || trimmedUrl.startsWith('.')) {
      repoPath = resolve(trimmedUrl);
    } else {
      return null;
    }

    const gitDir = join(repoPath, '.git');
    const hasGitDir = await access(gitDir).then(() => true).catch(() => false);
    return hasGitDir ? repoPath : null;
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

    const logLine = `[${new Date().toISOString()}] ${redactSensitiveText(message)}\n`;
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
