import { ElMessage } from 'element-plus'
import { defaultLocationText, workDailyFixedProjects } from '../config/appConstants'

export function useOperationDailyLoaders({ api, token, isDemoToken, user, reports, canManageOperationReports, selectedWorkReportOwnerId, workReportOwners, currentWorkWeek, weekDays, workDailyRows, workDailySaved, resetWorkDailyDay, salesDailyContext, salesDailyDate, salesDailyLoading, salesDailyData, selectedSalesDailyRow, canMaintainSalesDaily, workWeekWeather, defaultLocation = defaultLocationText }) {
  async function loadReports() {
    if (isDemoToken(token.value)) return
    const res = await api.get('/operation-tracking')
    if (res.data.code === 200) reports.value = res.data.data
  }

  async function loadWorkReportOwners() {
    if (!canManageOperationReports.value || isDemoToken(token.value)) return
    const res = await api.get('/operation-tracking/work-report-owners')
    if (res.data.code === 200) workReportOwners.value = res.data.data || []
  }

  async function loadWorkDailyRows() {
    if (isDemoToken(token.value)) return
    if (!selectedWorkReportOwnerId.value) selectedWorkReportOwnerId.value = Number(user.value?.id)
    const res = await api.get('/operation-tracking/work-daily', { params: { period: currentWorkWeek.value.label, ownerId: canManageOperationReports.value ? selectedWorkReportOwnerId.value : undefined } })
    if (res.data.code !== 200) return
    weekDays.forEach(day => { resetWorkDailyDay(day); workDailySaved[day] = false })
    ;(res.data.data || []).forEach(row => {
      const day = row.day || '周一'
      if (!workDailyRows[day]) return
      const project = workDailyFixedProjects.includes(row.project) ? row.project : '其他'
      const target = workDailyRows[day].find(item => item.project === project)
      if (!target) return
      target.no = row.no || target.no
      target.target = row.target ?? ''
      target.baseTarget = row.baseTarget ?? row.base_target ?? target.baseTarget ?? ''
      target.challengeTarget = row.challengeTarget ?? row.challenge_target ?? target.challengeTarget ?? ''
      target.actual = row.actual ?? ''
      target.connected = row.connected ?? ''
      target.content = row.content || target.content || ''
      target.remark = row.remark || target.remark || ''
      target.due = row.due || ''
      workDailySaved[day] = workDailySaved[day] || Boolean(row.saved)
      if (project === '其他' && !workDailyFixedProjects.includes(row.project) && row.project) target.content = [target.content, row.project, row.content].filter(Boolean).join('；')
    })
  }

  async function loadSalesDailyDashboard() {
    if (!canManageOperationReports.value || isDemoToken(token.value)) return
    salesDailyLoading.value = true
    try {
      const ctx = salesDailyContext.value
      const res = await api.get('/operation-tracking/sales-daily', { params: { period: ctx.period, day: ctx.day, date: salesDailyDate.value } })
      if (res.data.code === 200) {
        salesDailyData.value = res.data.data
        const rows = res.data.data?.rows || []
        selectedSalesDailyRow.value = !selectedSalesDailyRow.value || !rows.some(row => row.ownerId === selectedSalesDailyRow.value?.ownerId)
          ? rows[0] || null
          : rows.find(row => row.ownerId === selectedSalesDailyRow.value.ownerId) || rows[0] || null
      } else ElMessage.warning(res.data.message || '销售顾问日报加载失败')
    } finally {
      salesDailyLoading.value = false
    }
  }

  async function loadWorkWeekWeather() {
    if (isDemoToken(token.value)) return
    try {
      const res = await api.get('/operation-tracking/work-week-weather', { params: { startDate: currentWorkWeek.value.startDate, endDate: currentWorkWeek.value.endDate } })
      if (res.data.code === 200 && res.data.data) workWeekWeather.value = res.data.data
    } catch {
      workWeekWeather.value = { city: defaultLocation, days: {} }
    }
  }

  return { loadReports, loadWorkReportOwners, loadWorkDailyRows, loadSalesDailyDashboard, loadWorkWeekWeather }
}
