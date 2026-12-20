import { createRouter, createWebHistory } from 'vue-router';

const routes = [
  {
    path: '/',
    name: 'terminal',
    component: () => import('./pages/TerminalPage.vue'),
    meta: { title: 'osaDev' },
  },
  {
    path: '/classic',
    name: 'classic',
    component: () => import('./pages/ClassicPage.vue'),
    meta: { title: 'osaDev - Classic' },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
];

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition;
    if (to.hash) return { el: to.hash, top: 24 };
    return { top: 0 };
  },
});

router.afterEach((to) => {
  if (to.meta.title) document.title = to.meta.title;
});
