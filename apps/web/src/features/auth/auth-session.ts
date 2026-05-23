const TOKEN_KEY = 'autofix.auth.token';

export function getStoredAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function storeAuthToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export function isAuthTokenStored() {
  return Boolean(getStoredAuthToken());
}

export function redirectToLogin() {
  const currentPath = window.location.hash.replace(/^#/, '') || '/bugs';
  const redirect = currentPath && currentPath !== '/login' ? currentPath : '/bugs';
  window.location.hash = `#/login?redirect=${encodeURIComponent(redirect)}`;
}
