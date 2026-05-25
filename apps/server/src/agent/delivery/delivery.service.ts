import { Injectable } from '@nestjs/common';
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
};

@Injectable()
export class DeliveryService {
  async collectChangedFiles(workspacePath: string) {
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

    await runCommand('git', ['add', '--all'], { cwd: input.workspacePath });
    await runCommand('git', ['-c', 'user.name=AutoFix Agent', '-c', 'user.email=autofix-agent@example.local', 'commit', '-m', this.buildCommitMessage(input)], {
      cwd: input.workspacePath,
    });

    const commitSha = (await runCommand('git', ['rev-parse', 'HEAD'], { cwd: input.workspacePath })).stdout.trim();
    const branchUrl = await this.pushAndBuildBranchUrl(input.workspacePath, input.branchName);

    return {
      changedFiles,
      commitSha,
      branchUrl,
    } satisfies DeliveryResult;
  }

  private buildCommitMessage(input: DeliverInput) {
    return `fix: ${input.bugTitle} (${input.bugId.slice(0, 8)})`;
  }

  async deleteRemoteBranch(workspacePath: string, branchName: string) {
    await runCommand('git', ['push', 'origin', '--delete', branchName], { cwd: workspacePath });
  }

  private async pushAndBuildBranchUrl(workspacePath: string, branchName: string) {
    const remoteUrl = (await runCommand('git', ['remote', 'get-url', 'origin'], { cwd: workspacePath })).stdout.trim();

    await runCommand('git', ['push', '-u', 'origin', branchName], { cwd: workspacePath });

    return this.buildBranchUrl(remoteUrl, branchName);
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
}
