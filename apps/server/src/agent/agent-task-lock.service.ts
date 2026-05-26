import { Injectable } from '@nestjs/common';

type LockRelease = () => void;

type LockInfo = {
  label: string;
  acquiredAt: Date;
};

type LockQueueItem = {
  label: string;
  resolve: (release: LockRelease) => void;
  onWait?: (activeLock: LockInfo) => Promise<void> | void;
};

type CodexQueueItem = {
  label: string;
  resolve: (release: LockRelease) => void;
  onWait?: () => Promise<void> | void;
};

@Injectable()
export class AgentTaskLockService {
  private readonly locks = new Map<string, LockInfo>();
  private readonly lockQueues = new Map<string, LockQueueItem[]>();
  private activeCodexTasks = 0;
  private readonly codexQueue: CodexQueueItem[] = [];

  static bugLockKey(bugId: string) {
    return `bug:${bugId}`;
  }

  static mergeLockKey(projectKey: string, targetBranch: string) {
    return `merge:${projectKey}:${targetBranch}`;
  }

  acquireNow(key: string, label: string) {
    if (this.locks.has(key)) {
      return null;
    }

    this.locks.set(key, { label, acquiredAt: new Date() });
    return this.createLockRelease(key);
  }

  getLockInfo(key: string) {
    return this.locks.get(key) ?? null;
  }

  async runExclusive<T>(
    key: string,
    label: string,
    task: () => Promise<T>,
    onWait?: (activeLock: LockInfo) => Promise<void> | void,
  ) {
    const release = await this.acquireQueued(key, label, onWait);

    try {
      return await task();
    } finally {
      release();
    }
  }

  async withCodexSlot<T>(input: {
    label: string;
    onWait?: () => Promise<void> | void;
  }, task: () => Promise<T>) {
    const release = await this.acquireCodexSlot(input.label, input.onWait);

    try {
      return await task();
    } finally {
      release();
    }
  }

  private async acquireQueued(key: string, label: string, onWait?: (activeLock: LockInfo) => Promise<void> | void) {
    const activeLock = this.locks.get(key);
    if (!activeLock) {
      this.locks.set(key, { label, acquiredAt: new Date() });
      return this.createLockRelease(key);
    }

    await onWait?.(activeLock);

    return new Promise<LockRelease>((resolve) => {
      const queue = this.lockQueues.get(key) ?? [];
      queue.push({ label, resolve, onWait });
      this.lockQueues.set(key, queue);
    });
  }

  private createLockRelease(key: string) {
    let released = false;

    return () => {
      if (released) {
        return;
      }

      released = true;
      const queue = this.lockQueues.get(key);
      const next = queue?.shift();

      if (queue && queue.length === 0) {
        this.lockQueues.delete(key);
      }

      if (!next) {
        this.locks.delete(key);
        return;
      }

      this.locks.set(key, { label: next.label, acquiredAt: new Date() });
      next.resolve(this.createLockRelease(key));
    };
  }

  private async acquireCodexSlot(label: string, onWait?: () => Promise<void> | void) {
    const maxConcurrency = this.codexConcurrency();
    if (this.activeCodexTasks < maxConcurrency) {
      this.activeCodexTasks += 1;
      return this.createCodexRelease();
    }

    await onWait?.();

    return new Promise<LockRelease>((resolve) => {
      this.codexQueue.push({ label, resolve, onWait });
    });
  }

  private createCodexRelease() {
    let released = false;

    return () => {
      if (released) {
        return;
      }

      released = true;
      this.activeCodexTasks = Math.max(0, this.activeCodexTasks - 1);
      this.dispatchCodexQueue();
    };
  }

  private dispatchCodexQueue() {
    const maxConcurrency = this.codexConcurrency();

    while (this.activeCodexTasks < maxConcurrency && this.codexQueue.length > 0) {
      const next = this.codexQueue.shift();
      if (!next) {
        return;
      }

      this.activeCodexTasks += 1;
      next.resolve(this.createCodexRelease());
    }
  }

  private codexConcurrency() {
    const value = Number(process.env.AUTOFIX_CODEX_CONCURRENCY ?? 2);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 2;
  }
}
