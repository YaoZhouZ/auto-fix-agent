import type { AuthUser } from '../types/auth';
import { request } from './http';

export function listUsers() {
  return request<AuthUser[]>('/users');
}
