export type UserRole = 'ADMIN' | 'TESTER' | 'DEVELOPER';

export type AuthUser = {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  enabled: boolean;
};

export type LoginPayload = {
  username: string;
  password: string;
};

export type LoginResult = {
  token: string;
  user: AuthUser;
};

export type CreateUserPayload = {
  username: string;
  displayName: string;
  password: string;
  role: UserRole;
  enabled: boolean;
};

export type UpdateUserPayload = {
  displayName: string;
  role: UserRole;
  enabled: boolean;
};

export type UpdateUserEnabledPayload = {
  enabled: boolean;
};

export type ResetUserPasswordPayload = {
  password: string;
};
