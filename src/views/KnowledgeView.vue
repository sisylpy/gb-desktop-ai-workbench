<template>
  <div>
    <div class="page-title">知识库</div>
    <el-card shadow="never">
      <el-input v-model="q" placeholder="搜索制度 / SOP / 合同…" clearable @keyup.enter="search">
        <template #append>
          <el-button type="primary" @click="search">搜索</el-button>
        </template>
      </el-input>
    </el-card>

    <el-container class="layout">
      <el-aside width="260px" class="aside">
        <el-menu default-active="policy">
          <el-menu-item index="policy">公司制度</el-menu-item>
          <el-menu-item index="buy">采购流程</el-menu-item>
          <el-menu-item index="loss">报损流程</el-menu-item>
          <el-menu-item index="sop">门店 SOP</el-menu-item>
        </el-menu>
      </el-aside>
      <el-main class="main">
        <el-card shadow="never">
          <template #header>问答结果</template>
          <div class="answer">{{ answer }}</div>
        </el-card>
      </el-main>
      <el-aside width="320px" class="aside2">
        <el-card shadow="never">
          <template #header>引用来源</template>
          <div class="muted">后端接通后将展示：来源文档 / 章节 / 原文片段 / 更新时间</div>
        </el-card>
      </el-aside>
    </el-container>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { searchKnowledge } from '@/api/knowledgeApi'

const q = ref('报损')
const answer = ref('请输入问题并搜索。')

async function search() {
  const res = (await searchKnowledge(q.value)) as { answer: string }
  answer.value = res.answer
}
</script>

<style scoped>
.layout {
  margin-top: 12px;
  align-items: stretch;
}
.aside {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  margin-right: 12px;
  overflow: hidden;
}
.main {
  padding: 0;
  min-width: 0;
}
.aside2 {
  margin-left: 12px;
}
.answer {
  line-height: 1.8;
  color: #111827;
}
</style>
