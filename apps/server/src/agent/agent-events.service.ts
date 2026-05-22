import { Injectable } from '@nestjs/common';
import { Observable } from 'rxjs';

type AgentEvent = {
  type: 'run-created' | 'log' | 'status' | 'finished';
  bugId: string;
  runId?: string;
  message?: string;
  status?: string;
};

@Injectable()
export class AgentEventsService {
  private readonly subscribers = new Map<string, Set<(event: AgentEvent) => void>>();

  observe(bugId: string) {
    return new Observable<AgentEvent>((subscriber) => {
      const listener = (event: AgentEvent) => subscriber.next(event);
      const listeners = this.subscribers.get(bugId) ?? new Set<(event: AgentEvent) => void>();
      listeners.add(listener);
      this.subscribers.set(bugId, listeners);

      return () => {
        const currentListeners = this.subscribers.get(bugId);
        if (!currentListeners) {
          return;
        }

        currentListeners.delete(listener);

        if (currentListeners.size === 0) {
          this.subscribers.delete(bugId);
        }
      };
    });
  }

  emit(event: AgentEvent) {
    const listeners = this.subscribers.get(event.bugId);
    if (!listeners) {
      return;
    }

    for (const listener of listeners) {
      listener(event);
    }
  }
}
