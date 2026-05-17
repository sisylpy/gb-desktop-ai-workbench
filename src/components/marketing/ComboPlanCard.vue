<template>
  <el-card shadow="hover" class="card">
    <div class="title">{{ plan.name }}</div>
    <div class="price">
      <span class="now">¥{{ plan.price }}</span>
      <span class="was muted">¥{{ plan.originalPrice }}</span>
    </div>
    <div class="row muted">预计毛利率：{{ plan.margin }}</div>
    <div v-if="plan.coupon" class="row"><el-tag size="small">券：{{ plan.coupon }}</el-tag></div>
    <div class="actions">
      <el-button type="primary" size="small" @click="$emit('apply')">一键创建套餐</el-button>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import type { ComboPlan } from '@/types/marketing'

defineProps<{ plan: ComboPlan }>()
defineEmits<{ apply: [] }>()
</script>

<style scoped>
.card {
  border: 1px solid #e5e7eb;
}
.title {
  font-weight: 800;
  margin-bottom: 8px;
}
.price {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 8px 0;
}
.now {
  font-size: 20px;
  font-weight: 800;
  color: #111827;
}
.was {
  text-decoration: line-through;
}
.row {
  margin-top: 6px;
}
.actions {
  margin-top: 12px;
}
</style>
