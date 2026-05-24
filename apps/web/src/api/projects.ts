import type { BugBoardStatus, Project, ProjectBoard, ProjectPayload, ProjectVersion, ProjectVersionPayload, VersionBugBoard } from '../types/projects';
import { request } from './http';

export function listProjects() {
  return request<Project[]>('/projects');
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



export function deleteProject(projectKey: string) {
  return request<Project>(`/projects/${encodeURIComponent(projectKey)}`, {
    method: 'DELETE',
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


export function getProjectBoard(projectKey: string) {
  return request<ProjectBoard>(`/projects/${encodeURIComponent(projectKey)}/board`);
}

export function listProjectVersionBugs(projectKey: string, versionId: string, status: BugBoardStatus = 'ALL') {
  const query = status === 'ALL' ? '' : `?status=${encodeURIComponent(status)}`;
  return request<VersionBugBoard>(`/projects/${encodeURIComponent(projectKey)}/versions/${encodeURIComponent(versionId)}/bugs${query}`);
}
