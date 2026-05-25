import type { AuthUser, CreateUserPayload, ResetUserPasswordPayload, UpdateUserEnabledPayload, UpdateUserPayload } from '../types/auth';
import { request } from './http';

export function listUsers() {
  return request<AuthUser[]>('/users');
}

export function listAssignableUsers() {
  return request<AuthUser[]>('/users/assignable');
}

export function createUser(payload: CreateUserPayload) {
  return request<AuthUser>('/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getUser(id: string) {
  return request<AuthUser>(`/users/${encodeURIComponent(id)}`);
}

export function updateUser(id: string, payload: UpdateUserPayload) {
  return request<AuthUser>(`/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function updateUserEnabled(id: string, payload: UpdateUserEnabledPayload) {
  return request<AuthUser>(`/users/${encodeURIComponent(id)}/enabled`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function resetUserPassword(id: string, payload: ResetUserPasswordPayload) {
  return request<AuthUser>(`/users/${encodeURIComponent(id)}/reset-password`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteUser(id: string) {
  return request<{ success: boolean }>(`/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
