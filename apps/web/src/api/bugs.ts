import type { AgentRun, Bug, BugFailureReason, BugListScope, BugStatus, CreateBugPayload, StartAgentPayload, UpdateBugPayload } from '../types/bugs';
import { request } from './http';

export function listBugs(
  scope: BugListScope = 'ALL',
  failureReason: BugFailureReason | 'ALL' = 'ALL',
  filters: { projectKey?: string; versionId?: string } = {},
) {
  const query = new URLSearchParams();
  if (scope !== 'ALL') {
    query.set('scope', scope);
  }
  if (failureReason !== 'ALL') {
    query.set('failureReason', failureReason);
  }
  if (filters.projectKey) {
    query.set('projectKey', filters.projectKey);
  }
  if (filters.versionId) {
    query.set('versionId', filters.versionId);
  }
  const queryString = query.toString();
  return request<Bug[]>(`/bugs${queryString ? `?${queryString}` : ''}`);
}

export function getBug(id: string) {
  return request<Bug>(`/bugs/${id}`);
}

export function createBug(payload: CreateBugPayload) {
  return request<Bug>('/bugs', {
    method: 'POST',
    body: buildBugFormData(payload),
  });
}

export function updateBug(id: string, payload: UpdateBugPayload) {
  return request<Bug>(`/bugs/${id}`, {
    method: 'PATCH',
    body: buildBugFormData(payload),
  });
}

export function cancelBug(id: string) {
  return request<Bug>(`/bugs/${id}/cancel`, {
    method: 'POST',
  });
}


export function updateBugStatus(id: string, status: BugStatus) {
  return request<Bug>(`/bugs/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export function deleteBug(id: string) {
  return request<Bug>(`/bugs/${id}`, {
    method: 'DELETE',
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

export function createBugEventSource(id: string, token: string) {
  const query = token ? `?access_token=${encodeURIComponent(token)}` : '';
  return new EventSource(`/api/bugs/${id}/events${query}`);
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


export function assignBug(id: string, assigneeId: string | null) {
  return request<Bug>(`/bugs/${id}/assignee`, {
    method: 'PATCH',
    body: JSON.stringify({ assigneeId }),
  });
}


export function manualHandoffBug(id: string, detail?: string) {
  return request<Bug>(`/bugs/${id}/manual-handoff`, {
    method: 'POST',
    body: JSON.stringify({ detail }),
  });
}

export function handoffBug(id: string) {
  return request<Bug>(`/bugs/${id}/handoff`, {
    method: 'POST',
  });
}


function buildBugFormData(payload: CreateBugPayload | UpdateBugPayload) {
  const formData = new FormData();
  const { attachments = [], ...fields } = payload;

  Object.entries(fields).forEach(([key, value]) => {
    if (value === undefined || value === null) {
      return;
    }

    formData.append(key, String(value));
  });

  attachments.forEach((file) => {
    formData.append('attachments', file);
  });

  return formData;
}
