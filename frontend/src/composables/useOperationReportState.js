import { computed, reactive, ref } from 'vue'
import { cnWeekdayToWorkDay, defaultLocationText, workDailyFixedProjects, workWeekdayLabels, zhWeekdays } from '../config/appConstants'
import { addDays, formatCnDate, formatIsoDate, workWeekRange, workWeekRangeByDate } from '../utils/date'

export function useOperationReportState() {
  const weekDays = workWeekdayLabels
  const workWeekOffset = ref(0)
  const workWeekWeather = ref({ city: defaultLocationText, days: {} })
  const workDailySaved = reactive(Object.fromEntries(weekDays.map(day => [day, false])))
  const selectedWorkReportOwnerId = ref(null)
  const currentWorkWeek = computed(() => workWeekRange(workWeekOffset.value))
  const workWeekLabel = computed(() => currentWorkWeek.value.label)
  const workDayMetas = computed(() => Object.fromEntries(weekDays.map((day, index) => {
    const date = addDays(currentWorkWeek.value.start, index)
    const dateKey = formatIsoDate(date)
    const isToday = dateKey === formatIsoDate(new Date())
    const weather = workWeekWeather.value.days?.[dateKey] || {}
    return [day, {
      date: dateKey,
      title: `${formatCnDate(date)}，${zhWeekdays[date.getDay()]}`,
      isToday,
      city: weather.city || workWeekWeather.value.city || defaultLocationText,
      weather: weather.text || '暂无天气',
      temperature: weather.temperature || ''
    }]
  })))
  const createWorkDailyRows = () => workDailyFixedProjects.map((project, index) => ({
    no: index + 1,
    project,
    target: null,
    baseTarget: null,
    challengeTarget: null,
    actual: null,
    connected: null,
    content: '',
    remark: '',
    due: ''
  }))
  const workDailyRows = reactive(Object.fromEntries(weekDays.map(day => [day, createWorkDailyRows()])))
  const salesDailyDate = ref(formatIsoDate(new Date()))
  const salesDailyLoading = ref(false)
  const salesDailyData = ref(null)
  const salesDailyStatusFilter = ref('全部')
  const salesDailyViewTab = ref('overview')
  const selectedSalesDailyRow = ref(null)
  const salesDailyAiVisible = ref(false)
  const salesDailyReminderDialog = ref(false)
  const salesDailyReminderTarget = ref(null)
  const salesDailyReminderRemark = ref('请尽快补交今日日报，便于运营统计当日销售进展。')
  const salesDailyReminderSending = ref(false)
  const salesDailyContext = computed(() => {
    const date = new Date(`${salesDailyDate.value || formatIsoDate(new Date())}T00:00:00`)
    return { date, period: workWeekRangeByDate(date).label, day: cnWeekdayToWorkDay[date.getDay()] || '周一' }
  })
  const salesDailyRows = computed(() => {
    const rows = salesDailyData.value?.rows || []
    if (salesDailyStatusFilter.value === '全部') return rows
    if (salesDailyStatusFilter.value === '已提交') return rows.filter(row => row.submitted && row.status !== '待关注')
    if (salesDailyStatusFilter.value === '待关注') return rows.filter(row => row.status === '待关注')
    if (salesDailyStatusFilter.value === '未提交') return rows.filter(row => !row.submitted)
    return rows
  })
  const salesDailySummaryCards = computed(() => {
    const s = salesDailyData.value?.summary || {}
    return [
      { label: '应提交人数', value: s.total || 0, hint: '销售顾问角色', tone: 'blue' },
      { label: '已提交', value: s.submitted || 0, hint: `提交率 ${s.submitRate || '0%'}`, tone: 'green' },
      { label: '未提交', value: s.missing || 0, hint: '需运营主管提醒', tone: Number(s.missing || 0) ? 'amber' : 'green' },
      { label: '已提醒', value: s.reminded || 0, hint: '今日提醒记录', tone: Number(s.reminded || 0) ? 'blue' : 'green' },
      { label: '电话完成', value: s.callActual || 0, hint: `目标 ${s.callTarget || 0}`, tone: 'cyan' },
      { label: '接通率', value: s.callRate || '0%', hint: `${s.callConnected || 0}/${s.callActual || 0}`, tone: 'blue' },
      { label: '意向客户', value: s.intentActual || 0, hint: `目标 ${s.intentTarget || 0}`, tone: 'amber' }
    ]
  })
  const salesDailyAiSummary = computed(() => salesDailyData.value?.analysis || '暂无可汇总的销售顾问日报数据。')
  const callRate = row => {
    const actual = Number(row?.actual || 0)
    if (!actual) return '0%'
    return `${((Number(row?.connected || 0) / actual) * 100).toFixed(2)}%`
  }
  return { weekDays, workWeekOffset, workWeekWeather, workDailySaved, selectedWorkReportOwnerId, currentWorkWeek, workWeekLabel, workDayMetas, createWorkDailyRows, workDailyRows, salesDailyDate, salesDailyLoading, salesDailyData, salesDailyStatusFilter, salesDailyViewTab, selectedSalesDailyRow, salesDailyRows, salesDailySummaryCards, salesDailyContext, salesDailyAiVisible, salesDailyAiSummary, salesDailyReminderDialog, salesDailyReminderTarget, salesDailyReminderRemark, salesDailyReminderSending, callRate }
}
