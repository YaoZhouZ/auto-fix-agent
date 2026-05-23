import { Injectable } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import { CodexExecRunnerService } from '../runner/codex-exec-runner.service';
import { runCommand, runShellCommand } from '../workspace/command-runner';

export type MergeConflictFixInput = {
  bugId: string;
  runId: string;
  workspacePath: string;
  targetBranch: string;
  branchName: string;
  mergeRef: string;
  mergeMessage: string;
  validationCommands: string[];
  onLog: (message: string) => Promise<void>;
};

export type MergeConflictFixResult = {
  conflictFiles: string[];
  attempts: number;
};

const DEFAULT_MAX_ATTEMPTS = 2;
const MAX_FILE_CONTEXT_CHARS = 12000;
const DISALLOWED_FILENAMES = new Set([
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'bun.lockb',
]);
const DISALLOWED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.pdf',
  '.zip',
  '.gz',
  '.tar',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.mp4',
  '.mov',
  '.mp3',
]);

@Injectable()
export class MergeConflictFixService {
  constructor(private readonly codexExecRunner: CodexExecRunnerService) {}

  async fix(input: MergeConflictFixInput): Promise<MergeConflictFixResult> {
    const conflictFiles = await this.collectConflictFiles(input.workspacePath);
    if (conflictFiles.length === 0) {
      throw new Error('git merge 失败，但未检测到冲突文件');
    }

    this.assertFixableFiles(conflictFiles);
    await input.onLog(`检测到合并冲突文件：${conflictFiles.join(', ')}`);

    const protectedSnapshot = await this.createProtectedSnapshot(input.workspacePath, conflictFiles);
    const maxAttempts = Math.max(1, Number(process.env.MERGE_CONFLICT_FIX_MAX_ATTEMPTS ?? DEFAULT_MAX_ATTEMPTS));
    let lastFailure = '';

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      await input.onLog(`开始 AI 冲突修复尝试 ${attempt}/${maxAttempts}`);

      const prompt = await this.buildPrompt(input, conflictFiles, lastFailure);
      const result = await this.codexExecRunner.run({
        workspacePath: input.workspacePath,
        prompt,
        logLabel: '启动 Codex CLI 执行合并冲突修复',
        lastMessageFileName: 'codex-merge-conflict-last-message.txt',
        onLog: async (message) => input.onLog(`[merge-conflict] ${message}`),
      });

      if (result.exitCode !== 0) {
        lastFailure = result.timedOut
          ? `Codex 冲突修复超时，退出码：${result.exitCode}`
          : `Codex 冲突修复失败，退出码：${result.exitCode}`;
        await input.onLog(lastFailure);
        continue;
      }

      const unauthorizedFiles = await this.collectUnauthorizedChangedPaths(input.workspacePath, conflictFiles, protectedSnapshot);
      if (unauthorizedFiles.length > 0) {
        lastFailure = `AI 修改了冲突范围外文件：${unauthorizedFiles.join(', ')}`;
        await input.onLog(lastFailure);
        continue;
      }

      const filesWithMarkers = await this.collectFilesWithConflictMarkers(input.workspacePath, conflictFiles);
      if (filesWithMarkers.length > 0) {
        lastFailure = `仍存在冲突标记：${filesWithMarkers.join(', ')}`;
        await input.onLog(lastFailure);
        continue;
      }

      await runCommand('git', ['add', '--', ...conflictFiles], { cwd: input.workspacePath });
      const remainingUnmerged = await this.collectConflictFiles(input.workspacePath);
      if (remainingUnmerged.length > 0) {
        lastFailure = `仍存在未解决冲突文件：${remainingUnmerged.join(', ')}`;
        await input.onLog(lastFailure);
        await this.unstageFiles(input.workspacePath, conflictFiles);
        continue;
      }

      const validationResult = await this.runValidationCommands(input, conflictFiles);
      if (!validationResult.success) {
        lastFailure = validationResult.message;
        await this.unstageFiles(input.workspacePath, conflictFiles);
        continue;
      }

      await runCommand(
        'git',
        ['-c', 'user.name=AutoFix Agent', '-c', 'user.email=autofix-agent@example.local', 'commit', '-m', input.mergeMessage],
        { cwd: input.workspacePath },
      );
      await input.onLog(`AI 冲突修复完成并提交 merge commit，冲突文件：${conflictFiles.join(', ')}`);

      return {
        conflictFiles,
        attempts: attempt,
      } satisfies MergeConflictFixResult;
    }

