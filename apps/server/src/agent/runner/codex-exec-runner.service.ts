import { Injectable } from '@nestjs/common';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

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
  };
};

const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000;

@Injectable()
export class CodexExecRunnerService {
  async run(input: RunCodexInput) {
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
      const content = event.item?.content?.find((item) => item.text)?.text;
      const message = event.message || event.item?.text || content;

      if (message) {
        return `[codex:${event.type ?? event.item?.type ?? 'event'}] ${message}`;
      }

      return `[codex:${event.type ?? 'event'}] ${line}`;
    } catch {
      return line;
    }
  }
}
