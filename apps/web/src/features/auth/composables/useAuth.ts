import { computed, onMounted, reactive, ref } from 'vue';
import { getCurrentUser, login, logout } from '../../../api/auth';
import { setAuthToken } from '../../../api/http';
import type { AuthUser, LoginPayload } from '../../../types/auth';

const TOKEN_KEY = 'autofix.auth.token';

export function useAuth() {
  const token = ref(localStorage.getItem(TOKEN_KEY) || '');
  const currentUser = ref<AuthUser | null>(null);
  const isInitializing = ref(true);
  const isSubmitting = ref(false);
  const errorMessage = ref('');
  const form = reactive<LoginPayload>({
    username: 'admin',
    password: '',
  });

  const isAuthenticated = computed(() => Boolean(token.value && currentUser.value));

  setAuthToken(token.value);

  onMounted(() => {
    void bootstrap();
  });

  async function bootstrap() {
    if (!token.value) {
      isInitializing.value = false;
      return;
    }

    try {
      currentUser.value = await getCurrentUser();
    } catch {
      clearSession();
    } finally {
      isInitializing.value = false;
    }
  }

  async function submitLogin() {
    errorMessage.value = '';
    isSubmitting.value = true;

    try {
      const result = await login({
        username: form.username.trim(),
        password: form.password,
      });
      token.value = result.token;
      currentUser.value = result.user;
      localStorage.setItem(TOKEN_KEY, result.token);
      setAuthToken(result.token);
    } catch (error) {
      errorMessage.value = error instanceof Error ? error.message : '登录失败';
    } finally {
      isSubmitting.value = false;
    }
  }

  async function submitLogout() {
    try {
      if (token.value) {
        await logout().catch(() => null);
      }
    } finally {
      clearSession();
    }
  }

  function clearSession() {
    token.value = '';
    currentUser.value = null;
    localStorage.removeItem(TOKEN_KEY);
    setAuthToken('');
  }

  return {
    token,
    currentUser,
    isAuthenticated,
    isInitializing,
    isSubmitting,
    errorMessage,
    form,
    submitLogin,
    submitLogout,
  };
}
