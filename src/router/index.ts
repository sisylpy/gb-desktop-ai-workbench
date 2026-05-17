import { createRouter, createWebHashHistory } from 'vue-router'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      component: () => import('@/layouts/MainLayout.vue'),
      children: [
        { path: '', redirect: '/dashboard' },
        { path: 'dashboard', name: 'dashboard', meta: { title: '工作台' }, component: () => import('@/views/DashboardView.vue') },
        {
          path: 'consultants',
          name: 'consultants',
          meta: { title: '业务顾问', fullBleed: true },
          component: () => import('@/views/ConsultantsView.vue'),
        },
        {
          path: 'workflows',
          name: 'workflows',
          meta: { title: '工作流' },
          component: () => import('@/views/WorkflowHubView.vue'),
        },
        {
          path: 'history',
          name: 'history',
          meta: { title: '历史' },
          component: () => import('@/views/HistoryView.vue'),
        },
        { path: 'chat', name: 'chat', meta: { title: 'AI 对话' }, component: () => import('@/views/AiChatView.vue') },
        { path: 'business', name: 'business', meta: { title: '经营分析' }, component: () => import('@/views/BusinessView.vue') },
        { path: 'reports', name: 'reports', meta: { title: '报表' }, component: () => import('@/views/ReportView.vue') },
        { path: 'marketing', name: 'marketing', meta: { title: '营销增长' }, component: () => import('@/views/MarketingView.vue') },
        { path: 'office', name: 'office', meta: { title: '办公助手' }, component: () => import('@/views/OfficeView.vue') },
        { path: 'knowledge', name: 'knowledge', meta: { title: '知识库' }, component: () => import('@/views/KnowledgeView.vue') },
        { path: 'tasks', name: 'tasks', meta: { title: '任务督办' }, component: () => import('@/views/TaskView.vue') },
        { path: 'exports', name: 'exports', meta: { title: '导出中心' }, component: () => import('@/views/ExportCenterView.vue') },
        { path: 'settings', name: 'settings', meta: { title: '设置' }, component: () => import('@/views/SettingsView.vue') },
      ],
    },
  ],
})

export default router
