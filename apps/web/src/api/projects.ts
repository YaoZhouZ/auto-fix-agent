import type { Project, ProjectPayload, ProjectVersion, ProjectVersionPayload } from '../types/projects';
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


export function listProjectVersions(projectKey: string) {
  return request<ProjectVersion[]>(`/projects/${encodeURIComponent(projectKey)}/versions`);
}

export function listActiveProjectVersions(projectKey: string) {
  return request<ProjectVersion[]>(`/projects/${encodeURIComponent(projectKey)}/versions/active`);
}

export function createProjectVersion(projectKey: string, payload: ProjectVersionPayload) {
  return request<ProjectVersion>(`/projects/${encodeURIComponent(projectKey)}/versions`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateProjectVersion(projectKey: string, versionId: string, payload: Partial<ProjectVersionPayload>) {
  return request<ProjectVersion>(`/projects/${encodeURIComponent(projectKey)}/versions/${encodeURIComponent(versionId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}
