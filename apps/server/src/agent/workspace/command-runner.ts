import { spawn } from 'node:child_process';
import { redactSensitiveText } from '../log-redactor';

type RunCommandOptions = {
  cwd?: string;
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

    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    child.on('error', reject);
    child.on('close', (code) => {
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
