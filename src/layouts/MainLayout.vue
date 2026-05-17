<template>
  <el-container class="layout-root">
    <el-aside :width="collapsed ? '64px' : '220px'" class="aside">
      <div class="brand" @click="$router.push('/dashboard')">
        <span class="logo">AI</span>
        <span v-if="!collapsed" class="brand-text">餐饮工作台</span>
      </div>
      <el-menu
        :collapse="collapsed"
        :default-active="active"
        background-color="var(--wb-sidebar-bg)"
        text-color="var(--wb-sidebar-text)"
        active-text-color="#ffffff"
        router
        class="menu"
      >
        <el-menu-item index="/dashboard">
          <span>工作台</span>
        </el-menu-item>
        <el-menu-item index="/consultants">
          <span>业务顾问</span>
        </el-menu-item>
        <el-menu-item index="/workflows">
          <span>工作流</span>
        </el-menu-item>
        <el-menu-item index="/reports">
          <span>报表</span>
        </el-menu-item>
        <el-menu-item index="/history">
          <span>历史</span>
        </el-menu-item>
        <el-menu-item index="/settings">
          <span>设置</span>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container class="layout-main-col">
      <el-header class="header">
        <div class="header-left">
          <el-button link type="primary" @click="collapsed = !collapsed">
            {{ collapsed ? '展开' : '收起' }}
          </el-button>
          <el-divider direction="vertical" />
          <span class="org">{{ user.currentOrg.name }}</span>
        </div>
        <div class="header-right">
          <el-tag type="info" effect="plain">{{ user.profile.title }} · {{ user.profile.name }}</el-tag>
          <el-badge :value="user.unreadNotifications" :hidden="user.unreadNotifications === 0">
            <el-button text>通知</el-button>
          </el-badge>
          <el-button text @click="$router.push('/settings')">设置</el-button>
        </div>
      </el-header>
      <el-main class="main" :class="{ 'main--flush': route.meta.fullBleed === true }">
        <template v-if="route.meta.fullBleed === true">
          <div class="main-flush-body">
            <router-view />
          </div>
        </template>
        <router-view v-else />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useUserStore } from '@/stores/userStore'

const route = useRoute()
const user = useUserStore()
const collapsed = ref(false)
const active = computed(() => {
  const p = route.path === '/' ? '/dashboard' : route.path
  const override = route.meta.menuActive
  if (typeof override === 'string') return override
  if (p.startsWith('/consultants')) return '/consultants'
  return p
})
</script>

<style scoped>
.layout-root {
  height: 100vh;
}

.layout-main-col {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.aside {
  background: var(--wb-sidebar-bg);
  display: flex;
  flex-direction: column;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 16px;
  color: #fff;
  cursor: pointer;
  user-select: none;
}
.logo {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: linear-gradient(135deg, #3b82f6, #22c55e);
  display: grid;
  place-items: center;
  font-weight: 800;
  font-size: 12px;
}
.brand-text {
  font-weight: 700;
  letter-spacing: 0.02em;
}
.menu {
  border-right: none;
  flex: 1;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--wb-card);
  border-bottom: 1px solid #e5e7eb;
}
.header-left,
.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.org {
  color: #374151;
  font-weight: 600;
}
.main {
  background: var(--wb-bg);
  padding: 16px;
  overflow: auto;
}
.main--flush {
  padding: 0;
  overflow: hidden;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.main-flush-body {
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
</style>
