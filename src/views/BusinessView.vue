<template>
  <div>
    <div class="page-title">经营分析</div>
    <el-card shadow="never" style="margin-bottom: 12px">
      <div class="filters">
        <el-select v-model="scope" placeholder="组织范围" style="width: 180px">
          <el-option label="华北区" value="north" />
          <el-option label="华东区" value="east" />
        </el-select>
        <el-date-picker v-model="range" type="daterange" range-separator="至" start-placeholder="开始" end-placeholder="结束" />
        <el-button type="primary" @click="toast">应用筛选</el-button>
      </div>
    </el-card>

    <div class="card-grid cols-3">
      <el-card shadow="never"><template #header>营业额</template><div class="kpi">¥ 1,248,900</div></el-card>
      <el-card shadow="never"><template #header>成本率</template><div class="kpi warn">41.2%</div></el-card>
      <el-card shadow="never"><template #header>毛利率</template><div class="kpi ok">58.8%</div></el-card>
      <el-card shadow="never"><template #header>采购金额</template><div class="kpi">¥ 512,300</div></el-card>
      <el-card shadow="never"><template #header>损耗金额</template><div class="kpi danger">¥ 18,420</div></el-card>
      <el-card shadow="never"><template #header>异常门店数</template><div class="kpi warn">3</div></el-card>
    </div>

    <el-card shadow="never" style="margin-top: 12px">
      <template #header>分析入口（点击将跳转 AI 对话并发起任务）</template>
      <div class="quick">
        <el-button @click="goAi('成本诊断')">成本诊断</el-button>
        <el-button @click="goAi('菜品毛利')">菜品毛利</el-button>
        <el-button @click="goAi('采购分析')">采购分析</el-button>
        <el-button @click="goAi('库存损耗')">库存损耗</el-button>
        <el-button @click="goAi('门店对比')">门店对比</el-button>
        <el-button @click="goAi('区域经营')">区域经营</el-button>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'

const router = useRouter()
const scope = ref('north')
const range = ref<[Date, Date] | undefined>(undefined)

function toast() {
  ElMessage.success('（Mock）筛选已应用')
}

function goAi(topic: string) {
  router.push({ path: '/chat', query: { topic } })
}
</script>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}
.kpi {
  font-size: 28px;
  font-weight: 800;
}
.kpi.ok {
  color: var(--wb-ok);
}
.kpi.warn {
  color: var(--wb-warn);
}
.kpi.danger {
  color: var(--wb-danger);
}
.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
