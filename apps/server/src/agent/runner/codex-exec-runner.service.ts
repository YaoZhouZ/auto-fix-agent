import { Injectable } from '@nestjs/common';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { AgentTaskLockService } from '../agent-task-lock.service';

export type CodexExecResult = {
  exitCode: number | null;
  lastMessage: string;
  timedOut: boolean;
};

type RunCodexInput = {
  workspacePath: string;
  prompt: string;
  onLog: (message: string) => Promise<void>;
  logLabel?: string;
  lastMessageFileName?: string;
};

type CodexJsonEvent = {
  type?: string;
  message?: string;
  item?: {
    type?: string;
    text?: string;
    content?: Array<{ type?: string; text?: string }>;
    command?: string;
    exit_code?: number | null;
    status?: string;
    changes?: Array<{ path?: string; kind?: string }>;
  };
};

const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000;

@Injectable()
export class CodexExecRunnerService {
  constructor(private readonly taskLocks: AgentTaskLockService) {}

  async run(input: RunCodexInput) {
    return this.taskLocks.withCodexSlot(
      {
        label: input.logLabel ?? 'Codex CLI 任务',
        onWait: () => input.onLog('Codex 并发已达上限，任务进入等待队列'),
      },
      () => this.runWithSlot(input),
    );
  }

  private async runWithSlot(input: RunCodexInput) {
    const lastMessagePath = join(dirname(input.workspacePath), input.lastMessageFileName ?? 'codex-last-message.txt');

    await input.onLog(input.logLabel ?? '启动 Codex CLI 执行真实修复');

    const result = await this.spawnCodex(input, lastMessagePath);
    const lastMessage = await readFile(lastMessagePath, 'utf8').catch(() => '');

    return {
      ...result,
      lastMessage: lastMessage.trim(),
    } satisfies CodexExecResult;
  }

  private spawnCodex(input: RunCodexInput, lastMessagePath: string) {
    return new Promise<Omit<CodexExecResult, 'lastMessage'>>((resolve, reject) => {
      let timedOut = false;
      let stdoutBuffer = '';
      let stderrBuffer = '';
      const timeoutMs = Number(process.env.CODEX_EXEC_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
      const child = spawn(
        'codex',
        [
          'exec',
          '--cd',
          input.workspacePath,
          '--full-auto',
          '--json',
          '--output-last-message',
          lastMessagePath,
          '-',
        ],
        {
          cwd: input.workspacePath,
          env: process.env,
          stdio: ['pipe', 'pipe', 'pipe'],
        },
      );

      const timeout = setTimeout(() => {
        timedOut = true;
        void input.onLog(`Codex Exec 超时，已终止进程：${timeoutMs}ms`);
        child.kill('SIGTERM');
      }, timeoutMs);

      child.stdin.write(input.prompt);
      child.stdin.end();

      child.stdout.on('data', (chunk: Buffer) => {
        stdoutBuffer = this.consumeLines(`${stdoutBuffer}${chunk.toString()}`, (line) => {
          void input.onLog(this.formatJsonLine(line));
        });
      });

      child.stderr.on('data', (chunk: Buffer) => {
        stderrBuffer = this.consumeLines(`${stderrBuffer}${chunk.toString()}`, (line) => {
          void input.onLog(`[stderr] ${line}`);
        });
      });

      child.on('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });

      child.on('close', (exitCode) => {
        clearTimeout(timeout);

        if (stdoutBuffer.trim()) {
          void input.onLog(this.formatJsonLine(stdoutBuffer.trim()));
        }

        if (stderrBuffer.trim()) {
          void input.onLog(`[stderr] ${stderrBuffer.trim()}`);
        }

        resolve({ exitCode, timedOut });
      });
    });
  }

  private consumeLines(content: string, onLine: (line: string) => void) {
    const lines = content.split(/\r?\n/);
    const rest = lines.pop() ?? '';

    for (const line of lines) {
      if (line.trim()) {
        onLine(line.trim());
      }
    }

    return rest;
  }

  private formatJsonLine(line: string) {
    try {
      const event = JSON.parse(line) as CodexJsonEvent;
      const itemType = event.item?.type;
      const eventType = event.type ?? itemType ?? 'event';

      if (itemType === 'command_execution') {
        return this.formatCommandExecutionEvent(event);
      }

      if (itemType === 'file_change') {
        return this.formatFileChangeEvent(event);
      }

      const content = event.item?.content?.find((item) => item.text)?.text;
      const message = event.message || event.item?.text || content;

      if (message) {
        return `[codex:${eventType}] ${message}`;
      }

      return `[codex:${eventType}] ${this.formatEventSummary(event)}`;
    } catch {
      return line;
    }
  }

  private formatCommandExecutionEvent(event: CodexJsonEvent) {
    const command = this.compactText(event.item?.command || '未记录命令');
    const status = event.item?.status || 'unknown';
    const exitCode = event.item?.exit_code;
    const exitText = typeof exitCode === 'number' ? `，退出码：${exitCode}` : '';
    return `[codex:command_execution] 执行命令：${command}（状态：${status}${exitText}，输出已省略）`;
  }

  private formatFileChangeEvent(event: CodexJsonEvent) {
    const changes = event.item?.changes || [];
    if (changes.length === 0) {
      return '[codex:file_change] 文件变更已完成';
    }

    const summary = changes
      .slice(0, 8)
      .map((change) => `${change.kind ?? 'change'} ${this.normalizeWorkspacePath(change.path ?? '')}`)
      .join('；');
    const omitted = changes.length > 8 ? `；另有 ${changes.length - 8} 个文件` : '';
    return `[codex:file_change] ${summary}${omitted}`;
  }

  private formatEventSummary(event: CodexJsonEvent) {
    const status = event.item?.status ? `，状态：${event.item.status}` : '';
    return `事件：${event.type ?? event.item?.type ?? 'unknown'}${status}`;
  }

  private normalizeWorkspacePath(path: string) {
    return path.replace(/.*\/repo\//, '');
  }

  private compactText(text: string) {
    return text.replace(/\s+/g, ' ').trim().slice(0, 240);
  }
}
