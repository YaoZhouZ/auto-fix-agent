import type { AgentRun, Bug, CreateBugPayload, StartAgentPayload } from '../types/bugs';
import { request } from './http';

export function listBugs() {
  return request<Bug[]>('/bugs');
}

export function getBug(id: string) {
  return request<Bug>(`/bugs/${id}`);
}

export function createBug(payload: CreateBugPayload) {
  return request<Bug>('/bugs', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function resolveBug(id: string) {
  return request<Bug>(`/bugs/${id}/resolve`, {
    method: 'POST',
  });
}

export function startAgent(id: string, payload: StartAgentPayload = {}) {
  return request<AgentRun>(`/bugs/${id}/start-agent`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createBugEventSource(id: string) {
  return new EventSource(`/api/bugs/${id}/events`);
}

export function acceptQa(id: string) {
  return request<Bug>(`/bugs/${id}/qa/accept`, {
    method: 'POST',
  });
}

export function rejectQa(id: string, feedback: string) {
  return request<Bug>(`/bugs/${id}/qa/reject`, {
    method: 'POST',
    body: JSON.stringify({ feedback }),
  });
}
