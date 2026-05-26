import { Module } from '@nestjs/common';
import { AgentTaskLockService } from '../agent-task-lock.service';
import { CodexExecRunnerService } from './codex-exec-runner.service';

@Module({
  providers: [AgentTaskLockService, CodexExecRunnerService],
  exports: [AgentTaskLockService, CodexExecRunnerService],
})
export class CodexRunnerModule {}
