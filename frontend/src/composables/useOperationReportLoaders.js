import { ElMessage } from 'element-plus'

export function useOperationReportLoaders({ api, token, isDemoToken, dashboardPeriod, weeklyOperationStatsData, monthlyOperationStatsData, staffWorkWeeklies }) {
  async function loadWeeklyOperationStats() {
    if (isDemoToken(token.value)) return null
    const res = await api.get('/operation-tracking/weekly-stats')
    if (res.data.code !== 200) {
      ElMessage.warning(res.data.message || '运营周报统计加载失败')
      return null
    }
    weeklyOperationStatsData.value = res.data.data
    return res.data.data
  }

  async function loadMonthlyOperationStats() {
    if (isDemoToken(token.value)) return null
    const now = new Date()
    const params = { year: Number(dashboardPeriod.value.year || now.getFullYear()), month: Number(dashboardPeriod.value.month || now.getMonth() + 1) }
    const res = await api.get('/operation-tracking/monthly-stats', { params })
    if (res.data.code !== 200) {
      ElMessage.warning(res.data.message || '运营月报统计加载失败')
      return null
    }
    monthlyOperationStatsData.value = res.data.data
    return res.data.data
  }

  async function loadStaffWorkWeeklies(periodLabel) {
    if (isDemoToken(token.value)) return
    const params = periodLabel ? { periodLabel } : {}
    const res = await api.get('/operation-tracking/staff-work-weeklies', { params })
    if (res.data.code === 200) staffWorkWeeklies.value = res.data.data || []
  }

  return { loadWeeklyOperationStats, loadMonthlyOperationStats, loadStaffWorkWeeklies }
}
