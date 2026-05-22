import type { Bug, CreateBugPayload } from '../types/bugs';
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
