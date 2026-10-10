import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('@/pages/Home.vue'),
    },
    {
      path: '/editor',
      name: 'editor',
      component: () => import('@/pages/Editor/index.vue'),
    },
  ],
})

export default router
