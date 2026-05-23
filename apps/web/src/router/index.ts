import { createRouter, createWebHashHistory } from 'vue-router';
import { isAuthTokenStored } from '../features/auth/auth-session';
import LoginPage from '../features/auth/pages/LoginPage.vue';
import BugCreatePage from '../features/bugs/pages/BugCreatePage.vue';
import BugDetailPage from '../features/bugs/pages/BugDetailPage.vue';
import BugEditPage from '../features/bugs/pages/BugEditPage.vue';
import BugListPage from '../features/bugs/pages/BugListPage.vue';

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      redirect: '/bugs',
    },
    {
      path: '/login',
      name: 'login',
      component: LoginPage,
      meta: { public: true },
    },
    {
      path: '/bugs',
      name: 'bugs-list',
      component: BugListPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/bugs/new',
      name: 'bug-create',
      component: BugCreatePage,
      meta: { requiresAuth: true },
    },
    {
      path: '/bugs/:id',
      name: 'bug-detail',
      component: BugDetailPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/bugs/:id/edit',
      name: 'bug-edit',
      component: BugEditPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/bugs',
    },
  ],
});

router.beforeEach((to) => {
  const hasToken = isAuthTokenStored();

  if (to.meta.requiresAuth && !hasToken) {
    return {
      name: 'login',
      query: { redirect: to.fullPath || '/bugs' },
    };
  }

  if (to.name === 'login' && hasToken) {
    const redirect = typeof to.query.redirect === 'string' ? to.query.redirect : '/bugs';
    return redirect;
  }

  return true;
});
