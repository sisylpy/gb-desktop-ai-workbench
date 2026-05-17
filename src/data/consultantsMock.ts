/** 与工作台其它页面共用的 Mock（业务顾问 / 工作流数据改走接口） */

export type HistorySessionMock = {
  id: string
  title: string
  preview: string
  timeLabel: string
}

export const historySessionsMock: HistorySessionMock[] = [
  {
    id: '1',
    title: '华北区五一档期备货',
    preview: '帮我看下牛肉面备货和安全库存建议……',
    timeLabel: '今天 09:40',
  },
  {
    id: '2',
    title: '通州店损耗偏高核查',
    preview: '草鱼损耗连续两周偏高，可能原因有哪些？',
    timeLabel: '昨天 18:12',
  },
  {
    id: '3',
    title: '五月经营月报口径',
    preview: '营业额同比要和门店数结构调整对齐吗？',
    timeLabel: '5月12日',
  },
]
