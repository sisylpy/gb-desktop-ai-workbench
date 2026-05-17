<template>
  <div>
    <div class="page-title">工作台</div>
    <div class="card-grid cols-3">
      <el-card shadow="never">
        <template #header>今日 AI 摘要</template>
        <ul class="list">
          <li>通州店草鱼损耗偏高</li>
          <li>回龙观店牛肉采购价上涨</li>
          <li>昨日华北区营业额环比下降 8%</li>
        </ul>
      </el-card>
      <el-card shadow="never">
        <template #header>待处理任务</template>
        <ul class="list">
          <li>核查通州店草鱼损耗</li>
          <li>确认五一套餐库存</li>
          <li>发布本周门店通知</li>
        </ul>
      </el-card>
      <el-card shadow="never">
        <template #header>最近文件</template>
        <ul class="list">
          <li>5月经营月报.pdf</li>
          <li>华北区采购明细.xlsx</li>
        </ul>
      </el-card>
    </div>

    <el-card shadow="never" style="margin-top: 12px">
      <template #header>快捷入口</template>
      <div class="quick">
        <el-button @click="$router.push('/chat')">生成经营日报</el-button>
        <el-button @click="$router.push('/reports')">生成采购报表</el-button>
        <el-button @click="$router.push('/chat')">分析本月成本</el-button>
        <el-button @click="$router.push('/marketing')">设计优惠券</el-button>
        <el-button @click="$router.push('/marketing')">生成套餐活动</el-button>
        <el-button @click="$router.push('/office')">写会议纪要</el-button>
        <el-button @click="$router.push('/knowledge')">查制度</el-button>
        <el-button @click="$router.push('/tasks')">查看待办任务</el-button>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts"></script>

<style scoped>
.list {
  margin: 0;
  padding-left: 18px;
  color: #374151;
  line-height: 1.8;
}
.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
