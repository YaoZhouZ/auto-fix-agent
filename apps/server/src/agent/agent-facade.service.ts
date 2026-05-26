import { Injectable } from '@nestjs/common';
import { Bug } from '@prisma/client';
import { AgentEventsService } from './agent-events.service';
import { AgentRunLogService } from './agent-run-log.service';
import { AgentTaskLockService } from './agent-task-lock.service';
import { MergeDeliveryService } from './delivery/merge-delivery.service';

@Injectable()
export class AgentFacadeService {
  constructor(
    private readonly agentEvents: AgentEventsService,
    private readonly agentRunLog: AgentRunLogService,
    private readonly taskLocks: AgentTaskLockService,
    private readonly mergeDeliveryService: MergeDeliveryService,
  ) {}

  emitStatus(input: { bugId: string; status: string; message: string }) {
    this.agentEvents.emit({
      type: 'status',
      bugId: input.bugId,
      status: input.status,
      message: input.message,
    });
  }

  emitFinished(input: { bugId: string; status: string; message: string }) {
    this.agentEvents.emit({
      type: 'finished',
      bugId: input.bugId,
      status: input.status,
      message: input.message,
    });
  }

  appendLatestRunLog(bugId: string, message: string) {
    return this.agentRunLog.appendLatest(bugId, message);
  }

  acquireBugTaskLock(bug: Pick<Bug, 'id' | 'title'>, labelPrefix: string) {
    return this.taskLocks.acquireNow(
      AgentTaskLockService.bugLockKey(bug.id),
      `${labelPrefix}：${bug.title}`,
    );
  }

  runExclusiveMerge<T>(bug: Pick<Bug, 'projectKey' | 'targetBranch'>, taskName: string, task: () => Promise<T>, onWaiting?: () => Promise<void> | void) {
    return this.taskLocks.runExclusive(
      AgentTaskLockService.mergeLockKey(bug.projectKey, bug.targetBranch),
      taskName,
      task,
      onWaiting,
    );
  }

  mergeAcceptedBug(bug: Bug) {
    return this.mergeDeliveryService.mergeAcceptedBug(bug);
  }
}
