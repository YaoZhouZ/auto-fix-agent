import { createRouter, createWebHashHistory } from 'vue-router';
import { isAuthTokenStored } from '../features/auth/auth-session';
import LoginPage from '../features/auth/pages/LoginPage.vue';
import BugCreatePage from '../features/bugs/pages/BugCreatePage.vue';
import BugDetailPage from '../features/bugs/pages/BugDetailPage.vue';
import BugEditPage from '../features/bugs/pages/BugEditPage.vue';
import BugListPage from '../features/bugs/pages/BugListPage.vue';
import DashboardPage from '../features/dashboard/pages/DashboardPage.vue';
import ProjectDetailPage from '../features/projects/pages/ProjectDetailPage.vue';
import ProjectFormPage from '../features/projects/pages/ProjectFormPage.vue';
import ProjectListPage from '../features/projects/pages/ProjectListPage.vue';
import ProjectVersionFormPage from '../features/projects/pages/ProjectVersionFormPage.vue';

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      redirect: '/dashboard',
    },
    {
      path: '/login',
      name: 'login',
      component: LoginPage,
      meta: { public: true },
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: DashboardPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/bugs',
      name: 'bugs-list',
      component: BugListPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/projects',
      name: 'projects-list',
      component: ProjectListPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/projects/new',
      name: 'project-create',
      component: ProjectFormPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/projects/:projectKey/versions/new',
      name: 'project-version-create',
      component: ProjectVersionFormPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/projects/:projectKey/versions/:versionId/edit',
      name: 'project-version-edit',
      component: ProjectVersionFormPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/projects/:projectKey',
      name: 'project-detail',
      component: ProjectDetailPage,
      meta: { requiresAuth: true },
    },
    {
      path: '/projects/:projectKey/edit',
      name: 'project-edit',
      component: ProjectFormPage,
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
      redirect: '/dashboard',
    },
  ],
});

router.beforeEach((to) => {
  const hasToken = isAuthTokenStored();

  if (to.meta.requiresAuth && !hasToken) {
    return { name: 'login' };
  }

  if (to.name === 'login' && hasToken) {
    return '/dashboard';
  }

  return true;
});
