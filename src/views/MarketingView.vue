<template>
  <div>
    <div class="page-title">营销增长</div>
    <el-row :gutter="12">
      <el-col :span="24">
        <el-card shadow="never">
          <template #header>活动目标</template>
          <el-radio-group v-model="goal">
            <el-radio-button v-for="g in goals" :key="g" :label="g">{{ g }}</el-radio-button>
          </el-radio-group>
          <div class="muted" style="margin-top: 10px">当前为 Mock 数据展示组件与布局。</div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="12" style="margin-top: 12px">
      <el-col :xs="24" :md="8">
        <div class="section-title">优惠券方案</div>
        <div class="stack">
          <CouponPlanCard v-for="p in coupons" :key="p.id" :plan="p" @apply="apply(p.name)" />
        </div>
      </el-col>
      <el-col :xs="24" :md="8">
        <div class="section-title">套餐方案</div>
        <div class="stack">
          <ComboPlanCard v-for="p in combos" :key="p.id" :plan="p" @apply="apply(p.name)" />
        </div>
      </el-col>
      <el-col :xs="24" :md="8">
        <el-card shadow="never">
          <template #header>风险校验 / 操作</template>
          <el-alert title="（Mock）请在后端接通 MarketingGraph 后接入真实校验" type="info" show-icon :closable="false" />
          <div style="margin-top: 12px; display: grid; gap: 8px">
            <el-button type="primary" @click="apply('一键创建套餐')">一键创建套餐</el-button>
            <el-button @click="apply('一键创建优惠券')">一键创建优惠券</el-button>
            <el-button @click="apply('导出活动方案 PDF')">导出活动方案 PDF</el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import CouponPlanCard from '@/components/marketing/CouponPlanCard.vue'
import ComboPlanCard from '@/components/marketing/ComboPlanCard.vue'
import type { ComboPlan, CouponPlan } from '@/types/marketing'

const goals = ['拉新客', '提高复购', '提高客单价', '消化库存', '推爆品', '提升午市', '提升晚市', '节日活动']
const goal = ref(goals[0]!)

const coupons = ref<CouponPlan[]>([
  { id: 'c1', name: '满 100 减 20', discount: '满减券', audience: '到店新客', risk: 'low' },
  { id: 'c2', name: '第二张半价', discount: '裂变分享券', audience: '老带新', risk: 'medium' },
])

const combos = ref<ComboPlan[]>([
  { id: 'm1', name: '双人品鉴套餐', price: 168, originalPrice: 228, margin: '52%', coupon: '满 100 减 20' },
  { id: 'm2', name: '午市工作餐', price: 39, originalPrice: 55, margin: '48%' },
])

function apply(name: string) {
  ElMessage.success(`（Mock）已触发：${name}`)
}
</script>

<style scoped>
.section-title {
  font-weight: 800;
  margin: 0 0 8px;
  color: #111827;
}
.stack {
  display: grid;
  gap: 12px;
}
</style>
