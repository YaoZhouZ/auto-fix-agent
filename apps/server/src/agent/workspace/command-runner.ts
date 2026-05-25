import { spawn } from 'node:child_process';
import { redactSensitiveText } from '../log-redactor';

type RunCommandOptions = {
  cwd?: string;
  timeoutMs?: number;
};

type RunCommandResult = {
  stdout: string;
  stderr: string;
};

export function runCommand(command: string, args: string[], options: RunCommandOptions = {}) {
  return new Promise<RunCommandResult>((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let killTimer: NodeJS.Timeout | null = null;
    const timeout = options.timeoutMs
      ? setTimeout(() => {
          timedOut = true;
          child.kill('SIGTERM');
          killTimer = setTimeout(() => child.kill('SIGKILL'), 5000);
        }, options.timeoutMs)
      : null;

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    child.on('error', (error) => {
      if (timeout) {
        clearTimeout(timeout);
      }
      if (killTimer) {
        clearTimeout(killTimer);
      }
      reject(error);
    });
    child.on('close', (code) => {
      if (timeout) {
        clearTimeout(timeout);
      }
      if (killTimer) {
        clearTimeout(killTimer);
      }

      if (timedOut) {
        reject(new Error(redactSensitiveText(`${command} ${args.join(' ')} timed out after ${options.timeoutMs}ms`)));
        return;
      }

      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }

      reject(new Error(redactSensitiveText(`${command} ${args.join(' ')} failed with code ${code}: ${stderr || stdout}`)));
    });
  });
}

export function runShellCommand(command: string, options: RunCommandOptions = {}) {
  return runCommand('/bin/sh', ['-lc', command], options);
}
