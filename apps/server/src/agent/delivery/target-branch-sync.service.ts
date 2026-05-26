import { Injectable } from '@nestjs/common';
import { access } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MergeConflictFixService } from './merge-conflict-fix.service';
import { GitMergeService } from './git-merge.service';
import { MergeDeliveryInput } from './merge-delivery.types';
import { runCommand } from '../workspace/command-runner';

@Injectable()
export class TargetBranchSyncService {
  constructor(
    private readonly gitMergeService: GitMergeService,
    private readonly mergeConflictFixService: MergeConflictFixService,
  ) {}

  async pushTargetBranch(input: MergeDeliveryInput, runValidationCommands: (input: MergeDeliveryInput) => Promise<void>) {
    const localRepoPath = await this.resolveLocalNonBareRepoPath(input.repoUrl);
    let updateInsteadConfigured = false;
    const maxAttempts = this.pushRetryAttempts();

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await this.gitMergeService.runGit(input, ['push', 'origin', input.targetBranch], attempt === 1
          ? `推送目标分支 ${input.targetBranch}`
          : `重试推送目标分支 ${input.targetBranch} (${attempt}/${maxAttempts})`);
        if (localRepoPath) {
          await this.pushLocalRepoUpstream(input, localRepoPath, runValidationCommands);
        }
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : '推送目标分支失败';

        if (this.isCheckedOutBranchPushRejected(message) && localRepoPath && !updateInsteadConfigured) {
          updateInsteadConfigured = true;
          await this.gitMergeService.appendRunLog(input, `检测到本地非裸仓库正在 checkout 目标分支，启用 receive.denyCurrentBranch=updateInstead 后重试推送：${localRepoPath}`);
          await runCommand('git', ['config', 'receive.denyCurrentBranch', 'updateInstead'], { cwd: localRepoPath });
          continue;
        }

        if (this.isNonFastForwardPushRejected(message) && attempt < maxAttempts) {
          await this.gitMergeService.appendRunLog(input, `目标分支推送被拒绝，远端已有新提交，开始同步远端后重试：${message}`);
          await this.syncWorkspaceWithLatestOrigin(input, runValidationCommands);
          continue;
        }

        throw error;
      }
    }
  }

  private async syncWorkspaceWithLatestOrigin(input: MergeDeliveryInput, runValidationCommands: (input: MergeDeliveryInput) => Promise<void>) {
    const mergeRef = `origin/${input.targetBranch}`;
    const mergeMessage = this.buildRemoteSyncMessage(input, mergeRef);

    await this.gitMergeService.runGit(input, ['fetch', 'origin', `${input.targetBranch}:refs/remotes/origin/${input.targetBranch}`], `同步远端最新目标分支 ${mergeRef}`);

    try {
      await this.gitMergeService.runGit(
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
      await this.gitMergeService.appendRunLog(input, `同步远端最新目标分支产生冲突，进入 AI 冲突修复流程：${message}`);
      const result = await this.mergeConflictFixService.fix({
        bugId: input.bugId,
        runId: input.runId,
        workspacePath: input.workspacePath,
        targetBranch: input.targetBranch,
        branchName: input.branchName,
        mergeRef,
        mergeMessage,
        validationCommands: input.validationCommands,
        onLog: (log) => this.gitMergeService.appendRunLog(input, log),
      });
      await this.gitMergeService.appendRunLog(input, `AI 已解决远端同步冲突：attempts=${result.attempts}, files=${result.conflictFiles.join(', ')}`);
    }

    await runValidationCommands(input);
  }

  private async pushLocalRepoUpstream(input: MergeDeliveryInput, localRepoPath: string, runValidationCommands: (input: MergeDeliveryInput) => Promise<void>) {
    await this.gitMergeService.appendRunLog(input, `检测到项目仓库是本地非裸仓库，目标分支已同步到本地仓库：${localRepoPath}`);

    const upstream = await runCommand('git', ['rev-parse', '--abbrev-ref', `${input.targetBranch}@{upstream}`], { cwd: localRepoPath })
      .then((result) => result.stdout.trim())
      .catch(() => '');
    if (!upstream || !upstream.includes('/')) {
      await this.gitMergeService.appendRunLog(input, `本地项目仓库目标分支未配置 upstream，跳过真实远端推送：${input.targetBranch}`);
      return;
    }

    const [remoteName, ...remoteBranchParts] = upstream.split('/');
    const remoteBranch = remoteBranchParts.join('/');
    if (!remoteName || !remoteBranch) {
      throw new Error(`无法识别本地项目仓库 upstream：${upstream}`);
    }

    const maxAttempts = this.pushRetryAttempts();
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await this.gitMergeService.appendRunLog(input, `本地项目仓库已更新，继续推送到真实远端：${remoteName}/${remoteBranch}`);
        await this.gitMergeService.runLocalGit(input, localRepoPath, ['push', remoteName, `${input.targetBranch}:${remoteBranch}`], attempt === 1
          ? `推送本地项目仓库到真实远端 ${remoteName}/${remoteBranch}`
          : `重试推送本地项目仓库到真实远端 ${remoteName}/${remoteBranch} (${attempt}/${maxAttempts})`);
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : '推送本地项目仓库到真实远端失败';
        if (!this.isNonFastForwardPushRejected(message) || attempt >= maxAttempts) {
          throw error;
        }

        await this.gitMergeService.appendRunLog(input, `真实远端推送被拒绝，远端已有新提交，开始同步远端后重试：${message}`);
        await this.syncLocalRepoWithUpstream(input, localRepoPath, remoteName, remoteBranch, runValidationCommands);
      }
    }
  }

  private async syncLocalRepoWithUpstream(input: MergeDeliveryInput, localRepoPath: string, remoteName: string, remoteBranch: string, runValidationCommands: (input: MergeDeliveryInput) => Promise<void>) {
    const status = await runCommand('git', ['status', '--porcelain'], { cwd: localRepoPath }).then((result) => result.stdout.trim());
    if (status) {
      throw new Error(`本地项目仓库工作区不干净，无法自动同步真实远端：\n${status}`);
    }

    const mergeRef = `${remoteName}/${remoteBranch}`;
    const mergeMessage = this.buildRemoteSyncMessage(input, mergeRef);

    await this.gitMergeService.runLocalGit(input, localRepoPath, ['fetch', remoteName, `${remoteBranch}:refs/remotes/${remoteName}/${remoteBranch}`], `同步真实远端最新目标分支 ${mergeRef}`);
    await this.gitMergeService.runLocalGit(input, localRepoPath, ['checkout', input.targetBranch], `切换本地项目仓库到目标分支 ${input.targetBranch}`);

    try {
      await this.gitMergeService.runLocalGit(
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
      await this.gitMergeService.appendRunLog(input, `同步真实远端最新目标分支产生冲突，进入 AI 冲突修复流程：${message}`);
      const result = await this.mergeConflictFixService.fix({
        bugId: input.bugId,
        runId: input.runId,
        workspacePath: localRepoPath,
        targetBranch: input.targetBranch,
        branchName: input.branchName,
        mergeRef,
        mergeMessage,
        validationCommands: input.validationCommands,
        onLog: (log) => this.gitMergeService.appendRunLog(input, log),
      });
      await this.gitMergeService.appendRunLog(input, `AI 已解决真实远端同步冲突：attempts=${result.attempts}, files=${result.conflictFiles.join(', ')}`);
    }

    await runValidationCommands({
      ...input,
      workspacePath: localRepoPath,
    });
  }

  private pushRetryAttempts() {
    const value = Number(process.env.AUTOFIX_PUSH_RETRY_ATTEMPTS ?? 2);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 2;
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
}
