import { createRouter, createWebHistory } from 'vue-router'
import { requireSession } from '@/lib/auth-navigation'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/mockups',
      component: () => import('@/pages/mockups/MockAppShell.vue'),
      children: [
        {
          path: '',
          component: () => import('@/pages/mockups/Dashboard.vue'),
          meta: { mockRole: 'instructor' },
        },
        {
          path: 'learn',
          component: () => import('@/pages/mockups/StudentDashboard.vue'),
          meta: { mockRole: 'user' },
        },
        { path: 'sessions', component: () => import('@/pages/mockups/Sessions.vue') },
        {
          path: 'sessions/:id',
          component: () => import('@/pages/mockups/SessionDetails.vue'),
        },
        {
          path: 'session/create',
          component: () => import('@/pages/mockups/SessionCreate.vue'),
          meta: { mockRole: 'instructor' },
        },
        {
          path: 'session/admin',
          component: () => import('@/pages/mockups/SessionEditorAdmin.vue'),
          meta: { mockImmersive: true, mockRole: 'instructor' },
        },
        {
          path: 'session/user',
          component: () => import('@/pages/mockups/SessionEditorUser.vue'),
          meta: { mockImmersive: true, mockRole: 'user' },
        },
        {
          path: 'session/lobby',
          component: () => import('@/pages/mockups/SessionLobby.vue'),
          meta: { mockRole: 'user' },
        },
        {
          path: 'session/review',
          component: () => import('@/pages/mockups/SessionReview.vue'),
        },
        {
          path: 'join',
          component: () => import('@/pages/mockups/JoinSession.vue'),
          meta: { mockRole: 'user' },
        },
        { path: 'library', component: () => import('@/pages/mockups/Library.vue') },
        {
          path: 'library/new',
          component: () => import('@/pages/mockups/LessonEditor.vue'),
          meta: { mockRole: 'instructor' },
        },
        {
          path: 'library/:id/edit',
          component: () => import('@/pages/mockups/LessonEditor.vue'),
          meta: { mockRole: 'instructor' },
        },
        {
          path: 'people',
          component: () => import('@/pages/mockups/People.vue'),
          meta: { mockRole: 'instructor' },
        },
        {
          path: 'workspace',
          component: () => import('@/pages/mockups/WorkspaceSettings.vue'),
          meta: { mockRole: 'instructor' },
        },
        {
          path: 'settings/editor',
          component: () => import('@/pages/mockups/EditorPreferences.vue'),
        },
        { path: 'flows', component: () => import('@/pages/mockups/FlowGuide.vue') },
        { path: 'settings', component: () => import('@/pages/mockups/AccountSettings.vue') },
        {
          path: 'notifications',
          component: () => import('@/pages/mockups/Notifications.vue'),
        },
        { path: 'help', component: () => import('@/pages/mockups/Help.vue') },
        {
          path: 'login',
          component: () => import('@/pages/mockups/LoginPreview.vue'),
          meta: { mockGuest: true },
        },
        {
          path: 'recovery',
          component: () => import('@/pages/mockups/AccountRecovery.vue'),
          meta: { mockGuest: true },
        },
        {
          path: 'invitation',
          component: () => import('@/pages/mockups/InvitationAccept.vue'),
          meta: { mockGuest: true },
        },
        {
          path: 'access/:state',
          component: () => import('@/pages/mockups/AccessState.vue'),
          meta: { mockGuest: true },
        },
        {
          path: ':pathMatch(.*)*',
          component: () => import('@/pages/mockups/AccessState.vue'),
          meta: { mockGuest: true },
        },
      ],
    },
    {
      path: '/',
      name: 'home',
      beforeEnter: requireSession,
      component: () => import('@/pages/Home.vue'),
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/pages/Login.vue'),
    },
    {
      path: '/register',
      redirect: { name: 'login' },
    },
    {
      path: '/editor',
      name: 'editor',
      beforeEnter: requireSession,
      component: () => import('@/pages/Editor/index.vue'),
    },
  ],
})

export default router
