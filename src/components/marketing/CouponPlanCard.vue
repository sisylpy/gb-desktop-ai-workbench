<template>
  <el-card shadow="hover" class="card">
    <div class="title">{{ plan.name }}</div>
    <div class="row"><span class="k">优惠</span><span class="v">{{ plan.discount }}</span></div>
    <div class="row"><span class="k">人群</span><span class="v">{{ plan.audience }}</span></div>
    <div class="row">
      <span class="k">风险</span>
      <el-tag :type="riskType(plan.risk)" size="small">{{ plan.risk }}</el-tag>
    </div>
    <div class="actions">
      <el-button type="primary" size="small" @click="$emit('apply')">生成/应用</el-button>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import type { CouponPlan } from '@/types/marketing'

defineProps<{ plan: CouponPlan }>()
defineEmits<{ apply: [] }>()

function riskType(r: CouponPlan['risk']): 'success' | 'warning' | 'danger' {
  if (r === 'low') return 'success'
  if (r === 'medium') return 'warning'
  return 'danger'
}
</script>

<style scoped>
.card {
  border: 1px solid #e5e7eb;
}
.title {
  font-weight: 700;
  margin-bottom: 8px;
}
.row {
  display: flex;
  gap: 10px;
  margin: 6px 0;
  align-items: center;
}
.k {
  width: 44px;
  color: #6b7280;
  font-size: 12px;
}
.v {
  flex: 1;
}
.actions {
  margin-top: 10px;
}
</style>
