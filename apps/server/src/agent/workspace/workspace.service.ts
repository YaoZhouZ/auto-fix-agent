import { Injectable } from '@nestjs/common';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { runCommand } from './command-runner';

type PrepareWorkspaceInput = {
  bugId: string;
  runId: string;
  repoUrl: string;
  targetBranch: string;
  branchName: string;
};

export type PreparedWorkspace = {
  repoPath: string;
};

@Injectable()
export class WorkspaceService {
  async prepare(input: PrepareWorkspaceInput) {
    const rootPath = join('/tmp', 'autofix', input.bugId, input.runId);
    const repoPath = join(rootPath, 'repo');

    await mkdir(rootPath, { recursive: true });
    await runCommand('git', ['clone', input.repoUrl, repoPath]);
    await runCommand('git', ['checkout', input.targetBranch], { cwd: repoPath });
    await runCommand('git', ['checkout', '-B', input.branchName], { cwd: repoPath });

    return { repoPath } satisfies PreparedWorkspace;
  }
}
