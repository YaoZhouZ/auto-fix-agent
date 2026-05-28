const TOKEN_KEY = 'autofix.auth.token';

export function getStoredAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
}

export function storeAuthToken(token: string, rememberLogin = true) {
  clearStoredAuthToken();

  if (rememberLogin) {
    localStorage.setItem(TOKEN_KEY, token);
    return;
  }

  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

export function isAuthTokenStored() {
  return Boolean(getStoredAuthToken());
}

export function redirectToLogin() {
  window.location.hash = '#/login';
}
