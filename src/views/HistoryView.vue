<template>
  <div class="hist-page">
    <header class="hero">
      <h1 class="hero-title">历史</h1>
      <p class="hero-desc">最近的会话与追问记录（Mock）。完整对话能力仍在 AI 对话视图。</p>
    </header>

    <div class="sessions">
      <button
        v-for="s in historySessionsMock"
        :key="s.id"
        type="button"
        class="session-row"
        @click="openChat"
      >
        <div class="session-main">
          <span class="session-title">{{ s.title }}</span>
          <span class="session-preview">{{ s.preview }}</span>
        </div>
        <span class="session-time">{{ s.timeLabel }}</span>
      </button>
    </div>

    <p class="footer-note muted">
      提示：侧边栏未放置「AI 对话」入口时，仍可通过书签或直接访问 <code>#/chat</code> 打开对话。
    </p>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { historySessionsMock } from '@/data/consultantsMock'

const router = useRouter()

function openChat() {
  router.push('/chat')
}
</script>

<style scoped>
.hist-page {
  max-width: 720px;
  margin: 0 auto;
}

.hero {
  margin-bottom: 20px;
}

.hero-title {
  margin: 0 0 8px;
  font-size: 26px;
  font-weight: 700;
  color: #0f172a;
}

.hero-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
  color: #64748b;
}

.sessions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.session-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  padding: 16px 18px;
  border: 1px solid rgba(226, 232, 240, 0.95);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(8px);
  cursor: pointer;
  text-align: left;
  font-family: inherit;
  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.05);
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}

.session-row:hover {
  border-color: rgba(99, 102, 241, 0.35);
  box-shadow: 0 12px 28px rgba(99, 102, 241, 0.08);
}

.session-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.session-title {
  font-size: 15px;
  font-weight: 600;
  color: #111827;
}

.session-preview {
  font-size: 13px;
  color: #6b7280;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.session-time {
  flex-shrink: 0;
  font-size: 12px;
  color: #94a3b8;
  padding-top: 2px;
}

.footer-note {
  margin-top: 24px;
  font-size: 13px;
  line-height: 1.55;
}

.footer-note code {
  font-size: 12px;
  background: rgba(15, 23, 42, 0.06);
  padding: 2px 6px;
  border-radius: 6px;
}
</style>