    throw new Error(`AI 冲突修复失败，已达到最大尝试次数：${lastFailure || '未知原因'}`);
  }

  async hasUnmergedFiles(workspacePath: string) {
    return (await this.collectConflictFiles(workspacePath)).length > 0;
  }

  private async collectConflictFiles(workspacePath: string) {
    const result = await runCommand('git', ['diff', '--name-only', '--diff-filter=U'], { cwd: workspacePath }).catch(() => ({
      stdout: '',
      stderr: '',
    }));

    return result.stdout
      .split('\n')
      .map((file) => file.trim())
      .filter(Boolean);
  }

  private async createProtectedSnapshot(workspacePath: string, conflictFiles: string[]) {
    const changedPaths = await this.collectChangedPaths(workspacePath);
    const conflictFileSet = new Set(conflictFiles);
    const protectedPaths = changedPaths.filter((file) => !conflictFileSet.has(file));
    const snapshots = new Map<string, string>();

    for (const file of protectedPaths) {
      snapshots.set(file, await this.createPathSnapshot(workspacePath, file));
    }

    return snapshots;
  }

  private async collectUnauthorizedChangedPaths(workspacePath: string, conflictFiles: string[], protectedSnapshot: Map<string, string>) {
    const changedPaths = await this.collectChangedPaths(workspacePath);
    const conflictFileSet = new Set(conflictFiles);
    const unauthorizedPaths: string[] = [];

    for (const file of changedPaths) {
      if (conflictFileSet.has(file)) {
        continue;
      }

      const beforeSnapshot = protectedSnapshot.get(file);
      if (!beforeSnapshot) {
        unauthorizedPaths.push(file);
        continue;
      }

      const afterSnapshot = await this.createPathSnapshot(workspacePath, file);
      if (afterSnapshot !== beforeSnapshot) {
        unauthorizedPaths.push(file);
      }
    }

    return unauthorizedPaths;
  }

  private async collectChangedPaths(workspacePath: string) {
    const [unstaged, staged, untracked] = await Promise.all([
      runCommand('git', ['diff', '--name-only'], { cwd: workspacePath }).then((result) => result.stdout).catch(() => ''),
      runCommand('git', ['diff', '--name-only', '--cached'], { cwd: workspacePath }).then((result) => result.stdout).catch(() => ''),
      runCommand('git', ['ls-files', '--others', '--exclude-standard'], { cwd: workspacePath }).then((result) => result.stdout).catch(() => ''),
    ]);

    return Array.from(new Set([...this.parsePathLines(unstaged), ...this.parsePathLines(staged), ...this.parsePathLines(untracked)]));
  }

  private parsePathLines(paths: string) {
    return paths
      .split('\n')
      .map((file) => file.trim())
      .filter(Boolean);
  }

  private async createPathSnapshot(workspacePath: string, file: string) {
    const [worktreeHash, indexHash] = await Promise.all([
      runCommand('git', ['hash-object', '--', file], { cwd: workspacePath }).then((result) => result.stdout.trim()).catch(() => '<missing-worktree>'),
      runCommand('git', ['rev-parse', `:${file}`], { cwd: workspacePath }).then((result) => result.stdout.trim()).catch(() => '<missing-index>'),
    ]);

    return `${worktreeHash}:${indexHash}`;
  }

  private assertFixableFiles(files: string[]) {
    const disallowedFiles = files.filter((file) => this.isDisallowedFile(file));
    if (disallowedFiles.length > 0) {
      throw new Error(`冲突文件不适合 AI 自动修复，请人工处理：${disallowedFiles.join(', ')}`);
    }
  }

  private isDisallowedFile(file: string) {
    const fileName = basename(file);
    return fileName.startsWith('.env') || DISALLOWED_FILENAMES.has(fileName) || DISALLOWED_EXTENSIONS.has(extname(file).toLowerCase());
  }

  private async collectFilesWithConflictMarkers(workspacePath: string, files: string[]) {
    const filesWithMarkers: string[] = [];

    for (const file of files) {
      const content = await readFile(`${workspacePath}/${file}`, 'utf8').catch(() => '');
      if (content.includes('<<<<<<<') || content.includes('=======') || content.includes('>>>>>>>')) {
        filesWithMarkers.push(file);
      }
    }

    return filesWithMarkers;
  }

  private async buildPrompt(input: MergeConflictFixInput, conflictFiles: string[], lastFailure: string) {
    const status = await runCommand('git', ['status', '--short'], { cwd: input.workspacePath }).then((result) => result.stdout).catch(() => '');
    const combinedDiff = await runCommand('git', ['diff', '--cc', '--', ...conflictFiles], { cwd: input.workspacePath }).then((result) => result.stdout).catch(() => '');
    const fileContexts = await Promise.all(conflictFiles.map((file) => this.buildFileContext(input.workspacePath, file)));

    return `你是 AutoFix Agent 的“Git 合并冲突修复器”。当前仓库正在将修复分支合并到目标分支时发生冲突，请只解决这些冲突。

硬性要求：
- 只允许修改冲突文件：${conflictFiles.join(', ')}
- 不允许新增文件、删除文件、重构无关代码、修改非冲突文件。
- 不允许执行 git commit、git push、删除分支或结束合并；平台会在验证通过后完成这些动作。
- 必须移除所有 <<<<<<<、=======、>>>>>>> 冲突标记。
- 需要同时保留目标分支和修复分支中合理的业务意图，不能简单整段丢弃某一侧。
- 如果不确定，应做最小修改，保持现有代码风格。

分支信息：
- 目标分支：${input.targetBranch}
- 修复分支：${input.branchName}
- 合并引用：${input.mergeRef}

${lastFailure ? `[上一轮失败]\n${lastFailure}\n` : ''}
[git status --short]
${status || '(empty)'}

[combined diff]
${combinedDiff || '(empty)'}

[冲突文件内容]
${fileContexts.join('\n\n')}

请直接修改工作区中的冲突文件，完成后简要说明处理策略。`;
  }

  private async buildFileContext(workspacePath: string, file: string) {
    const content = await readFile(`${workspacePath}/${file}`, 'utf8').catch(() => '[无法读取文件内容]');
    const truncated = content.length > MAX_FILE_CONTEXT_CHARS
      ? `${content.slice(0, MAX_FILE_CONTEXT_CHARS)}\n... [内容过长已截断]`
      : content;

    return `--- ${file} ---\n${truncated}`;
  }

  private async runValidationCommands(input: MergeConflictFixInput, conflictFiles: string[]) {
    if (input.validationCommands.length === 0) {
      await input.onLog('冲突修复未配置验证命令，跳过外层验证');
      return { success: true, message: '未配置验证命令' };
    }

    for (const command of input.validationCommands) {
      await input.onLog(`冲突修复后执行验证命令：${command}`);

      try {
        const result = await runShellCommand(command, { cwd: input.workspacePath });
        if (result.stdout.trim()) {
          await input.onLog(`[merge-conflict-validation:stdout] ${result.stdout.trim()}`);
        }
        if (result.stderr.trim()) {
          await input.onLog(`[merge-conflict-validation:stderr] ${result.stderr.trim()}`);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : '冲突修复验证失败';
        await input.onLog(`冲突修复验证失败，文件保持待分析状态：${conflictFiles.join(', ')}`);
        return { success: false, message };
      }
    }

    return { success: true, message: '冲突修复验证通过' };
  }

  private async unstageFiles(workspacePath: string, files: string[]) {
    await runCommand('git', ['reset', 'HEAD', '--', ...files], { cwd: workspacePath }).catch(() => null);
  }
}
