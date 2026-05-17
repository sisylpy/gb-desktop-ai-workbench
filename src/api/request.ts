import axios from 'axios'
import { apiBase } from './config'

export const request = axios.create({
  baseURL: apiBase,
  /** 成本分析一轮约 55～60s+，联调阶段放宽 */
  timeout: 120_000,
})

request.interceptors.response.use(
  (res) => res,
  (err) => Promise.reject(err),
)
