<template>
  <el-card shadow="never" class="cost-card">
    <template #header>
      <div class="hdr">
        <span class="title">成本诊断</span>
        <el-tag v-if="diagnosis.riskLevel" :type="riskTagType" size="small">风险：{{ diagnosis.riskLevel }}</el-tag>
      </div>
      <div v-if="diagnosis.agentName" class="muted agent">来源：{{ diagnosis.agentName }}</div>
    </template>

    <el-descriptions :column="1" size="small" border>
      <el-descriptions-item label="摘要" :span="1">
        {{ diagnosis.summary }}
      </el-descriptions-item>
    </el-descriptions>

    <div v-if="diagnosis.keyMetrics?.length" class="block">
      <div class="label">关键指标</div>
      <el-table :data="diagnosis.keyMetrics" size="small" border stripe>
        <el-table-column prop="name" label="名称" min-width="120" />
        <el-table-column label="数值">
          <template #default="{ row }">
            {{ row.value }}<span v-if="row.unit" class="unit">{{ row.unit }}</span>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div v-if="diagnosis.findings?.length" class="block">
      <div class="label">发现问题</div>
      <ul class="list">
        <li v-for="(f, i) in diagnosis.findings" :key="i">{{ f }}</li>
      </ul>
    </div>

    <div v-if="diagnosis.recommendations?.length" class="block">
      <div class="label">建议动作</div>
      <ul class="list">
        <li v-for="(f, i) in diagnosis.recommendations" :key="i">{{ f }}</li>
      </ul>
    </div>

    <div class="block">
      <div class="label">是否需要更多数据</div>
      <el-tag :type="diagnosis.needMoreData ? 'warning' : 'success'" size="small">
        {{ diagnosis.needMoreData ? '是' : '否' }}
      </el-tag>
    </div>

    <div v-if="diagnosis.questions?.length" class="block">
      <div class="label">追问问题</div>
      <ul class="list">
        <li v-for="(f, i) in diagnosis.questions" :key="i">{{ f }}</li>
      </ul>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { CostDiagnosis } from '@/types/costDiagnosis'

const props = defineProps<{ diagnosis: CostDiagnosis }>()

const riskTagType = computed(() => {
  const r = (props.diagnosis.riskLevel ?? '').toLowerCase()
  if (r.includes('高') || r.includes('high') || r.includes('critical')) return 'danger'
  if (r.includes('中') || r.includes('medium')) return 'warning'
  return 'info'
})
</script>

<style scoped>
.cost-card {
  margin-top: 10px;
  border-color: #e5e7eb;
}
.hdr {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.title {
  font-weight: 700;
}
.agent {
  margin-top: 6px;
  font-size: 12px;
}
.block {
  margin-top: 12px;
}
.label {
  font-weight: 600;
  margin-bottom: 6px;
  font-size: 13px;
}
.list {
  margin: 0;
  padding-left: 18px;
  line-height: 1.5;
}
.unit {
  margin-left: 4px;
  color: #6b7280;
  font-size: 12px;
}
.muted {
  color: #6b7280;
}
</style>
