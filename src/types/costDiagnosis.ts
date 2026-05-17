export interface CostDiagnosisMetric {
  name: string
  value: string | number
  unit?: string
}

export interface CostDiagnosis {
  agentName: string
  summary: string
  riskLevel: string
  keyMetrics: CostDiagnosisMetric[]
  findings: string[]
  recommendations: string[]
  needMoreData: boolean
  questions: string[]
}
