const currentDate = new Date()
export const currentYear = currentDate.getFullYear()
export const currentQuarter = Math.floor(currentDate.getMonth() / 3) + 1
export const currentMonth = currentDate.getMonth() + 1

export function padDatePart(value) {
  return String(value).padStart(2, '0')
}



export function formatCnDate(date) {
  return `${date.getFullYear()}年${padDatePart(date.getMonth() + 1)}月${padDatePart(date.getDate())}日`
}



export function formatIsoDate(date) {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`
}



export function startOfMondayWeek(date) {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  const day = copy.getDay() || 7
  copy.setDate(copy.getDate() - day + 1)
  return copy
}



export function addDays(date, days) {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}



export function isoWeekInfo(date) {
  const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = utcDate.getUTCDay() || 7
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1))
  return {
    year: utcDate.getUTCFullYear(),
    week: Math.ceil((((utcDate - yearStart) / 86400000) + 1) / 7)
  }
}



export function workWeekRange(offset = 0) {
  const start = addDays(startOfMondayWeek(new Date()), offset * 7)
  const end = addDays(start, 6)
  const info = isoWeekInfo(start)
  return {
    start,
    end,
    startDate: formatIsoDate(start),
    endDate: formatIsoDate(end),
    label: `${info.year}年第${padDatePart(info.week)}周（${formatCnDate(start)}-${formatCnDate(end)}）`
  }
}



export function workWeekRangeByDate(date) {
  const start = startOfMondayWeek(date)
  const end = addDays(start, 6)
  const info = isoWeekInfo(start)
  return {
    start,
    end,
    startDate: formatIsoDate(start),
    endDate: formatIsoDate(end),
    label: `${info.year}年第${padDatePart(info.week)}周（${formatCnDate(start)}-${formatCnDate(end)}）`
  }
}



export function defaultDashboardPeriod() {
  return { mode: 'year', year: currentYear, quarter: currentQuarter, month: currentMonth }
}



export function cloneDashboardPeriod(period) {
  return { mode: period.mode, year: period.year, quarter: period.quarter, month: period.month }
}



export function dashboardPeriodParams(period) {
  const params = { period: period.mode }
  if (period.mode === 'year' || period.mode === 'quarter' || period.mode === 'month') params.year = period.year
  if (period.mode === 'quarter') params.quarter = period.quarter
  if (period.mode === 'month') params.month = period.month
  return params
}



export function aiPeriodPayload(period) {
  return { ...dashboardPeriodParams(period) }
}



export function aiConversationHistory(messages) {
  return messages
    .filter(item => item && (item.role === 'user' || item.role === 'assistant') && item.text)
    .slice(-8)
    .map(item => ({ role: item.role, text: item.text }))
}



export function dashboardPeriodLabel(period) {
  if (!period) return '按年'
  if (period.mode === 'month') return `${period.year}年${String(period.month).padStart(2, '0')}月`
  if (period.mode === 'quarter') return `${period.year}年第${period.quarter}季度`
  if (period.mode === 'all') return '全部'
  return `${period.year}年`
}


