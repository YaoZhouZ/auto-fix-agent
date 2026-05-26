import { Injectable } from '@nestjs/common';
import { runCommand } from '../workspace/command-runner';
import { AgentRunLogService } from '../agent-run-log.service';
import { MergeDeliveryLogInput } from './merge-delivery.types';

@Injectable()
export class GitMergeService {
  constructor(private readonly agentRunLog: AgentRunLogService) {}

  async runGit(input: MergeDeliveryLogInput & { workspacePath: string }, args: string[], label: string) {
    await this.appendRunLog(input, `${label}：git ${args.join(' ')}`);
    const result = await runCommand('git', args, { cwd: input.workspacePath });

    if (result.stdout.trim()) {
      await this.appendRunLog(input, `[merge:stdout] ${result.stdout.trim()}`);
    }

    if (result.stderr.trim()) {
      await this.appendRunLog(input, `[merge:stderr] ${result.stderr.trim()}`);
    }

    return result;
  }

  async runLocalGit(input: MergeDeliveryLogInput, cwd: string, args: string[], label: string) {
    await this.appendRunLog(input, `${label}：git ${args.join(' ')}`);
    const result = await runCommand('git', args, { cwd });

    if (result.stdout.trim()) {
      await this.appendRunLog(input, `[local-repo:stdout] ${result.stdout.trim()}`);
    }

    if (result.stderr.trim()) {
      await this.appendRunLog(input, `[local-repo:stderr] ${result.stderr.trim()}`);
    }

    return result;
  }

  appendRunLog(input: MergeDeliveryLogInput, message: string) {
    return this.agentRunLog.append({ bugId: input.bugId, runId: input.runId, message });
  }
}
