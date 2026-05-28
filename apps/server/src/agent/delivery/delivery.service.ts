import { Injectable } from '@nestjs/common';
import { access, readdir, rm } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCommand } from '../workspace/command-runner';

type DeliverInput = {
  workspacePath: string;
  branchName: string;
  bugId: string;
  bugTitle: string;
  summary: string;
};

export type DeliveryResult = {
  changedFiles: string[];
  commitSha: string;
  branchUrl: string;
  diffText: string | null;
  diffTooLarge: boolean;
};

const DEFAULT_MAX_DIFF_BYTES = 2 * 1024 * 1024;

@Injectable()
export class DeliveryService {
  async collectChangedFiles(workspacePath: string) {
    await this.cleanupInternalArtifacts(workspacePath);

    const result = await runCommand('git', ['status', '--porcelain'], { cwd: workspacePath }).catch(() => ({
      stdout: '',
      stderr: '',
    }));

    return result.stdout
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => line.slice(3).replace(/^.* -> /, '').trim())
      .filter((file) => Boolean(file) && !file.startsWith('.autofix-'));
  }

  async deliver(input: DeliverInput) {
    const changedFiles = await this.collectChangedFiles(input.workspacePath);

    if (changedFiles.length === 0) {
      throw new Error('没有检测到代码变更，无法提交修复分支');
    }

    await this.cleanupInternalArtifacts(input.workspacePath);
    await runCommand('git', ['add', '--all'], { cwd: input.workspacePath });
    await runCommand('git', ['-c', 'user.name=AutoFix Agent', '-c', 'user.email=autofix-agent@example.local', 'commit', '-m', this.buildCommitMessage(input)], {
      cwd: input.workspacePath,
    });

    const commitSha = (await runCommand('git', ['rev-parse', 'HEAD'], { cwd: input.workspacePath })).stdout.trim();
    const diffSnapshot = await this.collectCommitDiff(input.workspacePath, commitSha);
    const branchUrl = await this.pushBranch(input.workspacePath, input.branchName);

    return {
      changedFiles,
      commitSha,
      branchUrl,
      diffText: diffSnapshot.diffText,
      diffTooLarge: diffSnapshot.diffTooLarge,
    } satisfies DeliveryResult;
  }

  async cleanupInternalArtifacts(workspacePath: string) {
    const entries = await readdir(workspacePath).catch(() => []);
    await Promise.all(
      entries
        .filter((entry) => entry.startsWith('.autofix-'))
        .map((entry) => rm(join(workspacePath, entry), { recursive: true, force: true })),
    );
  }

  private buildCommitMessage(input: DeliverInput) {
    return `fix: ${input.bugTitle} (${input.bugId.slice(0, 8)})`;
  }

  async deleteRemoteBranch(workspacePath: string, branchName: string) {
    await runCommand('git', ['push', 'origin', '--delete', branchName], { cwd: workspacePath });
  }

  async pushBranch(workspacePath: string, branchName: string) {
    const remoteUrl = (await runCommand('git', ['remote', 'get-url', 'origin'], { cwd: workspacePath })).stdout.trim();

    await runCommand('git', ['push', '-u', 'origin', branchName], { cwd: workspacePath });

    return this.buildBranchUrl(remoteUrl, branchName);
  }

  async collectCommitDiff(workspacePath: string, commitSha: string) {
    const maxBytes = this.maxDiffBytes();
    const result = await runCommand('git', ['show', '--format=', '--find-renames', commitSha], {
      cwd: workspacePath,
      maxOutputBytes: maxBytes,
    });
    const diff = result.stdout.trim();

    if (result.outputTruncated) {
      return {
        diffText: [
          `diff --git a/变更过大 b/变更过大`,
          `--- a/变更过大`,
          `+++ b/变更过大`,
          `@@ -1 +1 @@`,
          `-代码变更超过 ${maxBytes} bytes，平台未保存完整 diff。`,
          `+请在本地检出修复分支查看完整代码变更。`,
        ].join('\n'),
        diffTooLarge: true,
      };
    }

    return {
      diffText: diff || null,
      diffTooLarge: false,
    };
  }

  async pushBranchToRepoUpstream(repoUrl: string, branchName: string) {
    const localRepoPath = await this.resolveLocalNonBareRepoPath(repoUrl);
    if (!localRepoPath) {
      return null;
    }

    await runCommand('git', ['push', '-u', 'origin', branchName], { cwd: localRepoPath });
    const remoteUrl = (await runCommand('git', ['remote', 'get-url', 'origin'], { cwd: localRepoPath })).stdout.trim();
    return {
      localRepoPath,
      remoteUrl,
    };
  }

  private buildBranchUrl(remoteUrl: string, branchName: string) {
    const githubPath = this.parseGithubPath(remoteUrl);
    if (githubPath) {
      return `https://github.com/${githubPath}/tree/${encodeURIComponent(branchName)}`;
    }

    const gitlabPath = this.parseGitlabPath(remoteUrl);
    if (gitlabPath) {
      return `https://gitlab.com/${gitlabPath}/-/tree/${encodeURIComponent(branchName)}`;
    }

    return `branch:${branchName}`;
  }

  private parseGithubPath(remoteUrl: string) {
    const sshMatch = remoteUrl.match(/^git@github\.com:([^/]+\/[^/]+?)(?:\.git)?$/);
    if (sshMatch) {
      return sshMatch[1];
    }

    const httpsMatch = remoteUrl.match(/^https:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?$/);
    return httpsMatch?.[1] ?? null;
  }

  private parseGitlabPath(remoteUrl: string) {
    const sshMatch = remoteUrl.match(/^git@gitlab\.com:(.+?)(?:\.git)?$/);
    if (sshMatch) {
      return sshMatch[1];
    }

    const httpsMatch = remoteUrl.match(/^https:\/\/gitlab\.com\/(.+?)(?:\.git)?$/);
    return httpsMatch?.[1] ?? null;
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

    const hasGitDir = await access(join(repoPath, '.git')).then(() => true).catch(() => false);
    return hasGitDir ? repoPath : null;
  }

  private maxDiffBytes() {
    const value = Number(process.env.AUTOFIX_MAX_DIFF_BYTES ?? DEFAULT_MAX_DIFF_BYTES);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : DEFAULT_MAX_DIFF_BYTES;
  }
}
