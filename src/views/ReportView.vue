<template>
  <div>
    <div class="page-title">报表中心</div>
    <el-container class="layout">
      <el-aside width="240px" class="aside">
        <div class="aside-head">报表类型</div>
        <el-menu :default-active="activeType" @select="(i: string) => (activeType = i)">
          <el-menu-item v-for="t in types" :key="t" :index="t">{{ t }}</el-menu-item>
        </el-menu>
      </el-aside>
      <el-main class="main">
        <el-row :gutter="12">
          <el-col :span="10">
            <el-card shadow="never">
              <template #header>报表配置</template>
              <el-form label-width="120px">
                <el-form-item label="组织范围">
                  <el-input v-model="cfg.org" placeholder="华北区 / 全集团" />
                </el-form-item>
                <el-form-item label="时间范围">
                  <el-date-picker v-model="cfg.time" type="daterange" style="width: 100%" />
                </el-form-item>
                <el-form-item label="报表格式">
                  <el-select v-model="cfg.fmt" style="width: 100%">
                    <el-option label="PDF" value="pdf" />
                    <el-option label="Excel" value="excel" />
                  </el-select>
                </el-form-item>
                <el-form-item label="AI 总结">
                  <el-switch v-model="cfg.ai" />
                </el-form-item>
                <el-form-item label="图表">
                  <el-switch v-model="cfg.charts" />
                </el-form-item>
                <el-form-item label="明细">
                  <el-switch v-model="cfg.details" />
                </el-form-item>
                <el-form-item>
                  <el-button type="primary" :loading="loading" @click="onPreview">生成预览</el-button>
                  <el-button @click="onExport('pdf')">导出 PDF</el-button>
                  <el-button @click="onExport('excel')">导出 Excel</el-button>
                </el-form-item>
              </el-form>
            </el-card>

            <el-card shadow="never" style="margin-top: 12px">
              <template #header>历史记录</template>
              <el-table :data="history" size="small" @row-click="pickHistory">
                <el-table-column prop="name" label="名称" show-overflow-tooltip />
                <el-table-column prop="type" label="类型" width="90" />
              </el-table>
            </el-card>
          </el-col>
          <el-col :span="14">
            <ReportPreview :url="previewUrl" @open="fullscreen = true" />
          </el-col>
        </el-row>
      </el-main>
    </el-container>

    <el-dialog v-model="fullscreen" title="全屏预览" width="90%">
      <iframe v-if="previewUrl" class="full-iframe" :src="previewUrl" title="full" />
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import ReportPreview from '@/components/report/ReportPreview.vue'
import { createReport, exportReport, listReportHistory, previewReport } from '@/api/reportApi'
import type { ReportRecord } from '@/types/report'

const types = [
  '经营日报',
  '经营周报',
  '经营月报',
  '采购报表',
  '供应商报表',
  '库存损耗报表',
  '菜品毛利报表',
  '门店对比报表',
  '活动复盘报表',
  '财务利润报表',
]

const activeType = ref(types[0]!)
const loading = ref(false)
const previewUrl = ref<string | undefined>(undefined)
const fullscreen = ref(false)
const history = ref<ReportRecord[]>([])

const cfg = ref({
  org: '华北区',
  time: undefined as undefined | [Date, Date],
  fmt: 'pdf',
  ai: true,
  charts: true,
  details: true,
})

onMounted(async () => {
  history.value = await listReportHistory()
})

async function onPreview() {
  loading.value = true
  try {
    const { reportId } = await createReport({
      reportType: activeType.value,
      orgScope: { text: cfg.value.org },
      timeRange: {},
      format: cfg.value.fmt,
      includeAiSummary: cfg.value.ai,
      includeCharts: cfg.value.charts,
      includeDetails: cfg.value.details,
    })
    const p = await previewReport(reportId)
    previewUrl.value = p.url
    ElMessage.success('（Mock）已生成预览链接')
    history.value = await listReportHistory()
  } finally {
    loading.value = false
  }
}

async function onExport(format: string) {
  loading.value = true
  try {
    const { reportId } = await createReport({ reportType: activeType.value })
    const p = await exportReport(reportId, format)
    previewUrl.value = p.url
    ElMessage.success(`（Mock）已准备 ${format} 导出链接，可在预览 iframe 中查看`)
  } finally {
    loading.value = false
  }
}

function pickHistory(row: ReportRecord) {
  ElMessage.info(`（Mock）选中：${row.name}`)
}
</script>

<style scoped>
.layout {
  background: transparent;
}
.aside {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  overflow: hidden;
  margin-right: 12px;
  height: calc(100vh - 140px);
}
.aside-head {
  padding: 12px;
  font-weight: 800;
  border-bottom: 1px solid #e5e7eb;
}
.main {
  padding: 0;
  min-width: 0;
}
.full-iframe {
  width: 100%;
  height: 70vh;
  border: none;
}
</style>
