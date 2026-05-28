import { spawn } from 'node:child_process';
import { redactSensitiveText } from '../log-redactor';

type RunCommandOptions = {
  cwd?: string;
  timeoutMs?: number;
  maxOutputBytes?: number;
};

type RunCommandResult = {
  stdout: string;
  stderr: string;
  outputTruncated: boolean;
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
    let outputTruncated = false;
    let outputBytes = 0;
    let killTimer: NodeJS.Timeout | null = null;
    const timeout = options.timeoutMs
      ? setTimeout(() => {
          timedOut = true;
          child.kill('SIGTERM');
          killTimer = setTimeout(() => child.kill('SIGKILL'), 5000);
        }, options.timeoutMs)
      : null;

    child.stdout.on('data', (chunk: Buffer) => {
      appendOutput('stdout', chunk);
    });

    child.stderr.on('data', (chunk: Buffer) => {
      appendOutput('stderr', chunk);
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

      if (outputTruncated) {
        resolve({ stdout, stderr, outputTruncated });
        return;
      }

      if (code === 0) {
        resolve({ stdout, stderr, outputTruncated });
        return;
      }

      reject(new Error(redactSensitiveText(`${command} ${args.join(' ')} failed with code ${code}: ${stderr || stdout}`)));
    });

    function appendOutput(target: 'stdout' | 'stderr', chunk: Buffer) {
      if (outputTruncated) {
        return;
      }

      const maxOutputBytes = options.maxOutputBytes;
      if (maxOutputBytes && outputBytes + chunk.byteLength > maxOutputBytes) {
        const remainingBytes = Math.max(0, maxOutputBytes - outputBytes);
        const partial = remainingBytes > 0 ? chunk.subarray(0, remainingBytes).toString() : '';
        if (target === 'stdout') {
          stdout += partial;
        } else {
          stderr += partial;
        }
        outputBytes = maxOutputBytes;
        outputTruncated = true;
        child.kill('SIGTERM');
        killTimer = setTimeout(() => child.kill('SIGKILL'), 5000);
        return;
      }

      outputBytes += chunk.byteLength;
      if (target === 'stdout') {
        stdout += chunk.toString();
      } else {
        stderr += chunk.toString();
      }
    }
  });
}

export function runShellCommand(command: string, options: RunCommandOptions = {}) {
  return runCommand('/bin/sh', ['-lc', command], options);
}
