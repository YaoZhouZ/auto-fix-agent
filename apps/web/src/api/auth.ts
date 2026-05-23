import type { AuthUser, LoginPayload, LoginResult } from '../types/auth';
import { request } from './http';

export function login(payload: LoginPayload) {
  return request<LoginResult>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function logout() {
  return request<{ success: boolean }>('/auth/logout', {
    method: 'POST',
  });
}

export function getCurrentUser() {
  return request<AuthUser>('/auth/me');
}
