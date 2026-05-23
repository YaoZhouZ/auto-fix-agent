import type { Project, ProjectPayload } from '../types/projects';
import { request } from './http';

export function listProjects() {
  return request<Project[]>('/projects');
}

export function listEnabledProjects() {
  return request<Project[]>('/projects/enabled');
}

export function getProject(projectKey: string) {
  return request<Project>(`/projects/${encodeURIComponent(projectKey)}`);
}

export function createProject(payload: ProjectPayload & { projectKey: string }) {
  return request<Project>('/projects', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateProject(projectKey: string, payload: ProjectPayload) {
  return request<Project>(`/projects/${encodeURIComponent(projectKey)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
