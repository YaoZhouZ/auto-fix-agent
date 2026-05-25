import { Injectable } from '@nestjs/common';
import { access, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { runCommand } from './command-runner';

type DependencyPreparationInput = {
  workspacePath: string;
  onLog: (message: string) => Promise<void> | void;
};

type DependencyStrategy = {
  label: string;
  command: string;
  args: string[];
};

@Injectable()
export class DependencyPreparationService {
  async prepare(input: DependencyPreparationInput) {
    if (process.env.AUTOFIX_SKIP_DEPENDENCY_PREPARE === '1') {
      await input.onLog('已跳过依赖准备：AUTOFIX_SKIP_DEPENDENCY_PREPARE=1');
      return;
    }

    if (!(await this.exists(input.workspacePath, 'package.json'))) {
      await input.onLog('未检测到 package.json，跳过依赖准备');
      return;
    }

    const strategy = await this.resolveStrategy(input.workspacePath);
    if (!strategy) {
      await input.onLog('未检测到 lockfile，跳过自动依赖准备，避免生成新的锁文件污染修复分支');
      return;
    }

    await mkdir(this.cacheRoot(), { recursive: true });
    await input.onLog(`检测到 ${strategy.label}，开始准备依赖：${strategy.command} ${strategy.args.join(' ')}`);

    const result = await runCommand(strategy.command, strategy.args, {
      cwd: input.workspacePath,
      timeoutMs: this.installTimeoutMs(),
    });

    if (result.stdout.trim()) {
      await input.onLog(`[dependency:stdout] ${this.compactOutput(result.stdout)}`);
    }
    if (result.stderr.trim()) {
      await input.onLog(`[dependency:stderr] ${this.compactOutput(result.stderr)}`);
    }

    await this.ensureGitCleanAfterInstall(input);
    await input.onLog('依赖准备完成，后续变更只统计 Codex 修复产生的代码差异');
  }

  private async resolveStrategy(workspacePath: string): Promise<DependencyStrategy | null> {
    if (await this.exists(workspacePath, 'pnpm-lock.yaml')) {
      return {
        label: 'pnpm-lock.yaml',
        command: 'pnpm',
        args: ['install', '--frozen-lockfile', '--store-dir', join(this.cacheRoot(), 'pnpm-store')],
      };
    }

    if (await this.exists(workspacePath, 'package-lock.json') || await this.exists(workspacePath, 'npm-shrinkwrap.json')) {
      return {
        label: 'npm lockfile',
        command: 'npm',
        args: ['ci', '--cache', join(this.cacheRoot(), 'npm-cache')],
      };
    }

    if (await this.exists(workspacePath, 'yarn.lock')) {
      return {
        label: 'yarn.lock',
        command: 'yarn',
        args: ['install', '--frozen-lockfile', '--cache-folder', join(this.cacheRoot(), 'yarn-cache')],
      };
    }

    if (await this.exists(workspacePath, 'bun.lock') || await this.exists(workspacePath, 'bun.lockb')) {
      return {
        label: 'bun lockfile',
        command: 'bun',
        args: ['install', '--frozen-lockfile'],
      };
    }

    return null;
  }

  private async ensureGitCleanAfterInstall(input: DependencyPreparationInput) {
    const status = await this.gitStatus(input.workspacePath);
    if (!status) {
      return;
    }

    if (status.split('\n').some((line) => line.includes('node_modules/'))) {
      await runCommand('git', ['reset', '--hard'], { cwd: input.workspacePath });
      await runCommand('git', ['clean', '-fd'], { cwd: input.workspacePath });
      throw new Error('依赖准备后 node_modules 出现在 Git 变更中，请先在目标仓库 .gitignore 中忽略 node_modules');
    }

    await input.onLog(`依赖准备产生非忽略文件变更，已回滚避免污染修复分支：\n${status}`);
    await runCommand('git', ['reset', '--hard'], { cwd: input.workspacePath });
    await runCommand('git', ['clean', '-fd'], { cwd: input.workspacePath });

    const nextStatus = await this.gitStatus(input.workspacePath);
    if (nextStatus) {
      throw new Error(`依赖准备后工作区仍不干净：\n${nextStatus}`);
    }
  }

  private async gitStatus(workspacePath: string) {
    const result = await runCommand('git', ['status', '--porcelain'], { cwd: workspacePath });
    return result.stdout.trim();
  }

  private async exists(workspacePath: string, file: string) {
    return access(join(workspacePath, file)).then(() => true).catch(() => false);
  }

  private cacheRoot() {
    return process.env.AUTOFIX_DEPENDENCY_CACHE_ROOT || '/tmp/autofix-dependency-cache';
  }

  private installTimeoutMs() {
    const value = Number(process.env.AUTOFIX_DEPENDENCY_INSTALL_TIMEOUT_MS || 10 * 60 * 1000);
    return Number.isFinite(value) && value > 0 ? value : 10 * 60 * 1000;
  }

  private compactOutput(output: string) {
    const text = output.trim();
    return text.length > 4000 ? `${text.slice(0, 4000)}\n...输出已截断` : text;
  }
}
