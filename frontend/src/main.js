import { createApp, ref, reactive, computed, onMounted } from 'vue'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { watch } from 'vue'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import * as Icons from '@element-plus/icons-vue'
import axios from 'axios'
import { useCascaderAreaData } from '@vant/area-data'
import appTemplate from './app-template'
import './style.css'

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '')
const apiBase = import.meta.env.VITE_API_BASE || `${basePath || ''}/api`
const appOrigin = import.meta.env.VITE_API_BASE ? new URL(import.meta.env.VITE_API_BASE).origin : ''
const brandVariant = import.meta.env.VITE_BRAND_VARIANT || 'rz'
const isIsoBrand = brandVariant === 'iso'
const appBrand = isIsoBrand ? '亿动优创' : '博雅韶华'
const appBrandAlt = isIsoBrand ? '亿动优创' : '博雅韶华'
const appCompany = isIsoBrand ? '西安亿动优创企业管理咨询有限公司' : '陕西博雅韶华企业管理咨询有限公司'
const appWebsite = isIsoBrand ? 'www.9001iso.cn' : 'www.9001rz.cn'
const appPlatformTitle = isIsoBrand ? '亿动优创・AI 智慧营销管理平台' : '博雅韶华・AI 智慧营销管理平台'
const appPlatformEn = isIsoBrand ? 'Yidong Youchuang・AI Intelligent Marketing Management Platform' : 'Boya Shaohua・AI Intelligent Marketing Management Platform'
const appLogoFile = isIsoBrand ? 'yidong-youchuang-logo.png?v=20260613-iso-yidong' : 'boya-shaohua-logo.png?v=20260613-rz-boya'
const appLogo = `${import.meta.env.BASE_URL}assets/${appLogoFile}`
const loginSupportQr = `${import.meta.env.BASE_URL}assets/login-support-qr.png`
const aiAssistantIcon = `${import.meta.env.BASE_URL}assets/ai-assistant-owl.png`
const appVersions = [
  { version: 'V2.2', name: 'PC最新版同步版 Build 28', file: 'operations-platform-v2.2-build28-android.apk', date: '2026-05-29', latest: true, features: ['同步最新版PC端', 'AI权限控制', '项目台账同步优化'] },
  { version: 'V2.1.1', name: '品牌预警安全版 Build 27', file: 'operations-platform-v2.1.1-build27-android.apk', date: '2026-05-27', latest: false, features: ['新版品牌标识', '年审与专利动态', '指纹登录与开屏引导'] },
  { version: 'V2.1.0', name: '柱状趋势滑动版 Build 26', file: 'operations-platform-v2.1.0-build26-android.apk', date: '2026-05-27', latest: false, features: ['回款趋势柱状图', '五模块滑动切换', '仅纵向内容滚动'] },
  { version: 'V2.1.0', name: '原型界面新版 Build 25', file: 'operations-platform-v2.1.0-build25-android.apk', date: '2026-05-27', latest: false, features: ['五模块新版界面', '独立合同与AI助手', 'PC同款品牌标识'] },
  { version: 'V2.0.1', name: '智能协同修复版', file: 'operations-platform-v2.0.1-android.apk', date: '2026-05-26', latest: false, features: ['优化手机二级页面返回', '支持系统返回键', '附件移动卡片适配'] },
  { version: 'V2.0.0', name: '智能协同首发版', file: 'operations-platform-v2.0.0-android.apk', date: '2026-05-26', latest: false, features: ['移动工作台', '风险提醒', '业务卡片视图'] }
]
const api = axios.create({ baseURL: apiBase })
api.interceptors.request.use(config => {
  const token = localStorage.getItem('icoa_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
let authExpiredNotified = false
api.interceptors.response.use(
  response => response,
  error => {
    const status = error?.response?.status
    const url = String(error?.config?.url || '')
    if (status === 401 && !url.includes('/auth/login') && !authExpiredNotified) {
      authExpiredNotified = true
      localStorage.removeItem('icoa_token')
      localStorage.removeItem('icoa_user')
      localStorage.removeItem('icoa_permissions')
      ElMessage.error(error?.response?.data?.message || '登录已失效，请重新登录')
      setTimeout(() => window.location.reload(), 800)
    }
    return Promise.reject(error)
  }
)
function assertApiOk(response) {
  if (response?.data && response.data.code !== undefined && response.data.code !== 200) {
    throw new Error(response.data.message || '保存失败')
  }
  return response?.data
}
const demoPermissions = [
  'dashboard:view', 'projects:view', 'projects:export', 'paper:view', 'cert:view',
  'operatorPatent:view', 'trademark:view', 'crm:view', 'opportunities:view', 'contracts:view', 'operationTracking:view', 'files:view', 'costs:view', 'system:view'
]
function isDemoToken(value = localStorage.getItem('icoa_token')) {
  return String(value || '').startsWith('demo-token')
}
function readStorageJson(key, fallback) {
  const raw = localStorage.getItem(key)
  if (!raw) return fallback
  try {
    return JSON.parse(raw)
  } catch {
    localStorage.removeItem(key)
    return fallback
  }
}
const projectTypes = ['论文', '软著', '认证', '专利', '商标', '其他']
const useUnifiedProjectChart = true
const certificationSubjectOptions = [
  'ISO9001 质量管理体系',
  'ISO14001 环境管理体系',
  'ISO45001 职业健康安全管理体系',
  'ISO27001 信息安全管理体系',
  'ISO20000 信息技术服务管理体系',
  'HSE 管理体系',
  'GJB9001C 武器装备质量管理体系',
  'CMMI',
  'ITSS',
  'CS 信息系统建设和服务能力',
  'DCMM 数据管理能力成熟度',
  '两化融合管理体系',
  '知识产权管理体系',
  '其他'
]
const currentDate = new Date()
const currentYear = currentDate.getFullYear()
const currentQuarter = Math.floor(currentDate.getMonth() / 3) + 1
const currentMonth = currentDate.getMonth() + 1
const defaultLocationText = '西安'

const zhWeekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const workWeekdayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const cnWeekdayToWorkDay = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const workDailyFixedProjects = ['电话数量', '意向客户', '微信数量', '其他']
const crmAreaOptions = useCascaderAreaData().map(toElementAreaOption)

function toElementAreaOption(option) {
  return {
    label: option.text,
    value: option.text,
    children: option.children?.map(toElementAreaOption)
  }
}

function findCrmRegionPath(region) {
  const raw = String(region || '').trim()
  if (!raw) return []
  const parts = raw.split(/[\/,，、\s]+/).map(item => item.trim()).filter(Boolean)
  if (parts.length >= 3) return parts.slice(0, 3)
  for (const province of crmAreaOptions) {
    if (raw === province.label) return [province.label]
    for (const city of province.children || []) {
      if (raw === city.label) return [province.label, city.label]
      for (const county of city.children || []) {
        if (raw === county.label || raw.endsWith(county.label)) return [province.label, city.label, county.label]
      }
    }
  }
  return parts.length ? parts : [raw]
}

function crmRegionLabelVariants(label) {
  const raw = String(label || '').trim()
  const short = raw.replace(/(省|市|区|县|自治州|地区|盟|特别行政区)$/u, '')
  return Array.from(new Set([raw, short].filter(item => item.length >= 2)))
}

function crmAddressIncludes(address, label) {
  return crmRegionLabelVariants(label).some(item => address.includes(item))
}

function findCrmRegionPathByAddress(address) {
  const raw = String(address || '').replace(/\s+/g, '')
  if (!raw) return []
  let best = { score: 0, path: [] }
  for (const province of crmAreaOptions) {
    const provinceMatched = crmAddressIncludes(raw, province.label)
    const provinceScore = provinceMatched ? 2 : 0
    if (provinceScore > best.score) best = { score: provinceScore, path: [province.label] }
    for (const city of province.children || []) {
      const cityMatched = crmAddressIncludes(raw, city.label)
      const cityScore = provinceScore + (cityMatched ? 3 : 0)
      if (cityScore > best.score) best = { score: cityScore, path: [province.label, city.label] }
      for (const county of city.children || []) {
        if (county.label === '市辖区') continue
        const countyMatched = crmAddressIncludes(raw, county.label)
        const countyScore = cityScore + (countyMatched ? 5 : 0)
        if (countyScore > best.score) best = { score: countyScore, path: [province.label, city.label, county.label] }
      }
    }
  }
  return best.score >= 3 ? best.path : []
}

function padDatePart(value) {
  return String(value).padStart(2, '0')
}

function formatCnDate(date) {
  return `${date.getFullYear()}年${padDatePart(date.getMonth() + 1)}月${padDatePart(date.getDate())}日`
}

function formatIsoDate(date) {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`
}

function startOfMondayWeek(date) {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  const day = copy.getDay() || 7
  copy.setDate(copy.getDate() - day + 1)
  return copy
}

function addDays(date, days) {
  const copy = new Date(date)
  copy.setDate(copy.getDate() + days)
  return copy
}

function isoWeekInfo(date) {
  const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = utcDate.getUTCDay() || 7
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1))
  return {
    year: utcDate.getUTCFullYear(),
    week: Math.ceil((((utcDate - yearStart) / 86400000) + 1) / 7)
  }
}

function workWeekRange(offset = 0) {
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

function workWeekRangeByDate(date) {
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

function defaultDashboardPeriod() {
  return { mode: 'year', year: currentYear, quarter: currentQuarter, month: currentMonth }
}

function cloneDashboardPeriod(period) {
  return { mode: period.mode, year: period.year, quarter: period.quarter, month: period.month }
}

function dashboardPeriodParams(period) {
  const params = { period: period.mode }
  if (period.mode === 'year' || period.mode === 'quarter' || period.mode === 'month') params.year = period.year
  if (period.mode === 'quarter') params.quarter = period.quarter
  if (period.mode === 'month') params.month = period.month
  return params
}

function aiPeriodPayload(period) {
  return { ...dashboardPeriodParams(period) }
}

function aiConversationHistory(messages) {
  return messages
    .filter(item => item && (item.role === 'user' || item.role === 'assistant') && item.text)
    .slice(-8)
    .map(item => ({ role: item.role, text: item.text }))
}

function dashboardPeriodLabel(period) {
  if (!period) return '按年'
  if (period.mode === 'month') return `${period.year}年${String(period.month).padStart(2, '0')}月`
  if (period.mode === 'quarter') return `${period.year}年第${period.quarter}季度`
  if (period.mode === 'all') return '全部'
  return `${period.year}年`
}

function splitCertificationSubjects(value) {
  const raw = String(value || '').trim()
  if (!raw) return { selected: [], other: '' }
  let normalized = raw
    .replace(/三体系/g, 'ISO9001 质量管理体系、ISO14001 环境管理体系、ISO45001 职业健康安全管理体系')
    .replace(/[，,\/;；\n]+/g, '、')
  const parts = normalized.split('、').map(item => item.trim()).filter(Boolean)
  const selected = []
  const other = []
  for (const item of parts) {
    const option = certificationSubjectOptions.find(opt => opt !== '其他' && (opt === item || opt.startsWith(item) || item.startsWith(opt.split(' ')[0])))
    if (option && !selected.includes(option)) selected.push(option)
    else if (!other.includes(item)) other.push(item)
  }
  if (other.length && !selected.includes('其他')) selected.push('其他')
  return { selected, other: other.join('、') }
}

function joinCertificationSubjects(selected, other) {
  const values = (selected || []).filter(item => item && item !== '其他')
  const custom = String(other || '').trim()
  if (custom) values.push(custom)
  return [...new Set(values)].join('、')
}

const App = {
  setup() {
    if (isDemoToken()) {
      localStorage.removeItem('icoa_token')
      localStorage.removeItem('icoa_user')
      localStorage.removeItem('icoa_permissions')
    }
    const token = ref(localStorage.getItem('icoa_token') || '')
    const storedUser = readStorageJson('icoa_user', null)
    const storedPermissions = readStorageJson('icoa_permissions', [])
    const user = ref(storedUser && typeof storedUser === 'object' ? storedUser : null)
    const permissions = ref(Array.isArray(storedPermissions) ? storedPermissions : [])
    const active = ref('dashboard')
    const retiredPages = new Set(isIsoBrand ? [] : ['operatorPatents'])
    const mobileHistory = ref([])
    const showMobileGuide = ref(Boolean(import.meta.env.VITE_API_BASE) && localStorage.getItem('icoa_guide_done') !== 'yes')
    const guidePage = ref(0)
    const biometricEnabled = ref(localStorage.getItem('icoa_biometric_enabled') === 'yes')
    const biometricAvailable = ref(false)
    const mobileSlideDirection = ref('')
    const mobileTrendBars = [
      { month: '12月', value: 18 },
      { month: '1月', value: 32 },
      { month: '2月', value: 45 },
      { month: '3月', value: 68 },
      { month: '4月', value: 62 },
      { month: '本月', value: 82 }
    ]
    let mobileTouchStartX = 0
    let mobileTouchStartY = 0
    let mobileTouchLocked = false
    let mobileSlideTimer = null
    const mobileContractFilter = ref('all')
    const dashboardPeriod = ref(defaultDashboardPeriod())
    const dashboardPeriodDraft = reactive(defaultDashboardPeriod())
    const periodDialog = ref(false)
    const dashboardYears = computed(() => {
      const years = []
      for (let year = currentYear + 1; year >= currentYear - 8; year -= 1) years.push(year)
      return years
    })
    const quarterOptions = [1, 2, 3, 4]
    const monthOptions = Array.from({ length: 12 }, (_, index) => index + 1)
    const dashboardPeriodText = computed(() => dashboardPeriodLabel(dashboardPeriod.value))
    const summaryFilters = reactive({ projectType: '' })
    const overviewDrilldownType = ref('')
    const activeSummaryType = computed({
      get: () => summaryFilters.projectType,
      set: value => {
        summaryFilters.projectType = value || ''
      }
    })
    const aiOpen = ref(false)
    const assistantVisible = ref(true)
    const aiQuestion = ref('')
    const aiSending = ref(false)
    const aiMessages = ref([
      { role: 'assistant', text: '你好，我是运营助手。可以直接问我项目、回款、年审、专利和论文情况。' }
    ])
    const aiSuggestions = ['统计项目情况', '查看未回款', '认证年审提醒', '论文情况']
    const projectType = ref('')
    const loading = ref(false)
    const loginForm = reactive({ username: '', password: '' })
    const loginTimeText = ref('')
    const dashboardNow = ref(new Date())
    const dashboardWeather = ref({ city: defaultLocationText, text: '加载中', temp: '--', emoji: '☁️' })
    const dashboardClockInfo = computed(() => {
      const now = dashboardNow.value
      const pad = value => String(value).padStart(2, '0')
      const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
      return {
        date: `${now.getFullYear()}年${pad(now.getMonth() + 1)}月${pad(now.getDate())}日`,
        time: `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
        weekday: weekdays[now.getDay()],
        hourAngle: ((now.getHours() % 12) + now.getMinutes() / 60) * 30,
        minuteAngle: (now.getMinutes() + now.getSeconds() / 60) * 6,
        secondAngle: now.getSeconds() * 6,
        weather: `${dashboardWeather.value.city} · ${dashboardWeather.value.text}`
      }
    })
    const dashboard = ref({})
    const projects = ref([])
    const certifications = ref([])
    const annualReviewSummary = ref({})
    const annualReviewImporting = ref(false)
    const annualReviewRows = ref([])
    const annualReviewTotal = ref(0)
    const annualReviewPage = ref(1)
    const annualReviewPageSize = ref(10)
    const annualReviewFilter = ref('all')
    const annualReviewKeyword = ref('')
    const annualReviewBodyFilter = ref('')
    const annualReviewBodyList = ref([])
    const annualReviewSelected = ref([])
    const annualReviewTable = ref(null)
    const annualReviewRemarkVisible = ref(false)
    const annualReviewRemarkRow = ref(null)
    const annualReviewRemarkText = ref('')
    const annualReviewBatchModifyVisible = ref(false)
    const annualReviewBatchStatus = ref('')
    const annualReviewBatchAction = ref('')
    const annualReviewBatchRemark = ref('')
    const annualReviewAuthVisible = ref(false)
    const annualReviewAuthForm = reactive({ username: '', password: '' })
    const annualReviewAuthSubmitting = ref(false)
    const annualReviewAuthError = ref('')
    const annualReviewPendingOp = ref('')
    const annualReviewConfirmToken = ref('')
    const annualReviewDeleteConfirmVisible = ref(false)
    const annualReviewDeleteConfirmChecked = ref(false)
    const annualReviewDedupLoading = ref(false)
    const operatorPatents = ref([])
    const operatorPatentSummary = ref({})
    const operatorPatentFiles = ref([])
    const contracts = ref([])
    const contractSummary = ref({})
    const contractFiles = ref([])
    const papers = ref([])
    const paperSummary = ref({})
    const trademarks = ref([])
    const trademarkSummary = ref({})
    const projectFiles = ref([])
    const paperFiles = ref([])
    const certFiles = ref([])
    const trademarkFiles = ref([])
    const stagingFiles = ref([])
    const syncLogs = ref([])
    const showSyncLogs = ref(false)
    const costs = ref([])
    const files = ref([])
    const systemUsers = ref([])
    const systemRoles = ref([])
    const systemPermissions = ref([])
    const systemLoginLogs = ref([])
    const selectedLoginLogIds = ref([])
    // 批量操作 + 管理员验证
    const authModalVisible = ref(false)
    const authForm = reactive({ username: '', password: '' })
    const authSubmitting = ref(false)
    const authErrorMsg = ref('')
    const authPendingOp = ref('')
    const authConfirmToken = ref('')
    const authOperationDesc = ref('')
    const deleteConfirmVisible = ref(false)
    const deleteConfirmChecked = ref(false)
    const batchSelectedIds = ref([])
    const batchSelectedReports = ref([])
    // 数据备份专区
    const dataBackupList = ref([])
    const dataBackupLoading = ref(false)
    const dataBackupKeyword = ref('')
    const dataBackupDateRange = ref(null)
    const dataBackupReason = ref('')
    const dataBackupExpandedRows = reactive({})
    const restoreAuthVisible = ref(false)
    const restoreAuthForm = reactive({ username: '', password: '' })
    const purgeAuthVisible = ref(false)
    const purgeConfirmVisible = ref(false)
    const purgeConfirmChecked = ref(false)
    const purgeTargetBatchId = ref('')
    const purgeConfirmToken = ref('')
    const dataViewVisible = ref(false)
    const viewingBackupData = ref('')
    const dataBackupStats = computed(() => {
      const rows = dataBackupList.value || []
      const totalReports = rows.reduce((sum, row) => sum + Number(row.report_count || 0), 0)
      const totalSize = rows.reduce((sum, row) => sum + Number(row.total_size || 0), 0)
      const deleteBatches = rows.filter(row => row.backup_reason === 'BATCH_DELETE').length
      const latest = rows[0]?.created_at || '-'
      return { batches: rows.length, totalReports, totalSize, deleteBatches, latest }
    })
    const selectedRolePermissions = ref([])
    const keyword = ref('')
    const lastExcelName = ref('')
    const notificationsEnabled = ref(localStorage.getItem('icoa_alerts') === 'enabled')
    const reportMode = ref('周报')
    const aiReportDraftVisible = ref(false)
    const reportScope = ref('全部项目')
    const reportViewDialog = ref(false)
    const reportEditDialog = ref(false)
    const selectedReport = ref(null)
    const reportEditForm = reactive({ title: '', type: '运营周报', period: '', owner: '', status: '草稿', content: '' })
    const reports = ref([])
    const filteredReports = computed(() => reports.value.filter(item => item.type === reportMode.value))
    const selectedReportOwner = ref('')
    const reportDraftSections = [
      { title: '一、本周期经营概览', content: '本周期项目台账共128项，合同金额128.60万元，采购额42.60万元，净销售额86.00万元，已回款92.40万元，未回款36.80万元。' },
      { title: '二、项目进展情况', content: '论文、软著、认证、专利、其他项目整体推进平稳，其中认证年审和专利补正存在临期事项，需要优先跟进。' },
      { title: '三、回款与风险事项', content: '本周期回款跟随大屏筛选周期统计。当前重点风险为已交付未回款项目和年审逾期项目，建议本周优先处理2项回款异常。' },
      { title: '四、下周期工作计划', content: '完成逾期年审安排、推进合同回款确认、补齐专利材料，并将本周待办处理结果同步回填项目台账。' }
    ]
    const reportCenterTab = ref('weekly')
    const workReportVisible = ref(false)
    const draftEdits = reactive({})
    const weeklyOperationStatsData = ref(null)
    const monthlyOperationStatsData = ref(null)
    const staffWorkWeeklies = ref([])
    const workReportOwners = ref([])
    const reportDataSources = [
      { module: '合同管理', content: '落单合同、合同金额、客户项目', status: '已接入' },
      { module: '项目台账', content: '项目阶段、进度、风险、负责人', status: '已接入' },
      { module: '运营大屏', content: '项目总量、销售额、采购额、回款额', status: '已接入' }
    ]
    const weekDays = workWeekdayLabels
    const workWeekOffset = ref(0)
    const workWeekWeather = ref({ city: defaultLocationText, days: {} })
    const workDailySaved = reactive(Object.fromEntries(workWeekdayLabels.map(day => [day, false])))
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
    const unreadNotifications = ref([])
    const activeNotification = ref(null)
    const notificationDialog = ref(false)
    const salesDailyContext = computed(() => {
      const date = new Date(`${salesDailyDate.value || formatIsoDate(new Date())}T00:00:00`)
      return {
        date,
        period: workWeekRangeByDate(date).label,
        day: cnWeekdayToWorkDay[date.getDay()] || '周一'
      }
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
    const knowledgeKeyword = ref('')
    const knowledgeCategories = ['全部', '论文知识库', '认证知识库', '前沿技术知识库', '专利案例库', '制度模板库']
    const knowledgeCategory = ref('全部')
    const knowledgeFiles = ref([
      { title: 'SCI论文结构与投稿检查模板', category: '论文知识库', type: 'DOCX', updated: '2026-05-26', owner: '成果组', uploader: '系统管理员' },
      { title: 'ISO27001 年审审核要点解读', category: '认证知识库', type: 'PDF', updated: '2026-05-27', owner: '认证组', uploader: '系统管理员' },
      { title: 'ISO9001 监督审核资料清单', category: '认证知识库', type: 'XLSX', updated: '2026-05-25', owner: '认证组', uploader: '系统管理员' },
      { title: '大模型可信评估白皮书', category: '前沿技术知识库', type: 'PDF', updated: '2026-05-27', owner: '研究中心', uploader: '系统管理员' },
      { title: '通信领域发明专利授权案例', category: '专利案例库', type: 'PDF', updated: '2026-05-24', owner: '专利组', uploader: '系统管理员' },
      { title: '项目交付材料标准模板', category: '制度模板库', type: 'DOCX', updated: '2026-05-23', owner: '运营部', uploader: '系统管理员' }
    ])
    const knowledgeUploadDialog = ref(false)
    const knowledgePreviewDialog = ref(false)
    const selectedKnowledgeFile = ref(null)
    const knowledgeUploadFile = ref(null)
    const knowledgeUploadForm = reactive({ title: '', category: '制度模板库', owner: '运营部', summary: '' })
    const userRoleCodes = computed(() => {
      if (Array.isArray(user.value?.role_codes)) return user.value.role_codes
      return user.value?.role_code ? [user.value.role_code] : []
    })
    const hasRole = code => userRoleCodes.value.includes(code)
    const isSalesConsultant = computed(() => hasRole('sales_consultant'))
    const isSystemAdmin = computed(() =>
      hasRole('system_admin') ||
      hasRole('admin') ||
      ['admin', 'system_admin'].includes(user.value?.username)
    )
    const canManageAnnouncements = computed(() => isSystemAdmin.value || hasRole('super_admin') || hasRole('business_admin') || hasRole('operation_manager'))
    const canManageGlobalPopups = computed(() => canManageAnnouncements.value)
    const canDownloadAnnualReview = computed(() => isSystemAdmin.value || hasRole('super_admin') || hasRole('operation_manager'))
    const defaultAnnouncementRows = [
      { title: '6月认证项目资料归档要求', scope: '全员', publisher: '运营部', publishDate: '2026-06-01', expireDate: '2026-06-30', status: '已发布', pinned: true, summary: '所有认证项目需在交付后3个工作日内完成证书、审核计划、整改记录归档。' },
      { title: '客户响应与交付事项值班安排', scope: '商务组、项目组', publisher: '综合部', publishDate: '2026-06-03', expireDate: '2026-06-10', status: '已发布', pinned: true, summary: '客户咨询由值班商务统一登记，紧急交付事项同步到运营事务通知和运营事务跟踪。' },
      { title: '知识库模板更新：ISO9001审核清单', scope: '认证组', publisher: '认证组', publishDate: '2026-05-27', expireDate: '2026-07-31', status: '草稿', pinned: false, summary: '新版监督审核资料清单已上传，请认证组按最新版模板准备客户材料。' }
    ]
    const announcements = ref(isDemoToken(token.value) ? defaultAnnouncementRows : [])
    const announcementDialog = ref(false)
    const announcementDetailDialog = ref(false)
    const announcementForm = reactive(defaultAnnouncement())
    const selectedAnnouncement = ref(null)
    const globalPopups = ref([])
    const globalPopupDialog = ref(false)
    const globalPopupReceiptDialog = ref(false)
    const globalPopupForm = reactive(defaultGlobalPopup())
    const selectedGlobalPopup = ref(null)
    const globalPopupReceipts = ref([])
    const globalPopupTargets = reactive({ roles: [], departments: [], users: [] })
    const publishedAnnouncements = computed(() => announcements.value.filter(row => row.status === '已发布').sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.publishDate || '').localeCompare(String(a.publishDate || ''))))
    const dashboardAnnouncementRows = computed(() => publishedAnnouncements.value.slice(0, 4))
    const opportunityKeyword = ref('')
    const opportunityStageFilter = ref('全部')
    const opportunityView = ref('win')
    const opportunityDialog = ref(false)
    const opportunityStages = ['跟进中', '成交', '丢单']
    const defaultOpportunityRows = [
      { code: 'SJ-202606-001', customer: '陕西云启信息科技有限公司', contact: '刘经理', phone: '13800010001', type: '认证', title: 'ISO27001信息安全管理体系认证', source: '老客户转介绍', stage: '方案报价', amount: 68000, probability: 65, owner: '张经理', nextAction: '发送报价单并确认审核范围', nextDate: '2026-06-03', lastFollow: '已完成需求访谈，客户关注取证周期。', createdAt: '2026-06-01', archived: false, attachments: [{ name: 'ISO27001方案报价单.pdf', category: '方案报价单', size: 248000 }] },
      { code: 'SJ-202605-018', customer: '宁夏乾一科技有限公司', contact: '王总', phone: '13900010002', type: '软著', title: '智能巡检平台软著与操作手册', source: '官网咨询', stage: '合同谈判', amount: 42000, probability: 80, owner: '李顾问', nextAction: '确认付款节点并发合同初稿', nextDate: '2026-06-02', lastFollow: '客户已认可报价，等待法务确认合同条款。', createdAt: '2026-05-28', archived: false, attachments: [{ name: '软著服务报价单.xlsx', category: '方案报价单', size: 86000 }] },
      { code: 'SJ-202605-014', customer: '杭州云创智能科技有限公司', contact: '陈工', phone: '13700010003', type: '专利', title: '多屏拼接接口自锁结构专利布局', source: '商务拜访', stage: '需求确认', amount: 96000, probability: 45, owner: '赵老师', nextAction: '补充技术交底材料并评估可授权点', nextDate: '2026-06-05', lastFollow: '技术负责人已提供初版结构图，需进一步拆分权利要求。', createdAt: '2026-05-25', archived: false, attachments: [] }
    ]
    const opportunities = ref([])
    const opportunityForm = reactive(defaultOpportunity())
    const opportunityPendingFiles = ref([])
    const crmCustomerKeyword = ref('')
    const privateCustomers = ref([])
    const publicCustomers = ref([])
    const crmPrivateCreatedRange = ref([])
    const crmPrivateMarkerColor = ref('')
    const crmPrivateCommunicationStatus = ref('')
    const crmPrivateReleaseRange = ref([])
    const crmPrivateReleaseDue = ref('')
    const crmCustomerDialog = ref(false)
    const crmCustomerPool = ref('private')
    const crmCustomerForm = reactive(defaultCrmCustomer())
    const crmCustomerReadOnly = ref(false)
    const crmCommunicationRecords = ref([])
    const canManageCrmCustomer = computed(() => isSystemAdmin.value || hasRole('super_admin') || hasRole('operation_manager'))
    const crmCanAppendCommunication = computed(() => Boolean(crmCustomerForm.id) && !canManageCrmCustomer.value && crmCustomerPool.value === 'private')
    const crmHasNewCommunicationRecords = computed(() => (crmCommunicationRecords.value || []).some(row => !row.id && String(row.content || '').trim()))
    const crmCanSaveCustomer = computed(() => !crmCustomerReadOnly.value || crmHasNewCommunicationRecords.value)
    const crmCustomerSaveLabel = computed(() => crmCanAppendCommunication.value ? '保存新增沟通' : '保存并提交信息')
    const crmMarkerColorOptions = [
      { value: 'high', label: '高意向', color: '#168247' },
      { value: 'middle', label: '中意向', color: '#1d65d8' },
      { value: 'low', label: '低意向', color: '#667085' },
      { value: 'none', label: '无意向', color: '#d92d20' }
    ]
    const crmCommunicationStatusOptions = ['第一次沟通', '二次沟通', '多次沟通', '深度洽谈', '已报价', '待签约']
    const crmServiceInterestOptions = ['ISO9001', 'ISO9001质量管理体系', 'ISO三体系', 'AAA信用认证', 'AAA信用等级企业', '国军标', '商标', '商标注册', '软件著作权', '软件著作权申报', '实用新型', '发明专利', '高新企业', '工程建设体系-50430', 'ISO27001信息安全', 'ISO22000食品安全', 'HSE健康安全环境体系', 'HACCP危害分析关键控制点', '综合服务认证', '企业资质办理', '企业联系认证', '其他']
    const crmCommunicationMethodOptions = ['电话', '微信', '现场拜访']
    const crmRegionOptions = crmAreaOptions
    const crmRegionCascaderProps = { value: 'label', label: 'label', children: 'children', checkStrictly: false }
    let crmAddressRegionTimer = null
    function syncCrmRegionFromAddress(showMessage = true) {
      if (crmCustomerReadOnly.value) return
      const path = findCrmRegionPathByAddress(crmCustomerForm.address)
      if (!path.length) return
      const current = Array.isArray(crmCustomerForm.regionPath) ? crmCustomerForm.regionPath.join('/') : ''
      const next = path.join('/')
      if (current === next) return
      crmCustomerForm.regionPath = path
      crmCustomerForm.region = next
      if (showMessage === true) ElMessage.success(`已根据地址匹配地区：${next}`)
    }
    watch(() => crmCustomerForm.address, () => {
      if (crmAddressRegionTimer) clearTimeout(crmAddressRegionTimer)
      crmAddressRegionTimer = setTimeout(() => syncCrmRegionFromAddress(false), 500)
    })
    const crmReleaseDialog = ref(false)
    const crmReleaseTarget = ref(null)
    const crmReleaseForm = reactive({ reasonType: '', reason: '暂无需求', remark: '' })
    const crmPublicCustomerDetail = ref(null)
    const crmPublicCommunicationContent = ref('')
    const crmClaimDialog = ref(false)
    const crmClaimTarget = ref(null)
    const crmClaimReason = ref('')
    // === 公海池增强筛选 ===
    const crmPublicFilterServiceInterest = ref('')
    const crmPublicFilterCustomerLevel = ref('')
    const crmPublicFilterPublicDaysMin = ref('')
    const crmPublicFilterPublicDaysMax = ref('')
    const crmPublicFilterPrevOwner = ref('')
    const crmPublicViewMode = ref('list') // 'list' | 'card'
    const crmTodayClaimCount = ref(0)
    const crmDailyClaimMax = 50
    // === 超时预警 ===
    const crmTimeoutWarnings = ref([])
    const crmTimeoutWarningVisible = ref(false)
    // === 分配 ===
    const crmAssignDialog = ref(false)
    const crmAssignTarget = ref(null)
    const crmAssignForm = reactive({ targetUserId: null, targetUserName: '', remark: '' })
    // === 客户删除（管理员验证） ===
    const crmDeleteDialog = ref(false)
    const crmDeleteTarget = ref(null)
    const crmDeleteAuthForm = reactive({ reason: '', username: '', password: '' })
    const crmDeleteError = ref('')
    const crmDeleteSubmitting = ref(false)
    const crmAssignUserOptions = ref([])
    // === 私域补充字段 ===
    const crmPrivateFieldDialog = ref(false)
    const crmPrivateFieldTarget = ref(null)
    const crmPrivateFieldForm = reactive({ opportunityStage: '', estimatedAmount: '', expectedCloseDate: '', tags: '', lossReason: '', nextFollowDate: '' })
    const crmOpportunityStageOptions = ['初步沟通', '需求确认', '报价', '谈判', '签约', '赢单', '丢单']
    const crmImportDialog = ref(false)
    const crmImportLoading = ref(false)
    const crmImportBatch = ref(null)
    const crmImportBatches = ref([])
    const crmImportStrategy = ref('SKIP')
    // === 天衣云公海池 ===
    const crmTyyCustomers = ref([])
    const crmTyyKeyword = ref('')
    const crmTyyFilterServiceInterest = ref('')
    const crmTyyFilterCustomerLevel = ref('')
    const crmTyyFilterPrevOwner = ref('')
    const crmTyyFilterPublicSourceStart = ref('')
    const crmTyyFilterPublicSourceEnd = ref('')
    const crmTyyFilterCreatedStart = ref('')
    const crmTyyFilterCreatedEnd = ref('')
    const crmTyyFilterPublicDays = ref('')
    const crmTyyFilterPhoneState = ref('')
    const crmTyyFilterSource = ref('')
    const crmTyySortBy = ref('publicSourceAt')
    const crmTyyMoreFilters = ref(false)
    const crmTyyPage = ref(1)
    const crmTyyPageSize = ref(20)
    const crmTyyTotal = ref(0)
    const crmTyyLoading = ref(false)
    const crmTyyTodayClaimCount = ref(0)
    const crmTyyDailyClaimMax = 50
    const crmTyyPublicCustomerDetail = ref(null)
    const crmTyyCommunicationContent = ref('')
    const crmTyyCommunicationRecords = ref([])
    const crmTyyClaimDialog = ref(false)
    const crmTyyClaimTarget = ref(null)
    const crmTyyLevelTiles = computed(() => {
      const counts = { '高意向': 0, '中意向': 0, '低意向': 0, '无等级': 0 }
      crmTyyCustomers.value.forEach(row => {
        const level = row.customerLevel || '无等级'
        const key = Object.prototype.hasOwnProperty.call(counts, level) ? level : '无等级'
        counts[key] += 1
      })
      return [
        { label: '全部客户', value: '', count: crmTyyTotal.value || crmTyyCustomers.value.length, desc: '当前筛选范围', tone: 'all' },
        { label: '高意向', value: '高意向', count: counts['高意向'], desc: '优先认领与分配', tone: 'high' },
        { label: '中意向', value: '中意向', count: counts['中意向'], desc: '建议持续跟进', tone: 'mid' },
        { label: '低意向', value: '低意向', count: counts['低意向'], desc: '批量沉淀维护', tone: 'low' },
        { label: '无等级', value: '无等级', count: counts['无等级'], desc: '待补充线索质量', tone: 'none' }
      ]
    })
    const crmCustomerStats = computed(() => ({
      privateTotal: privateCustomers.value.length,
      publicTotal: publicCustomers.value.length,
      todayFollow: privateCustomers.value.filter(row => row.nextFollowDate && row.nextFollowDate <= new Date().toISOString().slice(0, 10)).length,
      highIntent: privateCustomers.value.filter(row => row.markerColor === 'high' || ['A', '重点', '高意向'].includes(row.customerLevel) || String(row.tags || '').includes('高意向')).length,
      overdueRelease: privateCustomers.value.filter(row => row.releaseAt && row.releaseAt < new Date().toISOString().slice(0, 10) && row.dealStatus !== '已成交' && row.status !== '已成交').length
    }))
    const crmPrivateFilterStats = computed(() => {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const inDays = days => {
        const target = new Date(today)
        target.setDate(target.getDate() + days)
        return target
      }
      const toDate = value => {
        if (!value) return null
        const date = new Date(`${value}T00:00:00`)
        return Number.isNaN(date.getTime()) ? null : date
      }
      return {
        total: privateCustomers.value.length,
        highIntent: privateCustomers.value.filter(row => row.markerColor === 'high').length,
        quoteOrSign: privateCustomers.value.filter(row => ['已报价', '待签约'].includes(row.communicationStatus)).length,
        releaseSoon: privateCustomers.value.filter(row => {
          const date = toDate(row.releaseAt)
          return date && date >= today && date <= inDays(7)
        }).length,
        overdue: privateCustomers.value.filter(row => {
          const date = toDate(row.releaseAt)
          return date && date < today
        }).length
      }
    })
    const crmPrivateFilterSummary = computed(() => {
      const parts = []
      if (crmPrivateCreatedRange.value?.length === 2) parts.push('录入时间')
      if (crmPrivateMarkerColor.value) parts.push(crmMarkerColorOptions.find(item => item.value === crmPrivateMarkerColor.value)?.label || '意向标记')
      if (crmPrivateCommunicationStatus.value) parts.push(crmPrivateCommunicationStatus.value)
      if (crmPrivateReleaseRange.value?.length === 2) parts.push('转公海时间')
      if (crmPrivateReleaseDue.value) parts.push({ '3days': '3天内转公海', '7days': '7天内转公海', overdue: '已超期' }[crmPrivateReleaseDue.value])
      return parts.filter(Boolean).join('、') || '全部私域客户'
    })
    const crmTodayFollowRows = computed(() => privateCustomers.value.filter(row => row.nextFollowDate && row.nextFollowDate <= new Date().toISOString().slice(0, 10)).slice(0, 6))
    const crmHighIntentRows = computed(() => privateCustomers.value.filter(row => row.markerColor === 'high' || ['A', '重点', '高意向'].includes(row.customerLevel) || String(row.tags || '').includes('高意向')).slice(0, 6))
    const crmOverdueReleaseRows = computed(() => privateCustomers.value.filter(row => row.releaseAt && row.releaseAt < new Date().toISOString().slice(0, 10) && row.dealStatus !== '已成交' && row.status !== '已成交').slice(0, 6))
    const opportunityStats = computed(() => {
      const total = opportunities.value.length
      const activeRows = opportunities.value.filter(row => row.resultStatus === '跟进中' || row.resultStatus === '等待')
      const amount = opportunities.value.reduce((sum, row) => sum + Number(row.amount || 0), 0)
      return { total, leads: activeRows.length, active: activeRows.length, amount, weighted: amount, win: opportunities.value.filter(row => row.resultStatus === '成交').length, lost: opportunities.value.filter(row => row.resultStatus === '丢单').length }
    })
    const opportunityFunnel = computed(() => opportunityStages.map(stage => {
      const rows = opportunities.value.filter(row => row.resultStatus === stage)
      return { stage, count: rows.length, amount: rows.reduce((sum, row) => sum + Number(row.amount || 0), 0) }
    }))
    const filteredOpportunities = computed(() => {
      const keywordText = opportunityKeyword.value.trim().toLowerCase()
      return opportunities.value.filter(row => {
        const matchesKeyword = !keywordText || [row.code, row.customer, row.contact, row.phone, row.type, row.title, row.owner].some(value => String(value || '').toLowerCase().includes(keywordText))
        const matchesStage = opportunityStageFilter.value === '全部' || row.resultStatus === opportunityStageFilter.value
        const matchesView = opportunityView.value === 'win' ? row.resultStatus === '成交' : row.resultStatus === '丢单'
        return matchesKeyword && matchesStage && matchesView
      })
    })
    const waitingOpportunities = computed(() => opportunities.value.filter(row => row.resultStatus === '跟进中' || row.resultStatus === '等待'))
    const dashboardOpportunityRows = computed(() => waitingOpportunities.value.slice(0, 5))
    const opportunityQuoteRows = computed(() => opportunities.value.filter(row => !row.archived && ['需求确认', '方案报价'].includes(row.stage)).slice(0, 6))
    const opportunityNegotiationRows = computed(() => opportunities.value.filter(row => !row.archived && row.stage === '合同谈判').slice(0, 6))
    const canManageOperationReports = computed(() => isSystemAdmin.value || hasRole('super_admin') || hasRole('operation_manager'))
    const canMaintainSalesDaily = computed(() => hasRole('operation_manager'))
    const canSendSalesDailyReminder = computed(() => canManageOperationReports.value)
    const canViewOperationReportTabs = computed(() => !isSalesConsultant.value || canManageOperationReports.value)
    const workReportOwnerOptions = computed(() => {
      const systemRows = (systemUsers.value || []).filter(row => {
        const roles = Array.isArray(row.role_codes) ? row.role_codes : [row.role_code]
        return roles.includes('sales_consultant')
      })
      const merged = [...workReportOwners.value, ...systemRows]
      return [...new Map(merged.map(row => [
        Number(row.id),
        { id: Number(row.id), name: row.real_name || row.username }
      ])).values()]
    })
    const selectedWorkReportOwner = computed(() =>
      workReportOwnerOptions.value.find(row => row.id === Number(selectedWorkReportOwnerId.value))
    )
    const activeWorkReportOwnerName = computed(() =>
      canManageOperationReports.value && selectedWorkReportOwner.value
        ? selectedWorkReportOwner.value.name
        : (user.value?.real_name || '个人')
    )
    const reportArchiveRows = computed(() => {
      const newTypes = ['运营周报', '运营月报', '工作周报']
      return reports.value.filter(item =>
        newTypes.includes(item.type) &&
        (!selectedReportOwner.value || item.owner === selectedReportOwner.value)
      )
    })
    const currentSavedWorkReport = computed(() => reports.value.find(item =>
      item.type === '工作周报' &&
      item.period === workWeekLabel.value &&
      item.owner === activeWorkReportOwnerName.value
    ))
    watch(workReportOwnerOptions, options => {
      if (!canManageOperationReports.value || !options.length) return
      if (!options.some(item => item.id === Number(selectedWorkReportOwnerId.value))) {
        selectedWorkReportOwnerId.value = options[0].id
        if (reportCenterTab.value === 'work') loadWorkDailyRows()
      }
    }, { immediate: true })
    const operationReportTitle = computed(() => {
      const tabs = { weekly: '运营周报', monthly: '运营月报', work: '工作周报' }
      const kind = tabs[reportCenterTab.value] || '运营周报'
      if (reportCenterTab.value === 'work') return `${activeWorkReportOwnerName.value} ${workWeekLabel.value}工作周报`
      const data = reportCenterTab.value === 'monthly' ? monthlyOperationStatsData.value : weeklyOperationStatsData.value
      return `${data?.period?.label || dashboardPeriodText.value}${kind}`
    })
    const weeklyStats = computed(() => {
      const summary = weeklyOperationStatsData.value?.summary
      if (summary) {
        return [
          { label: '电话/接通', value: `${summary.callCount || 0}/${summary.connectedCount || 0}`, hint: `微信 ${summary.actualWechatCount || 0}`, tone: 'green' },
          { label: '意向客户', value: summary.actualIntentCount || 0, hint: `目标 ${summary.targetIntentCount || 0}`, tone: 'amber' },
          { label: '证书到期', value: summary.certExpiring60Count || 0, hint: `7天内 ${summary.certExpiring7Count || 0} / 逾期 ${summary.certOverdueCount || 0}`, tone: 'amber' },
          { label: '商机跟进', value: summary.periodFollowOpportunityCount || 0, hint: `新增 ${summary.periodNewOpportunityCount || 0} / 成交 ${summary.wonArchivePeriod || 0}`, tone: 'cyan' },
          { label: '新签合同', value: summary.contractCount || 0, hint: `成交 ${money(summary.contractAmount || 0)}`, tone: 'green' }
        ]
      }
      return [
        { label: '电话/接通', value: '0/0', hint: '点击生成后读取数据库', tone: 'green' },
        { label: '意向客户', value: 0, hint: '目标 0', tone: 'amber' },
        { label: '证书到期', value: 0, hint: '点击生成后读取数据库', tone: 'amber' },
        { label: '商机跟进', value: 0, hint: '点击生成后读取数据库', tone: 'cyan' },
        { label: '新签合同', value: 0, hint: '点击生成后读取数据库', tone: 'green' }
      ]
    })
    const monthlyStats = computed(() => {
      const summary = monthlyOperationStatsData.value?.summary
      if (summary) {
        return [
          { label: '新签合同', value: summary.contractCount || 0, hint: `成交 ${money(summary.contractAmount || 0)}`, tone: 'green' },
          { label: '意向客户', value: summary.actualIntentCount || 0, hint: `目标 ${summary.targetIntentCount || 0}`, tone: 'amber' },
          { label: '商机新增', value: summary.periodNewOpportunityCount || 0, hint: `跟进中 ${summary.trackingOpportunityCount || 0}`, tone: 'cyan' },
          { label: '证书年审', value: summary.certExpiringCount || 0, hint: `逾期 ${summary.certOverdueCount || 0}`, tone: 'amber' },
          { label: '月度回款', value: money(summary.contractPaymentAmount || 0), hint: `净销售 ${money(summary.contractNetSalesAmount || 0)}`, tone: 'cyan' }
        ]
      }
      return [
        { label: '新签合同', value: 0, hint: '点击生成后读取数据库', tone: 'green' },
        { label: '意向客户', value: 0, hint: '目标 0', tone: 'amber' },
        { label: '商机新增', value: 0, hint: '点击生成后读取数据库', tone: 'cyan' },
        { label: '证书年审', value: 0, hint: '点击生成后读取数据库', tone: 'amber' },
        { label: '月度回款', value: '¥0', hint: '点击生成后读取数据库', tone: 'cyan' }
      ]
    })
    const opportunityStageReportRows = computed(() => {
      const map = new Map()
      opportunities.value.forEach(row => {
        const stage = row.stage || '未标注'
        const current = map.get(stage) || { name: stage, count: 0, amount: 0 }
        current.count += 1
        current.amount += Number(row.amount || 0)
        map.set(stage, current)
      })
      return Array.from(map.values()).length ? Array.from(map.values()) : [{ name: '暂无商机', count: 0, amount: 0 }]
    })
    function opportunityReportText(data = {}) {
      const summary = data.summary || {}
      const opportunityData = data.opportunities || {}
      const employees = opportunityData.employees || []
      const followRows = opportunityData.followSummary || []
      const followMap = new Map(followRows.map(row => [row.employeeName, row]))
      const employeeText = employees.length
        ? employees.slice(0, 8).map(row => {
          const follow = followMap.get(row.employeeName) || {}
          return `${row.employeeName}：跟进中 ${row.trackingOpportunityCount || 0} 个，本期新增 ${row.periodNewOpportunityCount || 0} 个，本期跟进 ${follow.periodFollowOpportunityCount || 0} 个/记录 ${follow.periodFollowRecordCount || 0} 条，成交归档 ${row.wonArchivePeriod || 0} 个，丢单归档 ${row.lostArchivePeriod || 0} 个`
        }).join('\n')
        : '暂无员工维度商机数据。'
      return `数据来源：商机管理。当前跟进中商机 ${summary.trackingOpportunityCount || 0} 个；本期新增 ${summary.periodNewOpportunityCount || 0} 个；本期有跟进记录的商机 ${summary.periodFollowOpportunityCount || 0} 个，跟进记录 ${summary.periodFollowRecordCount || 0} 条；本期成交归档 ${summary.wonArchivePeriod || 0} 个，丢单归档 ${summary.lostArchivePeriod || 0} 个。\n员工维度：\n${employeeText}`
    }
    function opportunityReportRows(data = {}) {
      const opportunityData = data.opportunities || {}
      const employees = opportunityData.employees || []
      const followRows = opportunityData.followSummary || []
      const followMap = new Map(followRows.map(row => [row.employeeName, row]))
      return employees.map(row => {
        const follow = followMap.get(row.employeeName) || {}
        return {
          ...row,
          periodFollowOpportunityCount: follow.periodFollowOpportunityCount || 0,
          periodFollowRecordCount: follow.periodFollowRecordCount || 0
        }
      })
    }
    const operatorPatentCarrierRows = computed(() => {
      const rows = ['移动', '联通', '电信'].map(name => ({ name, count: operatorPatents.value.filter(row => String(row.operator_customer || '').includes(name)).length }))
      const other = Math.max(0, operatorPatents.value.length - rows.reduce((sum, row) => sum + row.count, 0))
      return other ? [...rows, { name: '其他', count: other }] : rows
    })
    const annualReviewStats = computed(() => [
      { label: '年审客户总数', value: annualReviewSummary.value.total || 0, hint: '来自年审台账主表', tone: 'primary', filter: 'all' },
      { label: '60 天内应处理', value: annualReviewSummary.value.within60 || 0, hint: '按证书有效期推算', tone: 'warning', filter: 'within60' },
      { label: '30 天内应处理', value: annualReviewSummary.value.within30 || 0, hint: '近期需重点关注', tone: 'orange', filter: 'within30' },
      { label: '15 天内应处理', value: annualReviewSummary.value.within15 || 0, hint: '紧急优先处理', tone: 'danger', filter: 'within15' },
      { label: '已逾期 / 暂停', value: annualReviewSummary.value.overdue || 0, hint: '含暂停、撤销、失效', tone: 'danger', filter: 'overdue' },
      { label: '已对接 / 已审核', value: annualReviewSummary.value.handled || 0, hint: '颜色标记和备注状态', tone: 'success', filter: 'handled' },
      { label: '再认证', value: annualReviewSummary.value.recert || 0, hint: '该进行字段统计', tone: 'teal', filter: 'recert' },
      { label: '本月重点', value: annualReviewSummary.value.monthFocus || 0, hint: '本月台账记录', tone: 'violet', filter: 'monthFocus' }
    ])
    const annualReviewImportSummary = computed(() => ({
      total: annualReviewSummary.value.total || 0,
      inserted: annualReviewSummary.value.lastInserted || 0,
      updated: annualReviewSummary.value.lastUpdated || 0,
      skipped: annualReviewSummary.value.lastSkipped || 0
    }))
    const annualReviewFilterLabel = computed(() => {
      const m = { within60: '60天内', within30: '30天内', within15: '15天内', overdue: '已逾期', handled: '已对接', recert: '再认证', monthFocus: '本月' }
      return m[annualReviewFilter.value] || ''
    })
    const annualReviewPages = computed(() => {
      const tp = Math.ceil(annualReviewTotal.value / annualReviewPageSize.value) || 1
      const pages = []; if (tp <= 7) { for (let i = 1; i <= tp; i++) pages.push(i) }
      else { pages.push(1); if (annualReviewPage.value > 3) pages.push('...')
        for (let i = Math.max(2, annualReviewPage.value - 1); i <= Math.min(tp - 1, annualReviewPage.value + 1); i++) pages.push(i)
        if (annualReviewPage.value < tp - 2) pages.push('...'); pages.push(tp) }
      return pages
    })
    const weeklyReportSections = computed(() => {
      const data = weeklyOperationStatsData.value || {}
      const summary = data.summary || {}
      const certAlerts = data.certificationAlerts || {}
      const overdueList = certAlerts.overdue || []
      const within7List = certAlerts.within7Days || []
      const within15List = certAlerts.within15Days || []
      const within30List = certAlerts.within30Days || []
      const contractRows = data.newContracts || []
      const staffItems = staffWorkWeeklies.value || []
      return [
        { title: '一、本周工作统计', content: `数据来源：工作周报。电话 ${summary.callCount || 0} 次，接通 ${summary.connectedCount || 0} 次；实际添加微信 ${summary.actualWechatCount || 0}；实际意向客户 ${summary.actualIntentCount || 0}。` },
        { title: '二、商机管理情况', content: opportunityReportText(data) },
        { title: '三、认证到期预警', content: `数据来源：认证跟踪（年审）。已逾期：${overdueList.length ? overdueList.map(r => `${r.customerName}(${r.expiryDate})`).join('、') : '无'}；7天内到期：${within7List.length ? within7List.map(r => `${r.customerName}(${r.expiryDate})`).join('、') : '无'}；15天内到期：${within15List.length ? within15List.map(r => `${r.customerName}(${r.expiryDate})`).join('、') : '无'}；30天内到期：${within30List.length ? within30List.map(r => `${r.customerName}(${r.expiryDate})`).join('、') : '无'}。` },
        { title: '四、本周新增合同明细', content: `数据来源：合同管理。${contractRows.length ? contractRows.map((row, i) => `${i + 1}. ${row.customerName || row.contractName} - 签单 ${money(row.contractAmount || 0)} / 回款 ${money(row.periodPaymentAmount || 0)} / 净销售 ${money(row.netSalesAmount || 0)}`).join('\n') : '本周暂无新增合同。'}` },
        { title: '五、员工工作周报汇总', content: `数据来源：工作周报。${staffItems.length ? staffItems.map(r => `${r.owner} 状态：${r.status}，更新时间：${r.updated}`).join('\n') : '暂无员工提交本周工作周报。'}` },
        { title: '六、风险与建议', content: `建议重点跟进已逾期及7天内到期认证客户，推进本期新增与已跟进商机转化，及时处理本周新签合同回款事项，关注未提交工作周报员工。` }
      ]
    })
    const monthlyReportSections = computed(() => {
      const data = monthlyOperationStatsData.value || {}
      const summary = data.summary || {}
      const trends = data.trends || {}
      const weekTrends = trends.weeks || []
      const mom = trends.monthOverMonth || {}
      const certSummary = data.certificationSummary || {}
      const pipeline = data.contractPipeline || {}
      return [
        { title: '一、月度经营概览', content: `数据来源：工作周报 + 商机管理 + 合同管理 + 认证跟踪。本月新签合同 ${summary.contractCount || 0} 份，成交金额 ${money(summary.contractAmount || 0)}，回款 ${money(summary.contractPaymentAmount || 0)}；新增商机 ${summary.periodNewOpportunityCount || 0} 个，跟进中商机 ${summary.trackingOpportunityCount || 0} 个；意向客户 ${summary.actualIntentCount || 0}；电话 ${summary.callCount || 0}，接通 ${summary.connectedCount || 0}。` },
        { title: '二、商机管理分析', content: opportunityReportText(data) },
        { title: '三、各周趋势对比', content: `数据来源：各周汇总。${weekTrends.length ? weekTrends.map((w, i) => `第${i + 1}周(${w.startDate}~${w.endDate})：电话 ${w.callCount || 0}，微信 ${w.actualWechatCount || 0}，意向 ${w.actualIntentCount || 0}，合同 ${w.contractCount || 0} 份/¥${money(w.contractAmount || 0)}`).join('\n') : '暂无周趋势数据。'}环比变化：合同数 ${mom.contractCount?.change || '-'}，合同金额 ${mom.contractAmount?.change || '-'}。` },
        { title: '四、认证年审与到期管理', content: `数据来源：认证跟踪（年审）。本月到期 ${certSummary.dueThisMonth || 0} 项，已逾期 ${certSummary.overdue || 0} 项。${certSummary.byType && certSummary.byType.length ? '按类型：' + certSummary.byType.map(t => `${t.type}(${t.count}项)`).join('、') : ''}` },
        { title: '五、合同与回款分析', content: `数据来源：合同管理。本月新签合同明细：${pipeline.recent && pipeline.recent.length ? pipeline.recent.map((r, i) => `${i + 1}. ${r.customerName || r.contractName} - 签单 ${money(r.contractAmount || 0)} / 回款 ${money(r.periodPaymentAmount || 0)} / 状态 ${r.contractStatus || '-'}`).join('\n') : '暂无。'}${pipeline.byStatus && pipeline.byStatus.length ? '\n按状态汇总：' + pipeline.byStatus.map(s => `${s.status}: ${s.count}份/¥${money(s.amount || 0)}`).join('；') : ''}` },
        { title: '六、下月工作计划', content: `建议下月优先处理已逾期认证年审，推进未回款合同收款，重点提升新增商机跟进频次与成交转化，关注月内各周趋势波动，对连续两周下降的指标制定改进措施。` }
      ]
    })
    const workReportSections = computed(() => {
      const dailyRows = weekDays.flatMap(day => (workDailyRows[day] || []).map(row => ({ day: workDayMetas.value[day]?.title || day, ...row })))
      const sumByProject = project => dailyRows
        .filter(row => row.project === project)
        .reduce((acc, row) => ({
          target: acc.target + Number(row.target || 0),
          actual: acc.actual + Number(row.actual || 0),
          connected: acc.connected + Number(row.connected || 0)
        }), { target: 0, actual: 0, connected: 0 })
      const call = sumByProject('电话数量')
      const intent = sumByProject('意向客户')
      const wechat = sumByProject('微信数量')
      const otherRows = dailyRows.filter(row => row.project === '其他' && (row.content || row.remark))
      const callRateText = call.actual ? `${((call.connected / call.actual) * 100).toFixed(2)}%` : '0%'
      return [
        { title: '一、本周工作概览', content: `${workWeekLabel.value}工作日报采用固定指标填报。电话数量目标 ${call.target}，实际完成 ${call.actual}，接通 ${call.connected}，接通率 ${callRateText}；意向客户目标 ${intent.target}，实际完成 ${intent.actual}；微信数量目标 ${wechat.target}，实际完成 ${wechat.actual}。` },
        { title: '二、每日完成情况', content: weekDays.map(day => {
          const title = workDayMetas.value[day]?.title || day
          const rows = workDailyRows[day] || []
          const c = rows.find(row => row.project === '电话数量') || {}
          const i = rows.find(row => row.project === '意向客户') || {}
          const w = rows.find(row => row.project === '微信数量') || {}
          const o = rows.find(row => row.project === '其他') || {}
          return `${title}：电话目标 ${c.target || 0}，实际 ${c.actual || 0}，接通 ${c.connected || 0}，接通率 ${callRate(c)}；意向客户目标 ${i.target || 0}，实际 ${i.actual || 0}；微信目标 ${w.target || 0}，实际 ${w.actual || 0}；其他：${o.content || o.remark || '无'}`
        }).join('\n') },
        { title: '三、其他事项', content: otherRows.length ? otherRows.map(row => `${row.day}：${row.content || row.remark}`).join('\n') : '本周暂无其他事项。' },
        { title: '四、跟进建议', content: '建议结合电话接通率、意向客户完成情况和微信触达情况复盘获客质量，并对未达成目标的日期补充原因说明。' }
      ]
    })
    const projectDialog = ref(false)
    const certDialog = ref(false)
    const operatorPatentDialog = ref(false)
    const contractDialog = ref(false)
    const paperDialog = ref(false)
    const trademarkDialog = ref(false)
    const costDialog = ref(false)
    const userDialog = ref(false)
    const roleDialog = ref(false)
    const permissionDialog = ref(false)
    const projectForm = reactive(defaultProject())
    const certForm = reactive(defaultCert())
    const operatorPatentForm = reactive(defaultOperatorPatent())
    const contractForm = reactive(defaultContract())
    const paperForm = reactive(defaultPaper())
    const trademarkForm = reactive(defaultTrademark())
    const costForm = reactive({ projectId: '', costType: '官费', amount: 0, paymentStatus: '未付款', invoiceStatus: '未开票' })
    const userForm = reactive({ id: '', username: '', password: '', realName: '', phone: '', email: '', roleCodes: ['sales_consultant'], status: 'enabled' })
    const changePasswordForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
    const changePasswordVisible = ref(false)
    const roleForm = reactive({ id: '', roleCode: '', roleName: '', roleDesc: '', status: 'enabled' })
    const projectOptions = computed(() => projects.value.map(p => ({ label: p.project_name, value: p.id })))
    const mobileReviewAlerts = computed(() => dashboard.value.certReviewList || [])
    const unpaidProjects = computed(() => projects.value.filter(project => Number(project.unpaid_amount || 0) > 0).slice(0, 4))
    const canUseAi = computed(() => can('ai:chat'))
    const mobilePageTitle = computed(() => ({
      dashboard: '工作台',
      projects: '业务台账',
      operatorPatents: '运营商专利专题',
      certifications: '体系认证',
      certAnnualReview: '认证年审',
      trademarkTrack: '商标跟踪',
      crmWorkbench: '电销行动台',
      privateCustomers: '私域档案',
      publicCustomers: '公海客户池',
      opportunities: '商机跟踪',
      announcements: '运营事务通知',
      globalPopups: '全员弹窗提示',
      contracts: '合同回款',
      operationTracking: '运营事务跟踪',
      paperTrack: '论文跟踪',
      mobileAi: 'AI助手',
      mobileProfile: '我的',
      appDownloads: 'APP下载'
    }[active.value] || '工作台'))
    const mobileRootPages = computed(() => canUseAi.value ? ['dashboard', 'projects', 'contracts', 'mobileAi', 'mobileProfile'] : ['dashboard', 'projects', 'contracts', 'mobileProfile'])
    const mobileCanBack = computed(() => !mobileRootPages.value.includes(active.value))
    const projectSummary = computed(() => {
      const sum = (field) => projects.value.reduce((total, row) => total + Number(row[field] || 0), 0)
      return {
        total: projects.value.length,
        projectAmount: sum('project_amount'),
        purchaseAmount: sum('purchase_amount'),
        netSalesAmount: sum('net_sales_amount'),
        paymentAmount: sum('payment_amount'),
        unpaidAmount: sum('unpaid_amount')
      }
    })
    const defaultSummaryCards = [
      { name: '论文', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
      { name: '软著', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
      { name: '认证', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
      { name: '专利', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
      { name: '商标', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
      { name: '其他', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 }
    ]
    const allSummaryCards = computed(() => {
      const serverCards = dashboard.value.projectSummaryCards || []
      return defaultSummaryCards.map(item => ({ ...item, ...(serverCards.find(row => row.name === item.name) || {}) }))
    })
    const filteredSummaryCards = computed(() => {
      const type = summaryFilters.projectType
      return allSummaryCards.value.filter(item => !type || item.name === type)
    })
    const desktopSummaryCards = computed(() => filteredSummaryCards.value.length ? filteredSummaryCards.value : allSummaryCards.value)
    const overviewDrilldownTitle = computed(() => ({
      projectTotal: '项目总数科目明细',
      salesTotal: '销售总额科目明细',
      purchaseTotal: '采购额科目明细',
      netSalesTotal: '净销售额科目明细',
      unpaidTotal: '未回款额科目明细'
    }[overviewDrilldownType.value] || ''))
    const overviewSubjectRows = computed(() => desktopSummaryCards.value.map(item => ({
      subject: item.name,
      projectCount: item.projectCount || 0,
      salesAmount: item.projectAmount || 0,
      purchaseAmount: item.purchaseAmount || 0,
      netSalesAmount: item.netSalesAmount || 0,
      paymentAmount: item.paymentAmount || 0,
      unpaidAmount: item.unpaidAmount || 0,
      runningCount: item.runningCount || 0
    })))
    const overviewDetailRows = computed(() => {
      return dashboard.value.projectDrilldown || []
    })
    const categoryChartMax = computed(() => {
      const source = useUnifiedProjectChart ? allSummaryCards.value : desktopSummaryCards.value
      const maxCount = Math.max(...source.map(item => Number(item.projectCount || 0)), 0)
      let max = 5
      while (max < maxCount) max *= 2
      return max
    })
    const categoryChartScale = computed(() => {
      const max = categoryChartMax.value
      return [max, Math.round(max * 0.75), Math.round(max * 0.5), Math.round(max * 0.25), 0]
    })
    const unifiedProjectChartMax = computed(() => ({
      count: Math.max(...allSummaryCards.value.map(item => Number(item.projectCount || 0)), 1)
    }))
    const unifiedProjectChartRows = computed(() => {
      const max = unifiedProjectChartMax.value
      const tones = ['blue', 'green', 'amber', 'violet', 'cyan', 'slate']
      return allSummaryCards.value.map((item, index) => {
        const count = Number(item.projectCount || 0)
        const countRatio = count / max.count
        return {
          ...item,
          tone: tones[index % tones.length],
          barHeight: `${count > 0 ? Math.max(8, Math.round(countRatio * 100)) : 0}%`,
          isEmpty: count === 0
        }
      })
    })
    const projectOverviewTotal = computed(() => allSummaryCards.value.reduce((total, item) => total + Number(item.projectCount || 0), 0))
    const projectOverviewActiveTypes = computed(() => allSummaryCards.value.filter(item => Number(item.projectCount || 0) > 0).length)
    const projectOverviewDonutStyle = computed(() => {
      const colors = ['#2563eb', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#64748b']
      const total = Math.max(projectOverviewTotal.value, 1)
      let cursor = 0
      const stops = allSummaryCards.value.map((item, index) => {
        const value = Number(item.projectCount || 0)
        const start = cursor
        cursor += value / total * 100
        return `${colors[index % colors.length]} ${start}% ${cursor}%`
      })
      return { background: `conic-gradient(${stops.join(', ')})` }
    })
    const activeSummaryStageRows = computed(() => {
      if (!activeSummaryType.value) return []
      const rows = (dashboard.value.projectDrilldown || []).filter(row => row.project_type === activeSummaryType.value)
      const grouped = rows.reduce((map, row) => {
        const stage = row.current_stage || '未填写进度'
        map.set(stage, (map.get(stage) || 0) + 1)
        return map
      }, new Map())
      const max = Math.max(...grouped.values(), 1)
      return Array.from(grouped, ([stage, count]) => ({
        stage,
        count,
        barWidth: `${Math.max(8, Math.round(count / max * 100))}%`
      }))
    })
    const activeSummaryChartRows = activeSummaryStageRows
    const desktopPatentRows = computed(() => (dashboard.value.operatorPatentRecent || []).slice(0, 4).length ? (dashboard.value.operatorPatentRecent || []).slice(0, 4) : [
      { patent_name: '一种通信网络故障定位方法', operator_customer: '中国移动', current_progress: '进入实审', updated_at: '今天' },
      { patent_name: '基于边缘计算的数据处理装置', operator_customer: '中国电信', current_progress: '待补正', updated_at: '昨日' },
      { patent_name: '智能运维告警分析系统', operator_customer: '中国联通', current_progress: '已受理', updated_at: '05-24' },
      { patent_name: '异构网络资源智能调度方法', operator_customer: '中国移动', current_progress: '进入实审', updated_at: '05-23' }
    ])
    const filteredDrilldownRows = computed(() => {
      const type = summaryFilters.projectType
      return (dashboard.value.projectDrilldown || []).filter(row => !type || row.project_type === type)
    })
    const filteredMobileContracts = computed(() => {
      if (mobileContractFilter.value === 'unpaid') return contracts.value.filter(row => Number(row.unpaid_amount || 0) > 0)
      if (mobileContractFilter.value === 'paid') return contracts.value.filter(row => Number(row.unpaid_amount || 0) <= 0)
      return contracts.value
    })
    const filteredKnowledgeFiles = computed(() => knowledgeFiles.value.filter(item => {
      const categoryMatches = knowledgeCategory.value === '全部' || item.category === knowledgeCategory.value
      const word = knowledgeKeyword.value.trim()
      return categoryMatches && (!word || item.title.includes(word) || item.category.includes(word) || String(item.summary || '').includes(word))
    }))

    async function login() {
      if (!loginForm.username.trim() || !loginForm.password) {
        ElMessage.warning('请输入账号和密码')
        return
      }
      loading.value = true
      try {
        const res = await api.post('/auth/login', loginForm)
        if (res.data.code !== 200) throw new Error(res.data.message)
        token.value = res.data.data.token
        user.value = res.data.data.user
        permissions.value = res.data.data.permissions || []
        localStorage.setItem('icoa_token', token.value)
        localStorage.setItem('icoa_user', JSON.stringify(user.value))
        localStorage.setItem('icoa_permissions', JSON.stringify(permissions.value))
        if (biometricEnabled.value) saveBiometricSession()
        const failedModules = await refreshAll()
        await loadUnreadNotifications(true)
        if (failedModules.length) {
          ElMessage.warning(`登录成功，以下数据加载失败：${failedModules.join('、')}`)
        }
      } catch (error) {
        token.value = ''
        user.value = null
        permissions.value = []
        localStorage.removeItem('icoa_token')
        localStorage.removeItem('icoa_user')
        localStorage.removeItem('icoa_permissions')
        ElMessage.error(error?.response?.data?.message || error?.message || '账号或密码错误')
      } finally {
        loading.value = false
      }
    }

    async function logout() {
      try {
        if (!isDemoToken(token.value)) {
          await api.post('/auth/logout')
        }
      } catch {
        // Local logout should still complete even if the session is already invalid.
      }
      localStorage.removeItem('icoa_token')
      localStorage.removeItem('icoa_user')
      localStorage.removeItem('icoa_permissions')
      token.value = ''
      user.value = null
      permissions.value = []
      unreadNotifications.value = []
      activeNotification.value = null
      notificationDialog.value = false
    }

    async function changeMyPassword() {
      if (!changePasswordForm.oldPassword || !changePasswordForm.newPassword || !changePasswordForm.confirmPassword) {
        ElMessage.warning('请填写完整')
        return
      }
      if (changePasswordForm.newPassword !== changePasswordForm.confirmPassword) {
        ElMessage.warning('两次输入的新密码不一致')
        return
      }
      if (changePasswordForm.newPassword.length < 6) {
        ElMessage.warning('新密码长度至少6位')
        return
      }
      try {
        await api.post('/auth/change-password', {
          oldPassword: changePasswordForm.oldPassword,
          newPassword: changePasswordForm.newPassword
        })
        ElMessage.success('密码修改成功，请重新登录')
        changePasswordVisible.value = false
        Object.assign(changePasswordForm, { oldPassword: '', newPassword: '', confirmPassword: '' })
        logout()
      } catch (e) {
        ElMessage.error(e.response?.data?.message || '密码修改失败')
      }
    }

    function finishGuide() {
      localStorage.setItem('icoa_guide_done', 'yes')
      showMobileGuide.value = false
    }

    function nextGuide() {
      if (guidePage.value < 2) guidePage.value += 1
      else finishGuide()
    }

    function saveBiometricSession() {
      localStorage.setItem('icoa_biometric_session', JSON.stringify({
        token: token.value,
        user: user.value,
        permissions: permissions.value
      }))
    }

    async function checkBiometryAvailability() {
      if (!import.meta.env.VITE_API_BASE) return
      try {
        const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth')
        const status = await BiometricAuth.checkBiometry()
        biometricAvailable.value = Boolean(status.isAvailable)
      } catch {
        biometricAvailable.value = false
      }
    }

    async function enableBiometricLogin() {
      if (!biometricAvailable.value) {
        ElMessage.warning('当前设备未启用可用的生物识别，请先在系统中录入指纹')
        return
      }
      try {
        const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth')
        await BiometricAuth.authenticate({
          reason: '启用运营管理平台指纹登录',
          androidTitle: '启用指纹登录',
          androidSubtitle: '验证设备持有人身份',
          cancelTitle: '取消',
          androidConfirmationRequired: false
        })
        biometricEnabled.value = true
        localStorage.setItem('icoa_biometric_enabled', 'yes')
        saveBiometricSession()
        ElMessage.success('指纹登录已启用')
      } catch {
        ElMessage.warning('未完成指纹验证')
      }
    }

    function disableBiometricLogin() {
      biometricEnabled.value = false
      localStorage.removeItem('icoa_biometric_enabled')
      localStorage.removeItem('icoa_biometric_session')
      ElMessage.success('指纹登录已关闭')
    }

    async function biometricLogin() {
      const stored = JSON.parse(localStorage.getItem('icoa_biometric_session') || 'null')
      if (!biometricEnabled.value || !stored?.token) {
        ElMessage.warning('请先使用账号密码登录，并在“我的”中启用指纹登录')
        return
      }
      try {
        const { BiometricAuth } = await import('@aparajita/capacitor-biometric-auth')
        await BiometricAuth.authenticate({
          reason: '登录运营管理平台',
          androidTitle: '指纹登录',
          androidSubtitle: '验证后进入项目运营管理平台',
          cancelTitle: '取消',
          androidConfirmationRequired: false
        })
        token.value = stored.token
        user.value = stored.user
        permissions.value = stored.permissions || []
        localStorage.setItem('icoa_token', token.value)
        localStorage.setItem('icoa_user', JSON.stringify(user.value))
        localStorage.setItem('icoa_permissions', JSON.stringify(permissions.value))
        await refreshAll()
      } catch {
        ElMessage.warning('指纹验证未通过')
      }
    }

    function can(code) {
      return permissions.value.includes(code)
    }

    function isRetiredPage(index) {
      return retiredPages.has(index)
    }

    function generateAiReportDraft() {
      aiReportDraftVisible.value = true
      ElMessage.success(`已生成${reportMode.value}初稿，可继续人工补充`)
    }


    function currentReportTitle() {
      const year = Number(dashboardPeriod.value.year || new Date().getFullYear())
      const month = Number(dashboardPeriod.value.month || new Date().getMonth() + 1)
      if (reportMode.value === '月报') return `${year}年${month}月运营月报`
      const date = new Date(year, month - 1, new Date().getDate())
      const firstDay = new Date(year, 0, 1)
      const firstWeekday = firstDay.getDay() || 7
      const dayOfYear = Math.floor((date - firstDay) / 86400000) + 1
      const week = Math.ceil((dayOfYear + firstWeekday - 1) / 7)
      return `${year}年第${week}周运营周报`
    }

    function reportDraftContent() {
      return reportDraftSections.map(item => `${item.title}\n${item.content}`).join('\n\n')
    }

    function activeGeneratedSections() {
      if (reportCenterTab.value === 'work') return workReportSections.value
      if (reportCenterTab.value === 'monthly') return monthlyReportSections.value
      return weeklyReportSections.value
    }

    function activeGeneratedTitle() {
      if (reportCenterTab.value === 'work') return `${activeWorkReportOwnerName.value} ${workWeekLabel.value}工作周报`
      if (reportCenterTab.value === 'monthly') return monthlyOperationStatsData.value?.period?.label ? `${monthlyOperationStatsData.value.period.label}运营月报` : `${dashboardPeriodText.value}运营月报`
      return weeklyOperationStatsData.value?.period?.label ? `${weeklyOperationStatsData.value.period.label}运营周报` : `${dashboardPeriodText.value}运营周报`
    }

    function onDraftEdit(title, event) {
      draftEdits[title] = event.target.textContent || ''
    }

    function generatedReportContent() {
      const sections = activeGeneratedSections()
      return sections.map(item => {
        const content = draftEdits[item.title] !== undefined ? draftEdits[item.title] : item.content
        return `${item.title}\n${content}`
      }).join('\n\n')
    }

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
      if (res.data.code === 200) {
        staffWorkWeeklies.value = res.data.data || []
      }
    }

    async function generateWeeklyReport() {
      if (!canManageOperationReports.value) {
        ElMessage.warning('仅运营主管和系统管理员可以生成运营周报')
        return
      }
      const stats = await loadWeeklyOperationStats()
      if (!stats && !isDemoToken(token.value)) return
      await loadStaffWorkWeeklies()
      aiReportDraftVisible.value = true
      reportCenterTab.value = 'weekly'
      Object.keys(draftEdits).forEach(k => delete draftEdits[k])
      ElMessage.success('已生成运营周报统计快照（数据来源：工作周报 + 商机管理 + 认证跟踪 + 合同管理）')
    }

    async function generateMonthlyReport() {
      if (!canManageOperationReports.value) {
        ElMessage.warning('仅运营主管和系统管理员可以生成运营月报')
        return
      }
      const stats = await loadMonthlyOperationStats()
      if (!stats && !isDemoToken(token.value)) return
      await loadStaffWorkWeeklies()
      aiReportDraftVisible.value = true
      reportCenterTab.value = 'monthly'
      Object.keys(draftEdits).forEach(k => delete draftEdits[k])
      ElMessage.success('已生成运营月报统计快照（数据来源：工作周报 + 商机管理 + 认证跟踪 + 合同管理 + 环比趋势）')
    }

    async function generateWorkReport() {
      const rows = weekDays.flatMap(day => workDailyRows[day] || []).filter(row => row.target || row.actual || row.connected || row.content || row.remark)
      if (!rows.length) {
        ElMessage.warning('请先填写每天的工作日报')
        return
      }
      workReportVisible.value = true
      reportCenterTab.value = 'work'
      Object.keys(draftEdits).forEach(k => delete draftEdits[k])
      ElMessage.success('已根据本周周一至周日日报生成工作周报')
    }

    function resetWorkDailyDay(day) {
      workDailyRows[day].splice(0, workDailyRows[day].length, ...createWorkDailyRows())
    }

    function addWorkDailyRow() {}

    function removeWorkDailyRow() {}

    async function changeWorkWeek(delta) {
      workWeekOffset.value += delta
      workReportVisible.value = false
      await Promise.allSettled([loadWorkDailyRows(), loadWorkWeekWeather()])
    }

    async function resetWorkWeek() {
      workWeekOffset.value = 0
      workReportVisible.value = false
      await Promise.allSettled([loadWorkDailyRows(), loadWorkWeekWeather()])
    }

    async function saveGeneratedReport(status = '草稿') {
      const tab = reportCenterTab.value
      if (tab === 'weekly' && !weeklyOperationStatsData.value) {
        const stats = await loadWeeklyOperationStats()
        if (!stats && !isDemoToken(token.value)) return
      }
      if (tab === 'monthly' && !monthlyOperationStatsData.value) {
        const stats = await loadMonthlyOperationStats()
        if (!stats && !isDemoToken(token.value)) return
      }
      const now = new Date().toLocaleString('zh-CN', { hour12: false })
      const typeMap = { weekly: '运营周报', monthly: '运营月报', work: '工作周报' }
      const type = typeMap[tab] || '运营周报'
      const sourceSnapshot = JSON.stringify({
        tab: tab,
        generatedAt: now,
        weeklyStats: tab === 'weekly' ? weeklyStats.value : null,
        monthlyStats: tab === 'monthly' ? monthlyStats.value : null,
        weeklyOperationStatsData: weeklyOperationStatsData.value,
        monthlyOperationStatsData: monthlyOperationStatsData.value,
        staffWorkWeeklies: staffWorkWeeklies.value,
        workDailyRows,
        workWeek: currentWorkWeek.value,
        workDayMetas: workDayMetas.value,
        workWeekWeather: workWeekWeather.value
      })
      const payload = {
        title: activeGeneratedTitle(),
        type,
        period: tab === 'work' ? workWeekLabel.value : dashboardPeriodText.value,
        scope: tab === 'work' ? '人工填报表格' : '公司运营数据',
        status,
        content: generatedReportContent(),
        sourceSnapshot,
        ownerId: tab === 'work' && canManageOperationReports.value ? selectedWorkReportOwnerId.value : undefined
      }
      if (!isDemoToken(token.value)) {
        const res = await api.post('/operation-tracking', payload)
        if (res.data.code !== 200) {
          ElMessage.warning(res.data.message || '报告保存失败')
          return
        }
        await loadReports()
      } else {
        reports.value.unshift({ ...payload, owner: user.value?.real_name || '系统管理员', updated: now })
      }
      ElMessage.success(status === '已提交' ? '报告已提交' : '报告草稿已保存')
    }

    function previewGeneratedReport() {
      const typeMap = { weekly: '运营周报', monthly: '运营月报', work: '工作周报' }
      selectedReport.value = { title: activeGeneratedTitle(), type: typeMap[reportCenterTab.value] || '运营周报', period: reportCenterTab.value === 'work' ? workWeekLabel.value : dashboardPeriodText.value, owner: user.value?.real_name || '系统管理员', status: '预览', updated: new Date().toLocaleString('zh-CN', { hour12: false }), content: generatedReportContent() }
      reportViewDialog.value = true
    }

    function exportGeneratedReport(format) {
      const escapeHtml = value => String(value).replace(/[<>&]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[char]))
      const title = activeGeneratedTitle()
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:Microsoft YaHei,Arial,sans-serif;line-height:1.75;color:#1f2937;padding:32px}h1{font-size:24px}h2{font-size:18px;margin-top:24px}pre{white-space:pre-wrap;font-family:inherit}</style></head><body><h1>${escapeHtml(title)}</h1><p>统计周期：${escapeHtml(dashboardPeriodText.value)}　生成时间：${new Date().toLocaleString('zh-CN', { hour12: false })}</p>${activeGeneratedSections().map(item => { const editContent = draftEdits[item.title]; return `<h2>${escapeHtml(item.title)}</h2><pre>${escapeHtml(editContent !== undefined ? editContent : item.content)}</pre>` }).join('')}</body></html>`
      if (format === 'pdf') {
        const win = window.open('', '_blank')
        if (!win) {
          ElMessage.warning('浏览器阻止了打印窗口，请允许弹窗后重试')
          return
        }
        win.document.write(html)
        win.document.close()
        win.focus()
        setTimeout(() => win.print(), 250)
        return
      }
      const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${title}.doc`
      link.click()
      URL.revokeObjectURL(url)
    }

    function saveBlob(blob, filename) {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    }

    function filenameFromDisposition(disposition, fallback) {
      const value = String(disposition || '')
      const utf8Match = value.match(/filename\*=UTF-8''([^;]+)/i)
      if (utf8Match) {
        try {
          return decodeURIComponent(utf8Match[1])
        } catch {
          return utf8Match[1]
        }
      }
      const plainMatch = value.match(/filename="?([^";]+)"?/i)
      return plainMatch ? plainMatch[1] : fallback
    }

    async function errorMessageFromBlob(error, fallback = '下载失败') {
      const data = error?.response?.data
      if (data instanceof Blob) {
        try {
          const text = await data.text()
          const json = JSON.parse(text)
          return json.message || fallback
        } catch {
          return fallback
        }
      }
      return error?.response?.data?.message || error?.message || fallback
    }

    async function downloadBlob(url, fallbackFilename) {
      try {
        const res = await api.get(url, { responseType: 'blob' })
        const filename = filenameFromDisposition(res.headers?.['content-disposition'], fallbackFilename)
        saveBlob(res.data, filename)
      } catch (error) {
        ElMessage.error(await errorMessageFromBlob(error))
      }
    }

    function apiDownloadPath(url) {
      if (!url) return ''
      if (/^https?:\/\//.test(url)) {
        const parsed = new URL(url)
        const apiUrl = new URL(apiBase, window.location.origin)
        if (parsed.origin === apiUrl.origin && parsed.pathname.startsWith(apiUrl.pathname)) {
          return parsed.pathname.slice(apiUrl.pathname.length) + parsed.search
        }
        return ''
      }
      const apiPath = new URL(apiBase, window.location.origin).pathname
      if (url.startsWith(apiPath)) return url.slice(apiPath.length)
      if (url.startsWith('/api')) return url.slice(4)
      return url
    }

    async function exportSavedReport(row) {
      if (!row?.id || isDemoToken(token.value)) {
        selectedReport.value = row
        exportGeneratedReport('word')
        return
      }
      await downloadBlob(`/operation-tracking/${row.id}/export/word`, `${row.title || '报告'}.docx`)
    }

    async function saveReportDraft() {
      const now = new Date().toLocaleString('zh-CN', { hour12: false })
      if (!isDemoToken(token.value)) {
        const res = await api.post('/operation-tracking', { title: currentReportTitle(), type: reportMode.value, period: dashboardPeriodText.value, scope: reportScope.value, status: '草稿', content: reportDraftContent() })
        if (res.data.code !== 200) {
          ElMessage.warning(res.data.message || '报告保存失败')
          return
        }
        await loadReports()
      } else {
        reports.value.unshift({ title: currentReportTitle(), type: reportMode.value, period: dashboardPeriodText.value, owner: user.value?.real_name || '系统管理员', status: '草稿', updated: now, content: reportDraftContent() })
      }
      ElMessage.success(`${reportMode.value}草稿已保存，可在列表中查看和编辑`)
    }

    async function submitReport() {
      const now = new Date().toLocaleString('zh-CN', { hour12: false })
      if (!isDemoToken(token.value)) {
        const res = await api.post('/operation-tracking', { title: currentReportTitle(), type: reportMode.value, period: dashboardPeriodText.value, scope: reportScope.value, status: '已提交', content: reportDraftContent() })
        if (res.data.code !== 200) {
          ElMessage.warning(res.data.message || '报告提交失败')
          return
        }
        await loadReports()
      } else {
        const exists = reports.value.some(item => item.title === currentReportTitle())
        if (exists) {
          ElMessage.warning('本周期报告已存在，请在列表中编辑，避免重复提交')
          return
        }
        reports.value.unshift({ title: currentReportTitle(), type: reportMode.value, period: dashboardPeriodText.value, owner: user.value?.real_name || '系统管理员', status: '已提交', updated: now, content: reportDraftContent() })
      }
      ElMessage.success(`${reportMode.value}已提交，无需审批，后续仍可查看和编辑`)
    }

    function viewReport(row) {
      selectedReport.value = row
      reportViewDialog.value = true
    }

    function editReport(row) {
      selectedReport.value = row
      Object.assign(reportEditForm, row)
      reportEditDialog.value = true
    }

    async function saveReportEdit() {
      if (selectedReport.value) {
        if (!isDemoToken(token.value) && selectedReport.value.id) {
          const res = await api.put(`/operation-tracking/${selectedReport.value.id}`, reportEditForm)
          if (res.data.code !== 200) {
            ElMessage.warning(res.data.message || '报告更新失败')
            return
          }
          await loadReports()
        } else {
          Object.assign(selectedReport.value, reportEditForm, { updated: new Date().toLocaleString('zh-CN', { hour12: false }) })
        }
      }
      reportEditDialog.value = false
      ElMessage.success('报告已更新，可继续查看或再次编辑')
    }

    async function deleteReport(row) {
      if (!isSystemAdmin.value) {
        ElMessage.warning('仅系统管理员可以删除报告')
        return
      }
      if (!isDemoToken(token.value) && row.id) {
        const res = await api.delete(`/operation-tracking/${row.id}`)
        if (res.data.code !== 200) {
          ElMessage.warning(res.data.message || '报告删除失败')
          return
        }
        await loadReports()
      } else {
        reports.value = reports.value.filter(item => item !== row)
      }
      ElMessage.success('报告已删除')
    }

    // ======================== 批量操作 + 管理员验证 ========================

    function prepareBatchSelection() {
      const allRows = reportArchiveRows.value || []
      const selected = allRows.filter(r => batchSelectedIds.value.includes(r.id))
      batchSelectedReports.value = selected.map(r => ({ id: r.id, name: r.title }))
      return selected.length
    }

    function openAuthModal(op) {
      authForm.username = ''
      authForm.password = ''
      authErrorMsg.value = ''
      authSubmitting.value = false
      authPendingOp.value = op
      const count = prepareBatchSelection()
      if (count === 0) {
        ElMessage.warning('请先选择报表')
        return
      }
      const verb = op === 'delete' ? '删除' : '修改'
      authOperationDesc.value = `批量${verb} ${count} 条报表`
      authModalVisible.value = true
    }

    function handleBatchDelete() { openAuthModal('delete') }
    function handleBatchUpdate() { openAuthModal('update') }

    async function submitAuth() {
      if (!authForm.username || !authForm.password) {
        authErrorMsg.value = '请输入管理员账号和密码'
        return
      }
      authSubmitting.value = true
      authErrorMsg.value = ''
      try {
        const res = await api.post('/operation-tracking/verify-admin', {
          username: authForm.username,
          password: authForm.password
        })
        if (res.data.code === 200) {
          authConfirmToken.value = res.data.data.confirmToken
          authModalVisible.value = false
          if (authPendingOp.value === 'delete') {
            deleteConfirmVisible.value = true
            deleteConfirmChecked.value = false
          } else {
            openBatchUpdateForm()
          }
        } else {
          authErrorMsg.value = res.data.message || '验证失败'
        }
      } catch (err) {
        authErrorMsg.value = err?.response?.data?.message || '验证失败，请重试'
      } finally {
        authSubmitting.value = false
      }
    }

    async function executeBatchDelete() {
      if (!deleteConfirmChecked.value) return
      try {
        const res = await api.post('/operation-tracking/batch-delete', {
          reportIds: batchSelectedIds.value,
          confirmToken: authConfirmToken.value
        })
        if (res.data.code === 200) {
          ElMessage.success(`成功删除 ${res.data.data.deletedCount} 条报表，备份批次: ${res.data.data.backupBatchId}`)
        } else {
          ElMessage.error(res.data.message || '批量删除失败')
        }
        deleteConfirmVisible.value = false
        authConfirmToken.value = ''
        batchSelectedIds.value = []
        batchSelectedReports.value = []
        await loadReports()
      } catch (err) {
        ElMessage.error(err?.response?.data?.message || '批量删除失败')
      }
    }

    function openBatchUpdateForm() {
      // 简化版：弹窗让用户输入 status 或 type 更新
      ElMessageBox.prompt('请输入批量修改的状态（如：已提交、草稿）', '批量修改', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        inputValue: '已提交',
        inputPattern: /.+/,
        inputErrorMessage: '状态不能为空'
      }).then(async ({ value }) => {
        try {
          const res = await api.post('/operation-tracking/batch-update', {
            reportIds: batchSelectedIds.value,
            updateFields: { status: value },
            confirmToken: authConfirmToken.value
          })
          if (res.data.code === 200) {
            ElMessage.success(`成功修改 ${res.data.data.updatedCount} 条报表`)
          } else {
            ElMessage.error(res.data.message || '批量修改失败')
          }
          authConfirmToken.value = ''
          batchSelectedIds.value = []
          await loadReports()
        } catch (err) {
          ElMessage.error(err?.response?.data?.message || '批量修改失败')
        }
      }).catch(() => {})
    }

    function cancelAuth() {
      authModalVisible.value = false
      authConfirmToken.value = ''
    }

    function cancelDeleteConfirm() {
      deleteConfirmVisible.value = false
      authConfirmToken.value = ''
    }

    function onBatchSelect(selection) {
      batchSelectedIds.value = selection.map(r => r.id)
    }

    // ======================== 数据备份专区 ========================

    async function loadDataBackup() {
      dataBackupLoading.value = true
      try {
        const params = {}
        if (dataBackupKeyword.value) params.keyword = dataBackupKeyword.value
        if (dataBackupDateRange.value) {
          params.startDate = dataBackupDateRange.value[0]
          params.endDate = dataBackupDateRange.value[1]
        }
        if (dataBackupReason.value) params.reason = dataBackupReason.value
        const res = await api.get('/system/backups', { params })
        if (res.data.code === 200) dataBackupList.value = res.data.data || []
      } catch (err) {
        dataBackupList.value = []
        ElMessage.error('加载备份列表失败')
      } finally {
        dataBackupLoading.value = false
      }
    }

    async function loadBackupDetail(row) {
      if (dataBackupExpandedRows[row.backup_batch_id]) return
      try {
        const res = await api.get(`/system/backups/${row.backup_batch_id}`)
        if (res.data.code === 200) dataBackupExpandedRows[row.backup_batch_id] = res.data.data || []
      } catch {
        dataBackupExpandedRows[row.backup_batch_id] = []
      }
    }

    function viewBackupData(backup) {
      try {
        viewingBackupData.value = JSON.stringify(JSON.parse(backup.report_data), null, 2)
      } catch {
        viewingBackupData.value = backup.report_data || ''
      }
      dataViewVisible.value = true
    }

    function openRestoreAuth(row) {
      restoreAuthForm.username = ''
      restoreAuthForm.password = ''
      purgeTargetBatchId.value = row.backup_batch_id
      restoreAuthVisible.value = true
    }

    async function submitRestore() {
      if (!restoreAuthForm.username || !restoreAuthForm.password) {
        ElMessage.warning('请输入管理员账号和密码')
        return
      }
      try {
        const res = await api.post(`/system/backups/${purgeTargetBatchId.value}/restore`, {
          username: restoreAuthForm.username,
          password: restoreAuthForm.password
        })
        if (res.data.code === 200) {
          ElMessage.success(`成功恢复 ${res.data.data.restored} 条报表`)
          restoreAuthVisible.value = false
          await loadReports()
          await loadDataBackup()
        } else {
          ElMessage.error(res.data.message || '恢复失败')
        }
      } catch (err) {
        ElMessage.error(err?.response?.data?.message || '恢复失败')
      }
    }

    function openPurgeAuth(row) {
      purgeTargetBatchId.value = row.backup_batch_id
      authForm.username = ''
      authForm.password = ''
      authErrorMsg.value = ''
      authSubmitting.value = false
      purgeAuthVisible.value = true
    }

    async function submitPurgeAuth() {
      if (!authForm.username || !authForm.password) {
        authErrorMsg.value = '请输入管理员账号和密码'
        return
      }
      authSubmitting.value = true
      authErrorMsg.value = ''
      try {
        const res = await api.post('/operation-tracking/verify-admin', {
          username: authForm.username,
          password: authForm.password
        })
        if (res.data.code === 200) {
          purgeConfirmToken.value = res.data.data.confirmToken
          purgeAuthVisible.value = false
          purgeConfirmVisible.value = true
          purgeConfirmChecked.value = false
        } else {
          authErrorMsg.value = res.data.message || '验证失败'
        }
      } catch (err) {
        authErrorMsg.value = err?.response?.data?.message || '验证失败'
      } finally {
        authSubmitting.value = false
      }
    }

    async function executePurge() {
      if (!purgeConfirmChecked.value) return
      try {
        const res = await api.delete(`/system/backups/${purgeTargetBatchId.value}`, {
          params: { confirmToken: purgeConfirmToken.value }
        })
        if (res.data.code === 200) {
          ElMessage.success(`备份批次 ${purgeTargetBatchId.value} 已彻底删除`)
          purgeConfirmVisible.value = false
          purgeConfirmToken.value = ''
          const key = purgeTargetBatchId.value
          delete dataBackupExpandedRows[key]
          await loadDataBackup()
        } else {
          ElMessage.error(res.data.message || '删除失败')
        }
      } catch (err) {
        ElMessage.error(err?.response?.data?.message || '删除失败')
      }
    }

    function formatBackupSize(bytes) {
      if (!bytes || bytes === 0) return '0 B'
      const k = 1024
      const sizes = ['B', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
    }

    function previewCurrentReport() {
      selectedReport.value = { title: `${reportMode.value}预览`, type: reportMode.value, period: dashboardPeriodText.value, owner: user.value?.real_name || '系统管理员', status: '预览', updated: new Date().toLocaleString('zh-CN', { hour12: false }), content: reportDraftContent() }
      reportViewDialog.value = true
    }

    function openKnowledgeUpload() {
      Object.assign(knowledgeUploadForm, { title: '', category: knowledgeCategory.value === '全部' ? '制度模板库' : knowledgeCategory.value, owner: user.value?.real_name || '运营部', summary: '' })
      knowledgeUploadFile.value = null
      knowledgeUploadDialog.value = true
    }

    function handleKnowledgeFileChange(file) {
      knowledgeUploadFile.value = file.raw
      if (!knowledgeUploadForm.title) {
        knowledgeUploadForm.title = file.name.replace(/\.[^.]+$/, '')
      }
    }

    async function saveKnowledgeUpload() {
      if (!knowledgeUploadFile.value) {
        ElMessage.warning('请先选择需要上传的知识文件')
        return
      }
      const file = knowledgeUploadFile.value
      if (!isDemoToken(token.value)) {
        const form = new FormData()
        form.append('file', file)
        form.append('title', knowledgeUploadForm.title || file.name)
        form.append('category', knowledgeUploadForm.category)
        form.append('owner', knowledgeUploadForm.owner || '运营部')
        form.append('summary', knowledgeUploadForm.summary || '')
        const res = await api.post('/knowledge/upload', form)
        if (res.data.code !== 200) {
          ElMessage.warning(res.data.message || '知识文件上传失败')
          return
        }
        await loadKnowledgeFiles()
      } else {
        const type = (file.name.split('.').pop() || 'FILE').toUpperCase()
        const url = URL.createObjectURL(file)
        knowledgeFiles.value.unshift({ title: knowledgeUploadForm.title || file.name, category: knowledgeUploadForm.category, type, updated: new Date().toISOString().slice(0, 10), owner: knowledgeUploadForm.owner || '运营部', uploader: user.value?.real_name || user.value?.username || '系统管理员', summary: knowledgeUploadForm.summary, url })
      }
      knowledgeUploadDialog.value = false
      ElMessage.success('知识文件已上传到知识库原型列表，可预览和下载')
    }

    function previewKnowledge(row) {
      selectedKnowledgeFile.value = row
      knowledgePreviewDialog.value = true
    }

    function downloadKnowledge(row) {
      if (row.url) {
        const link = document.createElement('a')
        link.href = row.url
        link.download = `${row.title}.${String(row.type || 'file').toLowerCase()}`
        link.click()
        return
      }
      ElMessage.success('示例知识文件已触发下载，正式版将对接文件存储')
    }

    function canDeleteKnowledge(row) {
      return isSystemAdmin.value || row.uploader === (user.value?.real_name || user.value?.username)
    }

    async function deleteKnowledge(row) {
      if (!canDeleteKnowledge(row)) {
        ElMessage.warning('仅系统管理员或上传者可以删除知识库文件')
        return
      }
      if (!isDemoToken(token.value) && row.id) {
        const res = await api.delete(`/knowledge/${row.id}`)
        if (res.data.code !== 200) {
          ElMessage.warning(res.data.message || '知识文件删除失败')
          return
        }
        await loadKnowledgeFiles()
      } else {
        const index = knowledgeFiles.value.indexOf(row)
        if (index >= 0) knowledgeFiles.value.splice(index, 1)
      }
      ElMessage.success('知识文件已删除')
    }

    function persistLocalRows(key, rows) {
      localStorage.setItem(key, JSON.stringify(rows))
    }

    function openAnnouncement(row) {
      selectedAnnouncement.value = row || null
      Object.assign(announcementForm, row ? { ...row } : defaultAnnouncement())
      announcementDialog.value = true
    }

    async function saveAnnouncement() {
      if (!canManageAnnouncements.value) {
        announcementDialog.value = false
        return
      }
      const row = { ...announcementForm }
      if (!row.title) {
        ElMessage.warning('请填写通知标题')
        return
      }
      if (isDemoToken(token.value)) {
        ElMessage.warning('演示模式不保存业务数据，请登录后操作')
        return
      } else if (selectedAnnouncement.value?.id) {
        await api.put(`/announcements/${selectedAnnouncement.value.id}`, row)
        await loadAnnouncements()
      } else {
        await api.post('/announcements', row)
        await loadAnnouncements()
      }
      announcementDialog.value = false
      ElMessage.success(row.status === '已发布' ? '运营事务通知已发布' : '运营事务通知草稿已保存')
    }

    async function deleteAnnouncement(row) {
      if (isDemoToken(token.value)) {
        ElMessage.warning('演示模式不保存业务数据，请登录后操作')
        return
      } else if (row?.id) {
        await api.delete(`/announcements/${row.id}`)
        await loadAnnouncements()
      }
      ElMessage.success('运营事务通知已删除')
    }

    function viewAnnouncement(row) {
      selectedAnnouncement.value = row
      announcementDetailDialog.value = true
    }

    function openGlobalPopup(row = null) {
      selectedGlobalPopup.value = row || null
      Object.assign(globalPopupForm, row ? normalizeGlobalPopup(row) : defaultGlobalPopup())
      loadGlobalPopupTargets()
      globalPopupDialog.value = true
    }

    async function loadGlobalPopups() {
      if (isDemoToken(token.value) || !canManageGlobalPopups.value) return
      const res = await api.get('/global-popups')
      if (res.data.code === 200) globalPopups.value = res.data.data || []
    }

    async function loadGlobalPopupTargets() {
      if (isDemoToken(token.value) || !canManageGlobalPopups.value) return
      const res = await api.get('/global-popups/targets')
      if (res.data.code === 200) Object.assign(globalPopupTargets, res.data.data || {})
    }

    function normalizeGlobalPopup(row) {
      return {
        ...defaultGlobalPopup(),
        ...row,
        targetRoleCodes: splitCsv(row.targetRoleCodes),
        targetDepartmentNames: splitCsv(row.targetDepartmentNames),
        targetUserIds: splitCsv(row.targetUserIds).map(value => Number(value)).filter(Boolean)
      }
    }

    function splitCsv(value) {
      if (Array.isArray(value)) return value
      return String(value || '').split(',').map(item => item.trim()).filter(Boolean)
    }

    async function saveGlobalPopup(publishNow = false, scheduled = false) {
      if (!canManageGlobalPopups.value) return
      if (!String(globalPopupForm.title || '').trim()) {
        ElMessage.warning('请填写弹窗标题')
        return
      }
      if (!String(globalPopupForm.content || '').trim()) {
        ElMessage.warning('请填写弹窗内容')
        return
      }
      if (globalPopupForm.targetType === 'role' && !globalPopupForm.targetRoleCodes.length) {
        ElMessage.warning('请选择目标角色')
        return
      }
      if (globalPopupForm.targetType === 'department' && !globalPopupForm.targetDepartmentNames.length) {
        ElMessage.warning('请选择或输入目标部门')
        return
      }
      if (globalPopupForm.targetType === 'user' && !globalPopupForm.targetUserIds.length) {
        ElMessage.warning('请选择目标人员')
        return
      }
      const payload = { ...globalPopupForm, status: scheduled ? '待发布' : publishNow ? '已发布' : globalPopupForm.status }
      if (selectedGlobalPopup.value?.id) {
        await api.put(`/global-popups/${selectedGlobalPopup.value.id}`, payload)
        if (publishNow || scheduled) await api.post(`/global-popups/${selectedGlobalPopup.value.id}/publish`)
      } else {
        const res = await api.post('/global-popups', payload)
        if (publishNow && res.data?.data?.id && payload.status !== '已发布') await api.post(`/global-popups/${res.data.data.id}/publish`)
      }
      globalPopupDialog.value = false
      await loadGlobalPopups()
      ElMessage.success(scheduled ? '全员弹窗已设置定时发布' : publishNow ? '全员弹窗已发布' : '全员弹窗草稿已保存')
    }

    async function publishGlobalPopup(row) {
      await api.post(`/global-popups/${row.id}/publish`)
      await loadGlobalPopups()
      ElMessage.success('全员弹窗已发布')
    }

    async function stopGlobalPopup(row) {
      await api.post(`/global-popups/${row.id}/stop`)
      await loadGlobalPopups()
      ElMessage.success('全员弹窗已停用')
    }

    async function deleteGlobalPopup(row) {
      await api.delete(`/global-popups/${row.id}`)
      await loadGlobalPopups()
      ElMessage.success('全员弹窗已删除')
    }

    async function viewGlobalPopupReceipts(row) {
      selectedGlobalPopup.value = row
      const res = await api.get(`/global-popups/${row.id}/receipts`)
      if (res.data.code === 200) globalPopupReceipts.value = res.data.data || []
      globalPopupReceiptDialog.value = true
    }

    async function loadCrmCustomers(pool = 'private') {
      const params = { pool, keyword: crmCustomerKeyword.value }
      if (pool === 'public') {
        if (crmPublicFilterServiceInterest.value) params.serviceInterest = crmPublicFilterServiceInterest.value
        if (crmPublicFilterCustomerLevel.value) params.customerLevel = crmPublicFilterCustomerLevel.value
        if (crmPublicFilterPublicDaysMin.value) params.publicDaysMin = crmPublicFilterPublicDaysMin.value
        if (crmPublicFilterPublicDaysMax.value) params.publicDaysMax = crmPublicFilterPublicDaysMax.value
        if (crmPublicFilterPrevOwner.value) params.prevOwner = crmPublicFilterPrevOwner.value
      } else {
        if (crmPrivateCreatedRange.value?.length === 2) {
          params.createdStart = crmPrivateCreatedRange.value[0]
          params.createdEnd = crmPrivateCreatedRange.value[1]
        }
        if (crmPrivateMarkerColor.value) params.markerColor = crmPrivateMarkerColor.value
        if (crmPrivateCommunicationStatus.value) params.communicationStatus = crmPrivateCommunicationStatus.value
        if (crmPrivateReleaseRange.value?.length === 2) {
          params.releaseStart = crmPrivateReleaseRange.value[0]
          params.releaseEnd = crmPrivateReleaseRange.value[1]
        }
        if (crmPrivateReleaseDue.value) params.releaseDue = crmPrivateReleaseDue.value
      }
      const res = await api.get('/crm/customers', { params })
      if (res.data.code === 200) {
        const rows = res.data.data.map(fromCrmCustomer)
        if (pool === 'public') publicCustomers.value = rows
        else privateCustomers.value = rows
      }
    }

    function setCrmPrivateReleaseDue(value) {
      crmPrivateReleaseDue.value = crmPrivateReleaseDue.value === value ? '' : value
      loadCrmCustomers('private')
    }

    function resetCrmPrivateFilters() {
      crmCustomerKeyword.value = ''
      crmPrivateCreatedRange.value = []
      crmPrivateMarkerColor.value = ''
      crmPrivateCommunicationStatus.value = ''
      crmPrivateReleaseRange.value = []
      crmPrivateReleaseDue.value = ''
      loadCrmCustomers('private')
    }

    async function loadCrmCommunicationRecords(customerId, appendBlankForSales = false) {
      if (!customerId) {
        crmCommunicationRecords.value = appendBlankForSales ? [defaultCrmCommunicationRecord()] : []
        return
      }
      try {
        const res = await api.get(`/crm/customers/${customerId}/communication-records`)
        const records = (res.data.data || []).map(r => ({
          id: r.id,
          communicationTime: r.communicationTime || '',
          communicationMethod: r.communicationMethod || '电话',
          content: r.content || '',
          supplements: r.supplements || [],
          operatorId: r.operatorId,
          operatorName: r.operatorName
        }))
        if (appendBlankForSales) records.push(defaultCrmCommunicationRecord())
        crmCommunicationRecords.value = records
      } catch {
        crmCommunicationRecords.value = appendBlankForSales ? [defaultCrmCommunicationRecord()] : []
      }
    }

    // === 天衣云公海池 ===
    function buildTyyParams() {
      const params = {
        pool: 'public',
        businessLine: 'tianyy',
        keyword: crmTyyKeyword.value,
        page: crmTyyPage.value,
        pageSize: crmTyyPageSize.value,
        sortBy: crmTyySortBy.value
      }
      if (crmTyyFilterServiceInterest.value) params.serviceInterest = crmTyyFilterServiceInterest.value
      if (crmTyyFilterCustomerLevel.value) params.customerLevel = crmTyyFilterCustomerLevel.value
      if (crmTyyFilterPrevOwner.value) params.prevOwner = crmTyyFilterPrevOwner.value
      if (crmTyyFilterPublicSourceStart.value) params.publicSourceStart = crmTyyFilterPublicSourceStart.value
      if (crmTyyFilterPublicSourceEnd.value) params.publicSourceEnd = crmTyyFilterPublicSourceEnd.value
      if (crmTyyFilterCreatedStart.value) params.createdStart = crmTyyFilterCreatedStart.value
      if (crmTyyFilterCreatedEnd.value) params.createdEnd = crmTyyFilterCreatedEnd.value
      if (crmTyyFilterPublicDays.value) {
        if (crmTyyFilterPublicDays.value === '90+') params.publicDaysMin = 90
        else {
          const [min, max] = crmTyyFilterPublicDays.value.split('-')
          params.publicDaysMin = min
          params.publicDaysMax = max
        }
      }
      if (crmTyyFilterPhoneState.value) params.phoneState = crmTyyFilterPhoneState.value
      if (crmTyyFilterSource.value) params.sourceFilter = crmTyyFilterSource.value
      return params
    }

    async function loadTyyCustomers(resetPage = false) {
      if (resetPage) crmTyyPage.value = 1
      crmTyyLoading.value = true
      try {
        const res = await api.get('/crm/customers', { params: buildTyyParams() })
        if (res.data.code === 200) {
          const data = res.data.data || {}
          if (Array.isArray(data)) {
            crmTyyCustomers.value = data.map(fromCrmCustomer)
            crmTyyTotal.value = data.length
          } else {
            crmTyyCustomers.value = (data.records || []).map(fromCrmCustomer)
            crmTyyTotal.value = Number(data.total || 0)
            crmTyyPage.value = Number(data.page || crmTyyPage.value)
            crmTyyPageSize.value = Number(data.pageSize || crmTyyPageSize.value)
          }
        }
      } finally {
        crmTyyLoading.value = false
      }
    }

    function setTyyLevelFilter(level) {
      crmTyyFilterCustomerLevel.value = level || ''
      loadTyyCustomers(true)
    }

    function resetTyyFilters() {
      crmTyyKeyword.value = ''
      crmTyyFilterServiceInterest.value = ''
      crmTyyFilterCustomerLevel.value = ''
      crmTyyFilterPrevOwner.value = ''
      crmTyyFilterPublicSourceStart.value = ''
      crmTyyFilterPublicSourceEnd.value = ''
      crmTyyFilterCreatedStart.value = ''
      crmTyyFilterCreatedEnd.value = ''
      crmTyyFilterPublicDays.value = ''
      crmTyyFilterPhoneState.value = ''
      crmTyyFilterSource.value = ''
      crmTyySortBy.value = 'publicSourceAt'
      loadTyyCustomers(true)
    }

    function handleTyyPageChange(page) {
      crmTyyPage.value = page
      loadTyyCustomers()
    }

    function handleTyyPageSizeChange(size) {
      crmTyyPageSize.value = size
      loadTyyCustomers(true)
    }

    function claimTyyCustomer(row) {
      crmTyyClaimTarget.value = row
      crmTyyClaimDialog.value = true
    }

    async function confirmClaimTyyCustomer() {
      const row = crmTyyClaimTarget.value
      if (!row?.id) return
      if (crmTyyTodayClaimCount.value >= crmTyyDailyClaimMax) {
        ElMessage.warning(`今日认领已达上限(${crmTyyDailyClaimMax}条)，请明日再试`)
        return
      }
      try {
        const res = await api.post(`/crm/customers/${row.id}/claim`, { reason: '' })
        assertApiOk(res)
        crmTyyClaimDialog.value = false
        crmTyyClaimTarget.value = null
        crmTyyTodayClaimCount.value = (res.data?.data?.todayClaimed) || crmTyyTodayClaimCount.value + 1
        closeTyyCustomerDetail()
        await loadTyyCustomers()
        ElMessage.success(`已认领到私域客户 (今日已领${crmTyyTodayClaimCount.value}/${crmTyyDailyClaimMax})`)
      } catch (e) {
        ElMessage.warning(e?.response?.data?.message || e?.message || '认领失败')
      }
    }

    async function openTyyCustomerDetail(row) {
      if (!row?.id) return
      crmTyyPublicCustomerDetail.value = { ...row }
      crmTyyCommunicationContent.value = ''
      try {
        const res = await api.get(`/crm/customers/${row.id}/communication-records`)
        crmTyyCommunicationRecords.value = (res.data.data || []).map(r => ({
          id: r.id, communicationTime: r.communicationTime || '',
          communicationMethod: r.communicationMethod || '电话',
          content: r.content || '', operatorName: r.operatorName
        }))
      } catch { crmTyyCommunicationRecords.value = [] }
    }

    function closeTyyCustomerDetail() {
      crmTyyPublicCustomerDetail.value = null
      crmTyyCommunicationContent.value = ''
      crmTyyCommunicationRecords.value = []
    }

    async function submitTyyCommunicationRecord() {
      const customer = crmTyyPublicCustomerDetail.value
      const content = crmTyyCommunicationContent.value.trim()
      if (!customer?.id || !content) { ElMessage.warning('请输入沟通内容'); return }
      try {
        assertApiOk(await api.post(`/crm/customers/${customer.id}/communication-records`, [{ communicationMethod: '电话', content }]))
        crmTyyCommunicationContent.value = ''
        await openTyyCustomerDetail(customer)
        ElMessage.success('沟通记录已提交')
      } catch (e) { ElMessage.warning(e?.response?.data?.message || e?.message || '提交失败') }
    }

    async function uploadTyyExcel(file) {
      try {
        const formData = new FormData()
        formData.append('file', file.file)
        const res = await api.post('/crm/customer-imports/preview?businessLine=tianyy', formData)
        assertApiOk(res)
        const batchId = res.data?.data?.id
        if (!batchId) { ElMessage.error('导入预览失败'); return }
        ElMessage.success(`预览完成：${res.data.data.validCount}条有效，${res.data.data.duplicateCount}条重复，${res.data.data.errorCount}条错误`)
        const strategy = res.data.data.duplicateCount > 0 ? 'SKIP' : 'SKIP'
        const confirmRes = await api.post(`/crm/customer-imports/${batchId}/confirm`, { strategy })
        assertApiOk(confirmRes)
        ElMessage.success(`导入完成：成功${confirmRes.data.data.successCount}条，跳过${confirmRes.data.data.skippedCount}条`)
        await loadTyyCustomers()
      } catch (e) { ElMessage.warning(e?.response?.data?.message || e?.message || '导入失败') }
    }

    async function loadCrmAll() {
      await Promise.all([loadCrmCustomers('private'), loadCrmCustomers('public'), loadOpportunities()])
    }

    async function openCrmCustomer(pool = 'private', row = null) {
      crmCustomerPool.value = pool
      if (row) {
        // 已有的客户档案：仅运营主管/管理员可编辑，其他人只读
        crmCustomerReadOnly.value = !!row.id && !canManageCrmCustomer.value
        Object.assign(crmCustomerForm, defaultCrmCustomer(), { ...row })
        if (row.id) {
          await loadCrmCommunicationRecords(row.id, !canManageCrmCustomer.value && pool === 'private')
        }
      } else {
        crmCustomerReadOnly.value = false
        Object.assign(crmCustomerForm, defaultCrmCustomer(), { poolType: pool })
        crmCommunicationRecords.value = pool === 'private' ? [defaultCrmCommunicationRecord()] : []
      }
      crmCustomerDialog.value = true
    }

    async function openPublicCrmCustomerDetail(row) {
      if (!row?.id) return
      crmCustomerPool.value = 'public'
      crmPublicCustomerDetail.value = { ...row }
      crmPublicCommunicationContent.value = ''
      await loadCrmCommunicationRecords(row.id, false)
    }

    function closePublicCrmCustomerDetail() {
      crmPublicCustomerDetail.value = null
      crmPublicCommunicationContent.value = ''
      crmCommunicationRecords.value = []
    }

    async function submitPublicCommunicationRecord() {
      const customer = crmPublicCustomerDetail.value
      const content = crmPublicCommunicationContent.value.trim()
      if (!customer?.id) return
      if (!content) {
        ElMessage.warning('请输入沟通记录内容')
        return
      }
      try {
        assertApiOk(await api.post(`/crm/customers/${customer.id}/communication-records`, [{ content }]))
        crmPublicCommunicationContent.value = ''
        await loadCrmCommunicationRecords(customer.id, false)
        await loadCrmCustomers('public')
        ElMessage.success('沟通记录已提交')
      } catch (e) {
        const msg = e?.response?.data?.message || e?.message || '提交失败'
        ElMessage.warning(msg)
      }
    }

    async function saveCrmCustomer() {
      if (!crmCustomerForm.customerName) {
        ElMessage.warning('请填写客户名称')
        return
      }
      if (!crmCustomerForm.contactName) {
        ElMessage.warning('请填写联系人')
        return
      }
      if (!crmCustomerForm.contactPhone) {
        ElMessage.warning('请填写联系电话')
        return
      }
      // 将 serviceInterest 数组转为逗号分隔字符串（API 格式）
      const serviceInterestStr = Array.isArray(crmCustomerForm.serviceInterest) ? crmCustomerForm.serviceInterest.join(',') : crmCustomerForm.serviceInterest
      // 从 regionPath 提取 region 字符串
      const regionStr = crmCustomerForm.regionPath && crmCustomerForm.regionPath.length ? crmCustomerForm.regionPath.join('/') : crmCustomerForm.region
      if (!regionStr) {
        ElMessage.warning('请选择地区')
        return
      }
      if (!serviceInterestStr) {
        ElMessage.warning('请选择意向业务')
        return
      }
      const communicationRecords = (crmCommunicationRecords.value || []).filter(r => r.content && r.content.trim())
      const payload = {
        ...crmCustomerForm,
        serviceInterest: serviceInterestStr,
        region: regionStr,
        pinned: crmCustomerForm.pinned ? 1 : 0,
        poolType: crmCustomerPool.value,
        communicationRecords
      }
      try {
        if (payload.id) {
          if (!canManageCrmCustomer.value) {
            const newRecords = communicationRecords.filter(r => !r.id)
            if (newRecords.length > 0) {
              assertApiOk(await api.post(`/crm/customers/${payload.id}/communication-records`, newRecords))
              await loadCrmCommunicationRecords(payload.id, true)
              ElMessage.success('沟通记录已保存')
            } else {
              ElMessage.warning('没有新增的沟通记录需要保存')
            }
            crmCustomerDialog.value = false
            await loadCrmCustomers(crmCustomerPool.value)
            return
          } else {
            assertApiOk(await api.put(`/crm/customers/${payload.id}`, payload))
            assertApiOk(await api.put(`/crm/customers/${payload.id}/communication-records`, communicationRecords))
          }
        } else {
          const createResult = assertApiOk(await api.post('/crm/customers', payload))
          if (createResult?.data?.id) crmCustomerForm.id = createResult.data.id
        }
        crmCustomerDialog.value = false
        await loadCrmAll()
        ElMessage.success('客户信息已保存到数据库')
      } catch (e) {
        const msg = e?.response?.data?.message || e?.message || '保存失败'
        ElMessage.warning(msg)
      }
    }

    function addCrmCommunicationRecord() {
      crmCommunicationRecords.value.push(defaultCrmCommunicationRecord())
    }

    function removeCrmCommunicationRecord(index) {
      crmCommunicationRecords.value.splice(index, 1)
    }

    function claimCrmCustomer(row) {
      crmClaimTarget.value = row
      crmClaimReason.value = ''
      crmClaimDialog.value = true
    }

    async function confirmClaimCrmCustomer() {
      const row = crmClaimTarget.value
      if (!row?.id) return
      if (crmTodayClaimCount.value >= crmDailyClaimMax) {
        ElMessage.warning(`今日认领已达上限(${crmDailyClaimMax}条)，请明日再试`)
        return
      }
      try {
        const res = await api.post(`/crm/customers/${row.id}/claim`, { reason: crmClaimReason.value || '' })
        assertApiOk(res)
        crmClaimDialog.value = false
        crmClaimTarget.value = null
        crmClaimReason.value = ''
        if (res.data?.data?.todayClaimed) crmTodayClaimCount.value = res.data.data.todayClaimed
        closePublicCrmCustomerDetail()
        await loadCrmAll()
        ElMessage.success(`已领取到私域客户 (今日已领${crmTodayClaimCount.value}/${crmDailyClaimMax})`)
      } catch (e) {
        const msg = e?.response?.data?.message || e?.message || '领取失败'
        ElMessage.warning(msg)
        await loadCrmCustomers('public')
      }
    }

    function openReleaseCrmCustomer(row) {
      crmReleaseTarget.value = row
      Object.assign(crmReleaseForm, { reasonType: '', reason: '暂无需求', remark: '' })
      crmReleaseDialog.value = true
    }

    async function releaseCrmCustomer(row = crmReleaseTarget.value) {
      if (!row?.id) return
      try {
        assertApiOk(await api.post(`/crm/customers/${row.id}/release`, { ...crmReleaseForm }))
        crmReleaseDialog.value = false
        await loadCrmAll()
        ElMessage.success('已释放回公海客户池（保护期3天）')
      } catch (e) {
        ElMessage.warning(e?.response?.data?.message || e?.message || '释放失败')
      }
    }

    async function autoReleaseOverdueCustomers() {
      const res = await api.post('/crm/customers/auto-release-overdue')
      await loadCrmAll()
      ElMessage.success(`已自动释放 ${res.data?.data?.released || 0} 个超期未跟进客户`)
    }

    // === 超时预警 ===
    async function loadTimeoutWarnings() {
      try {
        const res = await api.get('/crm/customers/timeout-warnings')
        crmTimeoutWarnings.value = res.data?.data || []
        crmTimeoutWarningVisible.value = crmTimeoutWarnings.value.length > 0
      } catch { /* ignore */ }
    }

    async function acknowledgeTimeoutWarning(customerId) {
      try {
        await api.post(`/crm/customers/timeout-warnings/${customerId}/acknowledge`)
        crmTimeoutWarnings.value = crmTimeoutWarnings.value.filter(w => w.id !== customerId)
        crmTimeoutWarningVisible.value = crmTimeoutWarnings.value.length > 0
      } catch { /* ignore */ }
    }

    // === 管理员分配 ===
    async function loadAssignUserOptions() {
      try {
        const res = await api.get('/system/users')
        crmAssignUserOptions.value = (res.data?.data || []).map(u => ({
          value: u.id, label: u.real_name || u.username
        }))
      } catch { crmAssignUserOptions.value = [] }
    }

    function openAssignCrmCustomer(row) {
      crmAssignTarget.value = row
      Object.assign(crmAssignForm, { targetUserId: null, targetUserName: '', remark: '' })
      loadAssignUserOptions()
      crmAssignDialog.value = true
    }

    async function confirmAssignCrmCustomer() {
      if (!crmAssignTarget.value?.id || !crmAssignForm.targetUserId) {
        ElMessage.warning('请选择目标销售人员')
        return
      }
      const selected = crmAssignUserOptions.value.find(u => u.value === crmAssignForm.targetUserId)
      try {
        assertApiOk(await api.post(`/crm/customers/${crmAssignTarget.value.id}/assign`, {
          targetUserId: crmAssignForm.targetUserId,
          targetUserName: selected?.label || crmAssignForm.targetUserName,
          remark: crmAssignForm.remark
        }))
        crmAssignDialog.value = false
        await loadCrmAll()
        ElMessage.success('已分配客户')
      } catch (e) {
        ElMessage.warning(e?.response?.data?.message || e?.message || '分配失败')
      }
    }

    // ======================== 客户删除（管理员验证 + 数据备份） ========================

    function openCrmDelete(row) {
      if (!isSystemAdmin.value) {
        ElMessage.warning('仅系统管理员可删除客户')
        return
      }
      crmDeleteTarget.value = row
      crmDeleteAuthForm.reason = ''
      crmDeleteAuthForm.username = ''
      crmDeleteAuthForm.password = ''
      crmDeleteError.value = ''
      crmDeleteSubmitting.value = false
      crmDeleteDialog.value = true
    }

    async function executeCrmDelete() {
      if (!crmDeleteAuthForm.username || !crmDeleteAuthForm.password) {
        crmDeleteError.value = '请输入管理员账号和密码'
        return
      }
      if (!crmDeleteTarget.value) return
      crmDeleteSubmitting.value = true
      crmDeleteError.value = ''
      try {
        const vRes = await api.post('/crm/customers/verify-admin', {
          username: crmDeleteAuthForm.username,
          password: crmDeleteAuthForm.password,
          operationType: 'crm-customer-delete',
          targetType: 'CRM_CUSTOMER',
          targetIds: [crmDeleteTarget.value.id]
        })
        if (vRes.data.code !== 200) {
          crmDeleteError.value = vRes.data.message || '管理员验证失败'
          crmDeleteSubmitting.value = false
          return
        }
        const confirmToken = vRes.data.data?.confirmToken
        const dRes = await api.post(`/crm/customers/${crmDeleteTarget.value.id}/delete`, {
          confirmToken,
          reason: crmDeleteAuthForm.reason || '手动删除'
        })
        if (dRes.data.code !== 200) {
          crmDeleteError.value = dRes.data.message || '删除失败'
          crmDeleteSubmitting.value = false
          return
        }
        crmDeleteDialog.value = false
        ElMessage.success(`客户「${dRes.data.data?.customerName || crmDeleteTarget.value.customerName}」已删除，备份批次：${dRes.data.data?.backupBatchId || '-'}`)
        await loadCrmAll()
      } catch (err) {
        crmDeleteError.value = err?.response?.data?.message || '操作失败，请重试'
      } finally {
        crmDeleteSubmitting.value = false
      }
    }

    // === 私域补充字段 ===
    function openPrivateFieldEdit(row) {
      crmPrivateFieldTarget.value = row
      Object.assign(crmPrivateFieldForm, {
        opportunityStage: row.opportunityStage || '',
        estimatedAmount: row.estimatedAmount || '',
        expectedCloseDate: row.expectedCloseDate || '',
        tags: row.tags || '',
        lossReason: row.lossReason || '',
        nextFollowDate: row.nextFollowDate || ''
      })
      crmPrivateFieldDialog.value = true
    }

    async function savePrivateFields() {
      const row = crmPrivateFieldTarget.value
      if (!row?.id) return
      try {
        assertApiOk(await api.put(`/crm/customers/${row.id}/private-fields`, { ...crmPrivateFieldForm }))
        crmPrivateFieldDialog.value = false
        await loadCrmCustomers('private')
        ElMessage.success('商机信息已更新')
      } catch (e) {
        ElMessage.warning(e?.response?.data?.message || e?.message || '保存失败')
      }
    }

    async function loadCrmImportBatches() {
      const res = await api.get('/crm/customer-imports')
      crmImportBatches.value = res.data?.data || []
    }

    async function openCrmImport() {
      crmImportBatch.value = null
      crmImportStrategy.value = 'SKIP'
      crmImportDialog.value = true
      await loadCrmImportBatches()
    }

    async function downloadCrmImportTemplate() {
      const res = await api.get('/crm/customer-imports/template', { responseType: 'blob' })
      const url = URL.createObjectURL(res.data)
      const link = document.createElement('a')
      link.href = url
      link.download = '公海客户导入模板.xlsx'
      link.click()
      URL.revokeObjectURL(url)
    }

    async function previewCrmImport(options) {
      crmImportLoading.value = true
      try {
        const form = new FormData()
        form.append('file', options.file)
        const res = await api.post('/crm/customer-imports/preview', form, {
          headers: { 'Content-Type': 'multipart/form-data' }
        })
        crmImportBatch.value = res.data?.data || null
        await loadCrmImportBatches()
        options.onSuccess?.(res.data)
        ElMessage.success('Excel已解析，校验结果已保存到数据库')
      } catch (error) {
        options.onError?.(error)
        throw error
      } finally {
        crmImportLoading.value = false
      }
    }

    async function viewCrmImportBatch(row) {
      const res = await api.get(`/crm/customer-imports/${row.id}`)
      crmImportBatch.value = res.data?.data || null
      crmImportStrategy.value = crmImportBatch.value?.duplicateStrategy || 'SKIP'
    }

    async function confirmCrmImport() {
      if (!crmImportBatch.value?.id) return
      crmImportLoading.value = true
      try {
        const res = await api.post(`/crm/customer-imports/${crmImportBatch.value.id}/confirm`, {
          strategy: crmImportStrategy.value
        })
        crmImportBatch.value = res.data?.data || crmImportBatch.value
        await Promise.all([loadCrmCustomers('public'), loadCrmImportBatches()])
        ElMessage.success(`同步完成：成功 ${crmImportBatch.value.successCount || 0} 条，跳过 ${crmImportBatch.value.skippedCount || 0} 条`)
      } finally {
        crmImportLoading.value = false
      }
    }

    async function loadOpportunityCustomerProfile(customerId, fallback = null) {
      if (!customerId) return fallback
      try {
        const [customerRes, recordsRes] = await Promise.all([
          api.get(`/crm/customers/${customerId}`),
          api.get(`/crm/customers/${customerId}/communication-records`)
        ])
        const customerData = assertApiOk(customerRes)?.data || {}
        const communicationRecords = assertApiOk(recordsRes)?.data || []
        return {
          ...(fallback || {}),
          ...customerData,
          communicationRecords
        }
      } catch (error) {
        ElMessage.warning(error?.response?.data?.message || error?.message || '原客户档案读取失败，请刷新后重试')
        return fallback
      }
    }

    async function openOpportunity(row) {
      Object.assign(opportunityForm, defaultOpportunity(), row ? { ...row, attachments: [...(row.attachments || [])] } : { code: nextOpportunityCode() })
      if (!opportunityForm.code) opportunityForm.code = nextOpportunityCode()
      if (opportunityForm.crmCustomerId) {
        opportunityForm.customerProfile = await loadOpportunityCustomerProfile(opportunityForm.crmCustomerId, opportunityForm.customerProfile)
      }
      if (opportunityForm.resultStatus === '等待') opportunityForm.resultStatus = '跟进中'
      opportunityForm.certificationScope = opportunityForm.certificationScope || opportunityForm.customerProfile?.serviceInterest || opportunityForm.type || ''
      opportunityForm.certificationCompany = opportunityForm.certificationCompany || opportunityForm.purchaseCompany || ''
      opportunityForm.initialAuditQuote = Number(opportunityForm.initialAuditQuote ?? opportunityForm.initialQuote ?? 0)
      opportunityForm.annualAuditQuote = 0
      opportunityForm.confirmedInitialAuditPrice = Number(opportunityForm.confirmedInitialAuditPrice ?? opportunityForm.finalQuote ?? 0)
      opportunityForm.confirmedAnnualAuditPrice = 0
      opportunityPendingFiles.value = []
      opportunityDialog.value = true
    }

    function latestOpportunityRecord(row) {
      const records = [
        ...(row.quoteRecords || []).map(item => ({ ...item, type: '报价沟通记录' })),
        ...(row.contractRecords || []).map(item => ({ ...item, type: '合同拟定记录' })),
        ...(row.implementationRecords || []).map(item => ({ ...item, type: '实施计划安排' }))
      ].filter(item => item.date || item.record)
      return records.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0] || null
    }

    function normalizeOpportunityRecords(records = []) {
      return (Array.isArray(records) ? records : [])
        .map(item => ({
          id: item.id || '',
          date: item.date || new Date().toISOString().slice(0, 10),
          record: String(item.record || item.content || '').trim()
        }))
        .filter(item => item.record)
    }

    function opportunityPayload() {
      return {
        id: opportunityForm.id,
        code: opportunityForm.code,
        crmCustomerId: opportunityForm.crmCustomerId,
        sourceCustomerPool: opportunityForm.sourceCustomerPool,
        convertedProjectId: opportunityForm.convertedProjectId,
        convertedContractId: opportunityForm.convertedContractId,
        customer: opportunityForm.customer,
        contact: opportunityForm.contact,
        phone: opportunityForm.phone,
        type: opportunityForm.type,
        title: opportunityForm.title,
        source: opportunityForm.source,
        resultStatus: opportunityForm.resultStatus,
        amount: opportunityForm.amount,
        certificationCompany: opportunityForm.certificationCompany,
        certificationScope: opportunityForm.certificationScope,
        hasCnas: opportunityForm.hasCnas,
        initialAuditQuote: Number(opportunityForm.initialAuditQuote || 0),
        annualAuditQuote: 0,
        confirmedInitialAuditPrice: Number(opportunityForm.confirmedInitialAuditPrice || 0),
        confirmedAnnualAuditPrice: 0,
        initialQuote: Number(opportunityForm.initialQuote || 0),
        finalQuote: Number(opportunityForm.finalQuote || 0),
        purchaseCompany: opportunityForm.purchaseCompany,
        settlementPrice: Number(opportunityForm.settlementPrice || 0),
        netSalesAmount: Number(opportunityForm.netSalesAmount || 0),
        owner: opportunityForm.owner,
        createdAt: opportunityForm.createdAt,
        archiveDate: opportunityForm.archiveDate,
        archiveNote: opportunityForm.archiveNote,
        quoteRecords: normalizeOpportunityRecords(opportunityForm.quoteRecords),
        contractRecords: normalizeOpportunityRecords(opportunityForm.contractRecords),
        implementationRecords: normalizeOpportunityRecords(opportunityForm.implementationRecords),
        attachments: [...(opportunityForm.attachments || [])].filter(file => !file.pending)
      }
    }

    async function saveOpportunity() {
      if (!opportunityForm.title || !opportunityForm.customer) {
        ElMessage.warning('请填写客户名称和商机名称')
        return
      }
      opportunityForm.purchaseCompany = opportunityForm.certificationCompany || opportunityForm.purchaseCompany || ''
      try {
        opportunityForm.initialQuote = Number(opportunityForm.initialAuditQuote || 0)
        opportunityForm.annualAuditQuote = 0
        opportunityForm.finalQuote = Number(opportunityForm.confirmedInitialAuditPrice || 0)
        opportunityForm.confirmedAnnualAuditPrice = 0
        opportunityForm.amount = Number(opportunityForm.confirmedInitialAuditPrice || opportunityForm.initialAuditQuote || opportunityForm.amount || 0)
        opportunityForm.netSalesAmount = Number(opportunityForm.confirmedInitialAuditPrice || 0) - Number(opportunityForm.settlementPrice || 0)
        const row = opportunityPayload()
        if (row.id) {
          assertApiOk(await api.put(`/opportunities/${row.id}`, row))
          await uploadOpportunityPendingFiles(row.id)
          await loadOpportunities()
        } else {
          const result = assertApiOk(await api.post('/opportunities', row))
          const id = result?.data?.id
          if (id) await uploadOpportunityPendingFiles(id)
          await loadOpportunities()
        }
        opportunityPendingFiles.value = []
        opportunityDialog.value = false
        ElMessage.success('商机已保存')
      } catch (error) {
        ElMessage.error(error?.response?.data?.message || error?.message || '商机保存失败')
      }
    }

    function addOpportunityRecord(key) {
      const field = `${key}Records`
      if (!Array.isArray(opportunityForm[field])) opportunityForm[field] = []
      opportunityForm[field].push({ date: new Date().toISOString().slice(0, 10), record: '' })
    }

    function removeOpportunityRecord(key, index) {
      const field = `${key}Records`
      if (Array.isArray(opportunityForm[field])) opportunityForm[field].splice(index, 1)
    }

    async function convertOpportunity(row) {
      row.archived = true
      row.stage = row.stage === '已丢单' ? row.stage : '已赢单'
      if (row.id) {
        try {
          await api.put(`/opportunities/${row.id}`, row)
          await loadOpportunities()
        } catch {
          ElMessage.warning('商机归档请求失败，请重试')
          return
        }
      }
      Object.assign(projectForm, defaultProject(), {
        projectName: row.title,
        projectType: row.type || '其他',
        customerName: row.customer,
        businessTime: row.createdAt,
        projectAmount: row.amount || 0,
        ownerName: row.owner,
        sourceOpportunityId: row.id,
        latestProgress: row.lastFollow,
        remark: `由商机 ${row.code} 归档转入：${row.nextAction || ''}`
      })
      projectFiles.value = []
      projectDialog.value = true
      ElMessage.success('已归档商机，可继续保存为项目台账')
    }

    async function archiveOpportunity(row, resultStatus) {
      const label = resultStatus === '成交' ? '成单说明' : '丢单原因'
      const { value } = await ElMessageBox.prompt(`请输入${label}`, resultStatus === '成交' ? '成单归档' : '丢单归档', {
        confirmButtonText: '确认归档',
        cancelButtonText: '取消',
        inputType: 'textarea',
        inputPlaceholder: label
      })
      await api.post(`/opportunities/${row.id}/archive`, {
        resultStatus,
        archiveDate: new Date().toISOString().slice(0, 10),
        archiveNote: value
      })
      await loadOpportunities()
      ElMessage.success(resultStatus === '成交' ? '已成单归档' : '已丢单归档')
    }

    async function returnOpportunityToPublic(row) {
      await api.post(`/opportunities/${row.id}/return-to-public`)
      await loadCrmAll()
      ElMessage.success('关联客户已转入公海客户池')
    }

    async function convertOpportunityToContract(row) {
      if (!row.id) return
      if (row.resultStatus !== '成交' || !row.archived) {
        ElMessage.warning('仅成单归档商机可转合同')
        return
      }
      if (row.convertedContractId) {
        await openOpportunityContract(row)
        return
      }
      const latestRecord = latestOpportunityRecord(row)
      const contractAmount = row.finalQuote || row.amount || 0
      const purchaseAmount = row.settlementPrice || 0
      Object.assign(contractForm, defaultContract(), {
        contractName: row.title,
        contractType: row.type || '其他项目',
        customerName: row.customer,
        clientCompany: row.purchaseCompany || row.customer,
        contactName: row.contact,
        contactPhone: row.phone,
        relatedBizType: row.type || '商机',
        relatedBizNo: row.code,
        relatedBizName: row.title,
        contractAmount,
        purchaseAmount,
        initialAuditContractAmount: contractAmount,
        initialAuditPurchaseAmount: purchaseAmount,
        contractStatus: '草拟中',
        sourceOpportunityId: row.id,
        sourceOpportunityCode: row.code,
        sourceOpportunityName: row.title,
        sourceOpportunityArchiveNote: row.archiveNote || '',
        sourceOpportunityAttachments: row.attachments || [],
        riskNote: latestRecord?.record || '',
        remark: `由成单商机 ${row.code} 转入合同草稿${row.archiveNote ? `；成单说明：${row.archiveNote}` : ''}`
      })
      contractFiles.value = []
      contractDialog.value = true
      ElMessage.success('已生成合同草稿，保存后将写入数据库并关联商机')
    }

    async function openOpportunityContract(row) {
      const contractId = row.convertedContractId || row.converted_contract_id
      if (!contractId) {
        ElMessage.warning('该商机尚未转入合同')
        return
      }
      if (!contracts.value.some(item => String(item.id) === String(contractId))) {
        await loadContracts()
      }
      const contract = contracts.value.find(item => String(item.id) === String(contractId))
      if (!contract) {
        ElMessage.warning('当前账号无权查看该合同，或合同已不存在')
        return
      }
      await openContract(contract)
    }

    async function deleteOpportunity(row) {
      if (row.id) {
        await api.delete(`/opportunities/${row.id}`)
        await loadOpportunities()
      }
      ElMessage.success('商机已删除')
    }

    function handleOpportunityAttachmentChange(event) {
      const selected = Array.from(event.target.files || [])
      opportunityPendingFiles.value = [...opportunityPendingFiles.value, ...selected]
      const files = selected.map(file => ({ name: file.name, file_name: file.name, category: '商机附件', file_category: '商机附件', size: file.size, pending: true }))
      opportunityForm.attachments = [...(opportunityForm.attachments || []), ...files]
      event.target.value = ''
    }

    function removeOpportunityAttachment(index) {
      const file = opportunityForm.attachments[index]
      if (file?.pending) {
        const pendingIndex = opportunityPendingFiles.value.findIndex(item => item.name === (file.name || file.file_name) && item.size === file.size)
        if (pendingIndex >= 0) opportunityPendingFiles.value.splice(pendingIndex, 1)
      }
      opportunityForm.attachments.splice(index, 1)
    }

    async function uploadOpportunityPendingFiles(id) {
      if (!id || !opportunityPendingFiles.value.length || isDemoToken(token.value)) return
      for (const file of opportunityPendingFiles.value) {
        const form = new FormData()
        form.append('file', file)
        form.append('fileCategory', '商机附件')
        await api.post(`/business-files/OPPORTUNITY/${id}`, form)
      }
    }

    async function loadOpportunityAttachments(id) {
      if (!id || isDemoToken(token.value)) return []
      const res = await api.get(`/business-files/OPPORTUNITY/${id}`)
      return (res.data.data || []).map(file => ({
        id: file.id,
        name: file.file_name,
        file_name: file.file_name,
        category: file.file_category,
        file_category: file.file_category,
        size: file.file_size,
        file_url: file.download_url || file.file_url,
        download_url: file.download_url,
        uploaded_at: file.uploaded_at
      }))
    }

    async function downloadOpportunityAttachments(row) {
      if (!row.attachments?.length) {
        ElMessage.info('该商机暂无附件')
        return
      }
      const first = row.attachments.find(file => file.file_url)
      if (first?.file_url) await openFileUrl(first.file_url)
      else ElMessage.success(`已准备 ${row.attachments.length} 个商机附件清单`)
    }

    function selectMenu(index) {
      if (retiredPages.has(index)) {
        active.value = 'dashboard'
        ElMessage.warning('该专题已下线')
        return
      }
      const salesHiddenProjectMenus = new Set(['softTrack', 'paperTrack', 'patentTrack', 'trademarkTrack', 'otherTrack'])
      if (isSalesConsultant.value && salesHiddenProjectMenus.has(index)) {
        active.value = 'projects'
        projectType.value = ''
        loadProjects()
        return
      }
      const trackingMap = {
        softTrack: '软著',
        patentTrack: '专利',
        otherTrack: '其他'
      }
      if (trackingMap[index]) {
        active.value = 'projects'
        projectType.value = trackingMap[index]
        loadProjects()
        return
      }
      active.value = index
      if (index === 'dashboard') loadDashboard()
      if (index === 'projects') { projectType.value = ''; loadProjects() }
      if (index === 'certifications') loadCertifications()
      if (index === 'certAnnualReview') loadAnnualReviewData()
      if (index === 'crmWorkbench') loadCrmAll()
      if (index === 'privateCustomers') { loadCrmCustomers('private'); loadTimeoutWarnings() }
      if (index === 'publicCustomers') loadCrmCustomers('public')
      if (index === 'publicCustomersTyy') loadTyyCustomers()
      if (index === 'opportunities') {
        loadOpportunities()
      }
      if (index === 'announcements') {
        if (!isDemoToken(token.value)) loadAnnouncements()
      }
      if (index === 'globalPopups') loadGlobalPopups()
      if (index === 'contracts') loadContracts()
      if (index === 'operatorPatents') loadOperatorPatents()
      if (index === 'operationTracking') loadOperationTracking()
      if (index === 'paperTrack') loadPapers()
      if (index === 'trademarkTrack') loadTrademarks()
      if (index.startsWith('knowledge')) {
        const map = { knowledgeHome: '全部', knowledgePaper: '论文知识库', knowledgeCert: '认证知识库', knowledgeTech: '前沿技术知识库', knowledgePatent: '专利案例库', knowledgeTemplate: '制度模板库' }
        knowledgeCategory.value = map[index] || '全部'
      }
      if (index === 'systemUsers') loadSystemUsers()
      if (index === 'systemRoles') loadSystemRoles()
      if (index === 'systemPermissions') loadSystemPermissions()
      if (index === 'systemLoginLogs') loadSystemLoginLogs()
      if (index === 'dataBackup') loadDataBackup()
    }

    async function refreshAll() {
      if (isDemoToken(token.value)) return []
      const loaders = [
        ['运营大屏', loadDashboard],
        ['运营事务通知', loadAnnouncements],
        ['全员弹窗提示', loadGlobalPopups],
        ['商机管理', loadOpportunities],
        ['项目数据', loadProjects],
        ['认证数据', loadCertifications],
        ['运营商专利', loadOperatorPatents],
        ['商标数据', loadTrademarks],
        ['合同数据', loadContracts],
        ['论文数据', loadPapers],
        ['Excel同步记录', loadExcelStaging],
        ['运营报告', loadReports],
        ['工作日报', loadWorkDailyRows],
        ['销售顾问日报', loadSalesDailyDashboard],
        ['周天气', loadWorkWeekWeather],
        ['首页天气', loadDashboardWeather],
        ['知识库', loadKnowledgeFiles]
      ]
      const results = await Promise.allSettled(loaders.map(([, loader]) => loader()))
      const failedModules = results.flatMap((result, index) => {
        if (result.status === 'fulfilled') return []
        console.warn(`[refreshAll] ${loaders[index][0]}加载失败`, result.reason)
        return [loaders[index][0]]
      })
      await scheduleRiskNotifications()
      return failedModules
    }

    async function loadReports() {
      if (isDemoToken(token.value)) return
      const res = await api.get('/operation-tracking')
      if (res.data.code === 200) reports.value = res.data.data
    }

    async function loadOperationTracking() {
      if (isDemoToken(token.value)) return
      await Promise.allSettled([loadReports(), loadWorkReportOwners(), loadWorkDailyRows(), loadWorkWeekWeather(), loadSalesDailyDashboard()])
    }

    async function loadWorkReportOwners() {
      if (!canManageOperationReports.value || isDemoToken(token.value)) return
      const res = await api.get('/operation-tracking/work-report-owners')
      if (res.data.code === 200) workReportOwners.value = res.data.data || []
    }

    async function loadWorkDailyRows() {
      if (isDemoToken(token.value)) return
      if (!selectedWorkReportOwnerId.value) selectedWorkReportOwnerId.value = Number(user.value?.id)
      const res = await api.get('/operation-tracking/work-daily', {
        params: {
          period: workWeekLabel.value,
          ownerId: canManageOperationReports.value ? selectedWorkReportOwnerId.value : undefined
        }
      })
      if (res.data.code !== 200) return
      weekDays.forEach(day => {
        resetWorkDailyDay(day)
        workDailySaved[day] = false
      })
      ;(res.data.data || []).forEach(row => {
        const day = row.day || '周一'
        if (!workDailyRows[day]) return
        const project = workDailyFixedProjects.includes(row.project) ? row.project : '其他'
        const target = workDailyRows[day].find(item => item.project === project)
        if (!target) return
        target.no = row.no || target.no
        target.target = row.target ?? ''
        target.actual = row.actual ?? ''
        target.connected = row.connected ?? ''
        target.content = row.content || target.content || ''
        target.remark = row.remark || target.remark || ''
        target.due = row.due || ''
        workDailySaved[day] = workDailySaved[day] || Boolean(row.saved)
        if (project === '其他' && !workDailyFixedProjects.includes(row.project) && row.project) {
          target.content = [target.content, row.project, row.content].filter(Boolean).join('；')
        }
      })
    }

    async function loadSalesDailyDashboard() {
      if (!canManageOperationReports.value || isDemoToken(token.value)) return
      salesDailyLoading.value = true
      try {
        const ctx = salesDailyContext.value
        const res = await api.get('/operation-tracking/sales-daily', {
          params: { period: ctx.period, day: ctx.day, date: salesDailyDate.value }
        })
        if (res.data.code === 200) {
          salesDailyData.value = res.data.data
          const rows = res.data.data?.rows || []
          if (!selectedSalesDailyRow.value || !rows.some(row => row.ownerId === selectedSalesDailyRow.value?.ownerId)) {
            selectedSalesDailyRow.value = rows[0] || null
          } else {
            selectedSalesDailyRow.value = rows.find(row => row.ownerId === selectedSalesDailyRow.value.ownerId) || rows[0] || null
          }
        } else {
          ElMessage.warning(res.data.message || '销售顾问日报加载失败')
        }
      } finally {
        salesDailyLoading.value = false
      }
    }

    function selectSalesDailyRow(row) {
      selectedSalesDailyRow.value = row
    }

    async function editSalesDailyRow(row = selectedSalesDailyRow.value) {
      if (!row || !canMaintainSalesDaily.value) return
      selectedWorkReportOwnerId.value = Number(row.ownerId)
      const ctx = salesDailyContext.value
      const todayStart = startOfMondayWeek(new Date())
      const targetStart = startOfMondayWeek(ctx.date)
      workWeekOffset.value = Math.round((targetStart - todayStart) / 604800000)
      reportCenterTab.value = 'work'
      await loadWorkDailyRows()
    }

    async function createSalesDailyForMissing() {
      if (!canMaintainSalesDaily.value) return
      const target = (salesDailyData.value?.rows || []).find(row => !row.submitted) || salesDailyData.value?.rows?.[0]
      if (!target) {
        ElMessage.warning('暂无销售顾问账号')
        return
      }
      await editSalesDailyRow(target)
    }

    async function deleteSalesDailyRow(row = selectedSalesDailyRow.value) {
      if (!row || !canMaintainSalesDaily.value) return
      await ElMessageBox.confirm(`确认删除 ${row.ownerName} 在 ${salesDailyDate.value} 的销售顾问日报吗？`, '删除日报', { type: 'warning' })
      const ctx = salesDailyContext.value
      const res = await api.delete('/operation-tracking/sales-daily', {
        params: { period: ctx.period, day: ctx.day, ownerId: row.ownerId }
      })
      if (res.data.code !== 200) {
        ElMessage.warning(res.data.message || '删除失败')
        return
      }
      ElMessage.success('销售顾问日报已删除')
      await loadSalesDailyDashboard()
    }

    function openSalesDailyReminder(row = null) {
      if (!canSendSalesDailyReminder.value) return
      const missingRows = (salesDailyData.value?.rows || []).filter(item => !item.submitted)
      if (row && row.submitted) {
        ElMessage.warning('该销售顾问已提交日报，无需提醒')
        return
      }
      if (!row && !missingRows.length) {
        ElMessage.success('当前没有未提交日报的销售顾问')
        return
      }
      salesDailyReminderTarget.value = row || { ownerName: `${missingRows.length}名未提交销售顾问`, batch: true, rows: missingRows }
      salesDailyReminderRemark.value = '请尽快补交今日日报，便于运营统计当日销售进展。'
      salesDailyReminderDialog.value = true
    }

    async function sendSalesDailyReminder() {
      if (!salesDailyReminderTarget.value || salesDailyReminderSending.value) return
      salesDailyReminderSending.value = true
      try {
        const ctx = salesDailyContext.value
        const target = salesDailyReminderTarget.value
        const ownerIds = target.batch ? (target.rows || []).map(row => row.ownerId) : [target.ownerId]
        const res = await api.post('/operation-tracking/sales-daily/remind', {
          period: ctx.period,
          day: ctx.day,
          date: salesDailyDate.value,
          ownerIds,
          remark: salesDailyReminderRemark.value
        })
        if (res.data.code !== 200) {
          ElMessage.warning(res.data.message || '提醒发送失败')
          return
        }
        const data = res.data.data || {}
        const tips = [`已发送 ${data.sent || 0} 条提醒`]
        if (data.skippedRecent) tips.push(`${data.skippedRecent} 人 30 分钟内已提醒`)
        if (data.skippedSubmitted) tips.push(`${data.skippedSubmitted} 人已提交`)
        ElMessage.success(tips.join('，'))
        salesDailyReminderDialog.value = false
        await loadSalesDailyDashboard()
      } finally {
        salesDailyReminderSending.value = false
      }
    }

    function generateSalesDailyAiSummary() {
      salesDailyAiVisible.value = true
      ElMessage.success('已生成销售顾问日报AI汇总')
    }

    async function exportSalesDaily(format) {
      const ctx = salesDailyContext.value
      const params = new URLSearchParams({ period: ctx.period, day: ctx.day, date: salesDailyDate.value })
      await downloadBlob(`/operation-tracking/sales-daily/export/${format}?${params.toString()}`, `销售顾问日报汇总_${salesDailyDate.value}.${format === 'word' ? 'docx' : 'pdf'}`)
    }

    async function loadWorkWeekWeather() {
      if (isDemoToken(token.value)) return
      try {
        const res = await api.get('/operation-tracking/work-week-weather', {
          params: { startDate: currentWorkWeek.value.startDate, endDate: currentWorkWeek.value.endDate }
        })
        if (res.data.code === 200 && res.data.data) workWeekWeather.value = res.data.data
      } catch {
        workWeekWeather.value = { city: defaultLocationText, days: {} }
      }
    }

    function weatherEmoji(text) {
      const value = String(text || '')
      if (value.includes('雷')) return '⛈️'
      if (value.includes('雪')) return '🌨️'
      if (value.includes('雨') || value.includes('Rain') || value.includes('Drizzle')) return '🌧️'
      if (value.includes('雾') || value.includes('Fog')) return '🌫️'
      if (value.includes('云')) return '☁️'
      if (value.includes('晴') || value.includes('Clear')) return '☀️'
      return '☁️'
    }

    function normalizeWeatherTemp(value) {
      const text = String(value || '').replace(/°?C/gi, '').trim()
      return text || '--'
    }

    async function loadOpenMeteoWeather(city, today) {
      const location = String(city || defaultLocationText).trim()
      const geoResponse = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=zh&format=json`)
      if (!geoResponse.ok) throw new Error('weather geocoding failed')
      const geoData = await geoResponse.json()
      const point = geoData?.results?.[0]
      if (!point) throw new Error('weather location unavailable')
      const params = new URLSearchParams({
        latitude: String(point.latitude),
        longitude: String(point.longitude),
        start_date: today,
        end_date: today,
        daily: 'weather_code,temperature_2m_max,temperature_2m_min',
        timezone: 'Asia/Shanghai'
      })
      const weatherResponse = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`)
      if (!weatherResponse.ok) throw new Error('weather forecast failed')
      const weatherData = await weatherResponse.json()
      const min = weatherData?.daily?.temperature_2m_min?.[0]
      const max = weatherData?.daily?.temperature_2m_max?.[0]
      const code = weatherData?.daily?.weather_code?.[0]
      if (min == null || max == null) throw new Error('weather temperature unavailable')
      const text = weatherCodeText(code)
      return {
        city: point.name || location,
        text,
        temp: `${Math.round(Number(min))}~${Math.round(Number(max))}`,
        emoji: weatherEmoji(text)
      }
    }

    function weatherCodeText(codeValue) {
      const code = Number(codeValue)
      if (code === 0) return '晴'
      if (code === 1 || code === 2) return '少云'
      if (code === 3) return '多云'
      if (code === 45 || code === 48) return '雾'
      if (code >= 51 && code <= 57) return '毛毛雨'
      if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return '雨'
      if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return '雪'
      if (code >= 95) return '雷雨'
      return '多云'
    }

    async function loadDashboardWeather() {
      if (isDemoToken(token.value)) return
      const today = formatIsoDate(new Date())
      let city = defaultLocationText
      try {
        const publicResponse = await api.get('/public/weather')
        const publicWeather = publicResponse.data?.data
        const publicTemp = normalizeWeatherTemp(publicWeather?.temperature)
        if (publicResponse.data?.code === 200 && publicTemp !== '--') {
          dashboardWeather.value = {
            city: publicWeather.city || defaultLocationText,
            text: publicWeather.text || '暂无天气',
            temp: publicTemp,
            emoji: weatherEmoji(publicWeather.text)
          }
          return
        }
      } catch {
        // Continue with the authenticated report-weather endpoint.
      }
      try {
        const res = await api.get('/operation-tracking/work-week-weather', {
          params: { startDate: today, endDate: today }
        })
        const data = res.data?.data
        const todayWeather = data?.days?.[today]
        city = todayWeather?.city || data?.city || defaultLocationText
        if (res.data?.code === 200 && todayWeather) {
          const temp = normalizeWeatherTemp(todayWeather.temperature)
          if (temp === '--') throw new Error('backend weather temperature unavailable')
          dashboardWeather.value = {
            city,
            text: todayWeather.text || '暂无天气',
            temp,
            emoji: weatherEmoji(todayWeather.text)
          }
          return
        }
      } catch {
        // Fall through to the browser-side weather provider using the IP-derived city.
      }
      try {
        dashboardWeather.value = await loadOpenMeteoWeather(city, today)
      } catch {
        dashboardWeather.value = { city, text: '暂无天气', temp: '--', emoji: '☁️' }
      }
    }

    async function saveWorkDailyRows(day = '') {
      if (isSalesConsultant.value && !day) {
        ElMessage.warning('请在对应日期下方保存日报')
        return false
      }
      if (isSalesConsultant.value && workDailySaved[day]) {
        ElMessage.warning('该日报已保存，不可再次修改')
        return false
      }
      const targetDays = day ? [day] : weekDays
      const rows = targetDays.flatMap(item => (workDailyRows[item] || []).map(row => ({ day: item, ...row })))
      if (isDemoToken(token.value)) {
        if (day) workDailySaved[day] = true
        ElMessage.success('工作日报已保存')
        return true
      }
      const res = await api.post('/operation-tracking/work-daily/batch', {
        period: workWeekLabel.value,
        day,
        ownerId: canManageOperationReports.value ? selectedWorkReportOwnerId.value : undefined,
        rows
      })
      if (res.data.code !== 200) {
        ElMessage.warning(res.data.message || '工作日报保存失败')
        return false
      }
      if (day) workDailySaved[day] = true
      ElMessage.success(day ? `${day}日报已保存` : '工作日报已保存')
      return true
    }

    async function changeWorkReportOwner() {
      workReportVisible.value = false
      await loadWorkDailyRows()
    }


    async function loadKnowledgeFiles() {
      if (isDemoToken(token.value)) return
      const res = await api.get('/knowledge')
      if (res.data.code === 200) knowledgeFiles.value = res.data.data
    }

    async function loadAnnouncements() {
      if (isDemoToken(token.value)) return
      await migrateLocalAnnouncements()
      const res = await api.get('/announcements')
      if (res.data.code === 200) announcements.value = res.data.data
    }

    async function migrateLocalAnnouncements() {
      const raw = localStorage.getItem('icoa_announcements')
      if (!raw) return
      try {
        const rows = JSON.parse(raw)
        if (Array.isArray(rows) && rows.length) {
          for (const row of rows) await api.post('/announcements', row)
        }
        localStorage.removeItem('icoa_announcements')
        localStorage.removeItem('icoa_announcements_migrated')
      } catch {
        ElMessage.warning('本地运营事务通知迁移失败，请稍后重新进入通知管理')
      }
    }

    async function loadDashboard() {
      if (isDemoToken(token.value)) return
      dashboard.value = (await api.get('/dashboard/summary', { params: dashboardPeriodParams(dashboardPeriod.value) })).data.data
    }

    async function loadOpportunities() {
      if (isDemoToken(token.value)) return
      try {
        const res = await api.get('/opportunities', {
          params: { keyword: opportunityKeyword.value }
        })
        if (res.data.code === 200) {
          const rows = res.data.data.map(fromOpportunity)
          const withFiles = await Promise.all(rows.map(async row => ({
            ...row,
            attachments: [...(row.attachments || []), ...(await loadOpportunityAttachments(row.id))]
          })))
          opportunities.value = withFiles
        }
      } catch {
        opportunities.value = []
      }
    }

    async function changeDashboardPeriod(value) {
      dashboardPeriod.value = cloneDashboardPeriod(value)
      activeSummaryType.value = ''
      projectType.value = ''
      await Promise.all([loadDashboard(), loadProjects()])
    }

    async function loadProjects() {
      if (isDemoToken(token.value)) return
      projects.value = (await api.get('/projects', {
        params: {
          keyword: keyword.value,
          projectType: projectType.value,
          ...dashboardPeriodParams(dashboardPeriod.value)
        }
      })).data.data
    }

    async function loadCertifications() {
      if (isDemoToken(token.value)) return
      const listRes = await api.get('/certifications', { params: { keyword: keyword.value } })
      certifications.value = listRes.data.data
    }

    async function loadAnnualReviewData() {
      if (isDemoToken(token.value)) return
      try {
        const [rowsRes, summaryRes] = await Promise.all([
          api.get('/annual-review/rows', { params: { page: annualReviewPage.value, pageSize: annualReviewPageSize.value, filter: annualReviewFilter.value, keyword: annualReviewKeyword.value, body: annualReviewBodyFilter.value } }),
          api.get('/annual-review/summary')
        ])
        const data = rowsRes.data.data || {}
        annualReviewRows.value = data.rows || []
        annualReviewTotal.value = data.total || 0
        annualReviewSummary.value = summaryRes.data.data || {}
        annualReviewBodyList.value = summaryRes.data.data?.bodyList || []
      } catch (error) {
        ElMessage.error(error?.response?.data?.message || '加载年审数据失败')
      }
    }

    function applyAnnualReviewFilter(filter) {
      annualReviewFilter.value = filter
      annualReviewPage.value = 1
      annualReviewKeyword.value = ''
      annualReviewBodyFilter.value = ''
      loadAnnualReviewData()
    }
    function applyBodyFilter() {
      annualReviewPage.value = 1
      loadAnnualReviewData()
    }

    function onAnnualReviewSelect(selection) {
      annualReviewSelected.value = selection
    }

    function cellBg(row, col) {
      try {
        const colors = typeof row.cell_colors === 'string' ? JSON.parse(row.cell_colors) : (row.cell_colors || {})
        const c = colors[col]
        if (c === 'green') return { background: '#e8ffea', padding: '2px 6px', borderRadius: '3px' }
        if (c === 'yellow') return { background: '#fff7e8', padding: '2px 6px', borderRadius: '3px' }
        if (c === 'red') return { background: '#ffece8', padding: '2px 6px', borderRadius: '3px' }
      } catch (e) {}
      return {}
    }

    function batchDeleteAnnualReviewRows() {
      if (annualReviewSelected.value.length === 0) return
      openAnnualReviewAuth('delete')
    }

    function openBatchModify() {
      if (annualReviewSelected.value.length === 0) return
      annualReviewBatchStatus.value = ''
      annualReviewBatchAction.value = ''
      annualReviewBatchRemark.value = ''
      annualReviewBatchModifyVisible.value = true
    }

    async function saveBatchModify() {
      if (!annualReviewBatchStatus.value && !annualReviewBatchAction.value && !annualReviewBatchRemark.value) {
        annualReviewBatchModifyVisible.value = false
        return
      }
      openAnnualReviewAuth('update')
    }

    function openAnnualReviewAuth(op) {
      annualReviewPendingOp.value = op
      annualReviewAuthForm.username = ''
      annualReviewAuthForm.password = ''
      annualReviewAuthError.value = ''
      annualReviewAuthSubmitting.value = false
      annualReviewConfirmToken.value = ''
      annualReviewAuthVisible.value = true
    }

    async function submitAnnualReviewAuth() {
      if (!annualReviewAuthForm.username || !annualReviewAuthForm.password) {
        annualReviewAuthError.value = '请输入系统管理员账号和密码'
        return
      }
      try {
        const ids = annualReviewSelected.value.map(r => r.id)
        annualReviewAuthSubmitting.value = true
        annualReviewAuthError.value = ''
        const op = annualReviewPendingOp.value === 'delete' ? 'annual-review-batch-delete' : 'annual-review-batch-update'
        const res = await api.post('/operation-tracking/verify-admin', {
          username: annualReviewAuthForm.username,
          password: annualReviewAuthForm.password,
          operationType: op,
          targetType: 'ANNUAL_REVIEW',
          targetIds: ids
        })
        if (res.data.code !== 200) {
          annualReviewAuthError.value = res.data.message || '管理员验证失败'
          return
        }
        annualReviewConfirmToken.value = res.data.data.confirmToken
        annualReviewAuthVisible.value = false
        if (annualReviewPendingOp.value === 'delete') {
          annualReviewDeleteConfirmChecked.value = false
          annualReviewDeleteConfirmVisible.value = true
        } else {
          await executeAnnualReviewBatchUpdate()
        }
      } catch (error) {
        annualReviewAuthError.value = error?.response?.data?.message || '管理员验证失败'
      } finally {
        annualReviewAuthSubmitting.value = false
      }
    }

    async function executeAnnualReviewBatchDelete() {
      if (!annualReviewDeleteConfirmChecked.value) return
      try {
        const ids = annualReviewSelected.value.map(r => r.id)
        const res = await api.delete('/annual-review/rows', { data: { ids, confirmToken: annualReviewConfirmToken.value } })
        const data = res.data.data || {}
        ElMessage.success(`已删除 ${data.deleted || ids.length} 条记录，备份批次：${data.backupBatchId || '-'}`)
        annualReviewDeleteConfirmVisible.value = false
        annualReviewConfirmToken.value = ''
        annualReviewTable.value?.clearSelection()
        await loadAnnualReviewData()
      } catch (error) {
        ElMessage.error(error?.response?.data?.message || '删除失败')
      }
    }

    async function executeAnnualReviewBatchUpdate() {
      try {
        const ids = annualReviewSelected.value.map(r => r.id)
        const body = { ids, confirmToken: annualReviewConfirmToken.value }
        if (annualReviewBatchStatus.value) body.reviewStatus = annualReviewBatchStatus.value
        if (annualReviewBatchAction.value) body.reviewAction = annualReviewBatchAction.value
        if (annualReviewBatchRemark.value) body.remark = annualReviewBatchRemark.value
        const res = await api.put('/annual-review/rows', body)
        const data = res.data.data || {}
        ElMessage.success(`已修改 ${data.updated || ids.length} 条记录，备份批次：${data.backupBatchId || '-'}`)
        annualReviewBatchModifyVisible.value = false
        annualReviewConfirmToken.value = ''
        annualReviewTable.value?.clearSelection()
        await loadAnnualReviewData()
      } catch (error) {
        ElMessage.error(error?.response?.data?.message || '修改失败')
      }
    }

    function openAnnualReviewRemark(row) {
      annualReviewRemarkRow.value = row
      annualReviewRemarkText.value = row.remark || ''
      annualReviewRemarkVisible.value = true
    }

    async function saveAnnualReviewRemark() {
      try {
        const remark = annualReviewRemarkText.value.trim()
        if (!remark) { annualReviewRemarkVisible.value = false; return }
        await api.put('/annual-review/rows/' + annualReviewRemarkRow.value.id + '/remark', { remark })
        ElMessage.success('备注已保存')
        annualReviewRemarkVisible.value = false
        await loadAnnualReviewData()
      } catch (error) {
        ElMessage.error(error?.response?.data?.message || '保存失败')
      }
    }

    async function uploadAnnualReviewExcel(option) {
      try {
        annualReviewImporting.value = true
        const form = new FormData()
        form.append('file', option.file)
        const res = await api.post('/annual-review/import', form)
        const data = res.data.data || {}
        annualReviewSummary.value = {
          ...annualReviewSummary.value,
          total: data.total || 0,
          lastInserted: data.inserted || 0,
          lastUpdated: data.updated || 0,
          lastSkipped: data.skipped || 0
        }
        ElMessage.success(data.message || '年审台账导入完成')
        annualReviewPage.value = 1
        annualReviewFilter.value = 'all'
        await loadAnnualReviewData()
      } catch (error) {
        ElMessage.error(error?.response?.data?.message || error?.message || '年审台账导入失败')
      } finally {
        annualReviewImporting.value = false
      }
    }

    async function dedupAnnualReview() {
      try {
        await ElMessageBox.confirm('将删除年审数据报表中完全一致的重复记录，每种组合仅保留第一条。确认继续？', '重复信息删除', { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' })
        annualReviewDedupLoading.value = true
        const res = await api.post('/annual-review/dedup')
        ElMessage.success(res.data.data?.message || '重复信息删除完成')
        await loadAnnualReviewData()
      } catch (error) {
        if (error !== 'cancel') ElMessage.error(error?.response?.data?.message || '重复信息删除失败')
      } finally {
        annualReviewDedupLoading.value = false
      }
    }

    function downloadAnnualReview() {
      downloadBlob('/annual-review/export', '年审数据报表.xlsx')
    }

    async function loadOperatorPatents() {
      if (isDemoToken(token.value)) return
      const [listRes, summaryRes] = await Promise.all([
        api.get('/operator-patents', { params: { keyword: keyword.value } }),
        api.get('/operator-patents/summary')
      ])
      operatorPatents.value = listRes.data.data
      operatorPatentSummary.value = summaryRes.data.data
    }

    async function loadContracts() {
      if (isDemoToken(token.value)) return
      const [listRes, summaryRes] = await Promise.all([
        api.get('/contracts', { params: { keyword: keyword.value } }),
        api.get('/contracts/summary')
      ])
      contracts.value = listRes.data.data
      contractSummary.value = summaryRes.data.data
    }

    async function loadPapers() {
      if (isDemoToken(token.value)) return
      const [listRes, summaryRes] = await Promise.all([
        api.get('/papers', { params: { keyword: keyword.value } }),
        api.get('/papers/summary')
      ])
      papers.value = listRes.data.data
      paperSummary.value = summaryRes.data.data
    }

    async function loadTrademarks() {
      if (isDemoToken(token.value)) return
      const [listRes, summaryRes] = await Promise.all([
        api.get('/trademarks', { params: { keyword: keyword.value } }),
        api.get('/trademarks/summary')
      ])
      trademarks.value = listRes.data.data
      trademarkSummary.value = summaryRes.data.data
    }

    async function loadExcelStaging() {
      if (isDemoToken(token.value)) return
      if (!can('projects:sync')) return
      const [filesRes, logsRes] = await Promise.all([
        api.get('/excel-staging/files'),
        api.get('/excel-staging/logs')
      ])
      stagingFiles.value = filesRes.data.data
      syncLogs.value = logsRes.data.data
    }

    async function syncLatestExcel() {
      try {
        const res = await api.post('/excel-staging/sync-latest')
        ElMessage.success(res.data.data.message || `同步完成：新增 ${res.data.data.inserted || 0}，更新 ${res.data.data.updated || 0}，跳过 ${res.data.data.skipped || 0}`)
        dashboardPeriod.value = { ...dashboardPeriod.value, mode: 'all' }
        await refreshAll()
      } catch (error) {
        showExcelSyncError(error, '同步失败')
      }
    }

    async function downloadProjectReport() {
      const params = new URLSearchParams()
      if (keyword.value) params.set('keyword', keyword.value)
      if (projectType.value) params.set('projectType', projectType.value)
      Object.entries(dashboardPeriodParams(dashboardPeriod.value)).forEach(([key, value]) => {
        params.set(key, value)
      })
      await downloadBlob(`/projects/export?${params.toString()}`, `项目台账_${new Date().toISOString().slice(0, 10)}.xlsx`)
    }

    async function syncExcelFile(row) {
      try {
        const res = await api.post(`/excel-staging/sync/${row.id}`)
        ElMessage.success(`同步完成：新增 ${res.data.data.inserted || 0}，更新 ${res.data.data.updated || 0}，跳过 ${res.data.data.skipped || 0}`)
        dashboardPeriod.value = { ...dashboardPeriod.value, mode: 'all' }
        await refreshAll()
      } catch (error) {
        showExcelSyncError(error, '同步失败')
      }
    }

    async function downloadStagingFile(row) {
      if (!row?.id) return
      await downloadBlob(`/excel-staging/download/${row.id}`, row.file_name || row.fileName || '中转Excel文件.xlsx')
    }

    async function uploadStagingExcel(option) {
      try {
        const form = new FormData()
        form.append('file', option.file)
        const res = await api.post('/excel-staging/upload', form)
        ElMessage.success(`已上传到中转站：${res.data.data.fileName}`)
        await loadExcelStaging()
      } catch (error) {
        showExcelSyncError(error, '上传失败')
      }
    }

    async function uploadAndSyncStagingExcel(option) {
      await uploadAndSyncFile(option.file)
    }

    async function uploadAndSyncFile(file) {
      try {
        const form = new FormData()
        form.append('file', file)
        const uploadRes = await api.post('/excel-staging/upload', form)
        const uploaded = uploadRes.data.data || {}
        const syncRes = uploaded.id
          ? await api.post(`/excel-staging/sync/${uploaded.id}`)
          : await api.post('/excel-staging/sync-latest')
        lastExcelName.value = file.name
        ElMessage.success(`已上传并同步：${uploaded.fileName || file.name}，新增 ${syncRes.data.data.inserted || 0}，更新 ${syncRes.data.data.updated || 0}，跳过 ${syncRes.data.data.skipped || 0}`)
        dashboardPeriod.value = { ...dashboardPeriod.value, mode: 'all' }
        await refreshAll()
      } catch (error) {
        showExcelSyncError(error, '上传或同步失败')
      }
    }

    function showExcelSyncError(error, fallback) {
      const message = error?.response?.data?.message || error?.response?.data?.error || error?.message || fallback
      ElMessage.error(`${fallback}：${message}`)
    }

    function openHandleDb() {
      return Promise.resolve(null)
    }

    async function saveLastExcelHandle(handle) {
      return handle
    }

    async function getLastExcelHandle() {
      return null
    }

    async function ensureReadPermission(handle) {
      if (!handle) return false
      if (await handle.queryPermission({ mode: 'read' }) === 'granted') return true
      return await handle.requestPermission({ mode: 'read' }) === 'granted'
    }

    async function chooseLocalExcelAndSync() {
      if (!window.showOpenFilePicker) {
        ElMessage.warning('当前浏览器不支持直接选择本地 Excel，请更换新版 Chrome 或 Edge 后重试')
        return
      }
      const [handle] = await window.showOpenFilePicker({
        multiple: false,
        types: [{ description: 'Excel文件', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 'application/vnd.ms-excel': ['.xls'] } }]
      })
      const file = await handle.getFile()
      await uploadAndSyncFile(file)
    }

    async function syncLastLocalExcel() {
      if (!window.showOpenFilePicker) {
        ElMessage.warning('当前浏览器不支持直接选择本地 Excel，请更换新版 Chrome 或 Edge 后重试')
        return
      }
      ElMessage.warning('已取消浏览器缓存文件句柄，请重新选择本地 Excel 并上传同步')
    }

    function money(value) {
      return Number(value || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    }

    function amountOf(value) {
      return Number(value || 0)
    }

    function amountPercent(done, total) {
      const base = amountOf(total)
      if (!base) return 0
      return Math.max(0, Math.min(100, Math.round((amountOf(done) / base) * 100)))
    }

    function progressTagType(value) {
      const text = String(value || '')
      if (text.includes('完成') || text.includes('已')) return 'success'
      if (text.includes('暂停') || text.includes('终止')) return 'info'
      if (text.includes('补') || text.includes('逾期') || text.includes('异常')) return 'warning'
      return 'primary'
    }

    async function selectSummaryType(type) {
      activeSummaryType.value = type
      projectType.value = type
      await loadProjects()
    }

    async function clearSummaryType() {
      activeSummaryType.value = ''
      projectType.value = ''
      await loadProjects()
    }

    function openOverviewDrilldown(type) {
      overviewDrilldownType.value = overviewDrilldownType.value === type ? '' : type
    }

    async function toggleSummaryType(type) {
      if (activeSummaryType.value === type) {
        await clearSummaryType()
        return
      }
      await selectSummaryType(type)
    }

    function drilldownRows() {
      return filteredDrilldownRows.value
    }

    function openPeriodDialog() {
      Object.assign(dashboardPeriodDraft, cloneDashboardPeriod(dashboardPeriod.value))
      periodDialog.value = true
    }

    async function confirmDashboardPeriod() {
      dashboardPeriod.value = cloneDashboardPeriod(dashboardPeriodDraft)
      activeSummaryType.value = ''
      overviewDrilldownType.value = ''
      projectType.value = ''
      periodDialog.value = false
      await Promise.all([loadDashboard(), loadProjects()])
    }

    async function sendAiQuestion(question) {
      if (!canUseAi.value) {
        ElMessage.warning('仅系统管理员和运营主管可以使用AI')
        return
      }
      const text = String(question || aiQuestion.value || '').trim()
      if (!text || aiSending.value) return
      aiSending.value = true
      aiMessages.value.push({ role: 'user', text })
      aiQuestion.value = ''
      try {
        const res = await api.post('/ai/chat', {
          message: text,
          history: aiConversationHistory(aiMessages.value),
          ...aiPeriodPayload(dashboardPeriod.value)
        })
        const data = res.data?.data || {}
        aiMessages.value.push({ role: 'assistant', text: data.reply || '暂时没有生成回答。' })
        if (Array.isArray(data.suggestions)) {
          aiSuggestions.splice(0, aiSuggestions.length, ...data.suggestions)
        }
      } catch (error) {
        aiMessages.value.push({ role: 'assistant', text: 'AI 服务暂时不可用，请稍后再试。' })
      } finally {
        aiSending.value = false
      }
    }

    function barWidth(value, rows, field = 'value') {
      const max = Math.max(1, ...(rows || []).map(row => Number(row[field] || 0)))
      return `${Math.max(4, Number(value || 0) / max * 100)}%`
    }

    function reviewTagType(value) {
      if (value === '逾期暂停') return 'danger'
      if (value === '15天预警') return 'danger'
      if (value === '30天预警') return 'warning'
      return 'primary'
    }

    function reviewClass(value) {
      if (value === '逾期暂停') return 'danger'
      if (value === '15天预警') return 'urgent'
      if (value === '30天预警') return 'warning'
      return 'primary'
    }

    function daysLeftText(days) {
      const value = Number(days || 0)
      if (value < 0) return `已逾期 ${Math.abs(value)} 天`
      if (value === 0) return '今天到期'
      return `还有 ${value} 天`
    }

    async function loadCosts() {
      try {
        costs.value = (await api.get('/costs')).data.data
      } catch {
        costs.value = []
      }
    }

    async function loadFiles() {
      try {
        files.value = (await api.get('/files')).data.data
      } catch {
        files.value = []
      }
    }

    async function loadSystemUsers() {
      try {
        const [usersRes, rolesRes] = await Promise.all([
          api.get('/system/users', { params: { keyword: keyword.value } }),
          api.get('/system/roles')
        ])
        systemUsers.value = usersRes.data.data
        systemRoles.value = rolesRes.data.data
      } catch {
        systemUsers.value = []
        systemRoles.value = []
      }
    }

    async function loadSystemRoles() {
      const [rolesRes, permsRes] = await Promise.all([api.get('/system/roles'), api.get('/system/permissions')])
      systemRoles.value = rolesRes.data.data
      systemPermissions.value = permsRes.data.data
    }

    async function loadSystemPermissions() {
      systemPermissions.value = (await api.get('/system/permissions')).data.data
    }

    async function loadSystemLoginLogs() {
      if (isDemoToken(token.value)) return
      const res = await api.get('/system/login-logs', { params: { keyword: keyword.value } })
      if (res.data.code === 200) {
        systemLoginLogs.value = Array.isArray(res.data.data) ? res.data.data : (res.data.data.records || [])
        selectedLoginLogIds.value = []
      }
    }

    function onLoginLogSelectionChange(rows) {
      selectedLoginLogIds.value = rows.map(row => row.id).filter(Boolean)
    }

    async function deleteLoginLog(row) {
      if (!isSystemAdmin.value) {
        ElMessage.warning('仅系统管理员可以删除登录日志')
        return
      }
      try {
        await ElMessageBox.confirm(
          `确认删除账号“${row.username || '-'}”在 ${row.login_time || '-'} 的登录日志吗？删除后无法恢复。`,
          '删除登录日志',
          { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
        )
        const res = await api.delete(`/system/login-logs/${row.id}`)
        if (res.data.code !== 200) {
          ElMessage.error(res.data.message || '删除失败')
          return
        }
        ElMessage.success('登录日志已删除')
        await loadSystemLoginLogs()
      } catch (error) {
        if (error !== 'cancel' && error !== 'close') {
          ElMessage.error(error?.response?.data?.message || '删除失败')
        }
      }
    }

    async function batchDeleteLoginLogs() {
      if (!isSystemAdmin.value) {
        ElMessage.warning('仅系统管理员可以删除登录日志')
        return
      }
      const ids = selectedLoginLogIds.value
      if (!ids.length) {
        ElMessage.warning('请先选择需要删除的登录日志')
        return
      }
      try {
        await ElMessageBox.confirm(
          `确认永久删除选中的 ${ids.length} 条登录日志吗？此操作无法恢复。`,
          '批量删除登录日志',
          { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
        )
        const res = await api.post('/system/login-logs/batch-delete', { ids })
        if (res.data.code !== 200) {
          ElMessage.error(res.data.message || '批量删除失败')
          return
        }
        ElMessage.success(`已删除 ${res.data.data?.deleted || 0} 条登录日志`)
        await loadSystemLoginLogs()
      } catch (error) {
        if (error !== 'cancel' && error !== 'close') {
          ElMessage.error(error?.response?.data?.message || '批量删除失败')
        }
      }
    }

    function openUser(row) {
      const roleCodes = row
        ? String(row.role_codes || '').split(',').map(code => code.trim()).filter(Boolean)
        : ['sales_consultant']
      Object.assign(userForm, row
        ? { id: row.id, username: row.username, password: '', realName: row.real_name, phone: row.phone, email: row.email, roleCodes, status: row.status }
        : { id: '', username: '', password: '', realName: '', phone: '', email: '', roleCodes, status: 'enabled' })
      userDialog.value = true
    }

    async function saveUser() {
      if (userForm.id) await api.put(`/system/users/${userForm.id}`, userForm)
      else await api.post('/system/users', userForm)
      userDialog.value = false
      await loadSystemUsers()
    }

    async function toggleUserStatus(row) {
      try {
        const res = await api.put(`/system/users/${row.id}/toggle-status`)
        if (res.data.code === 200) {
          row.status = res.data.data?.status || (row.status === 'disabled' ? 'enabled' : 'disabled')
          ElMessage.success(row.status === 'disabled' ? '用户已禁用' : '用户已启用')
        } else {
          ElMessage.warning(res.data.message || '操作失败')
        }
      } catch (err) {
        ElMessage.error(err?.response?.data?.message || '操作失败')
      }
    }

    async function deleteUser(row) {
      if (!isSystemAdmin.value) {
        ElMessage.warning('仅系统管理员可以删除用户')
        return
      }
      try {
        await ElMessageBox.confirm(
          `确定要永久删除用户「${row.real_name || row.username}」吗？此操作不可恢复。`,
          '删除用户',
          { confirmButtonText: '确认删除', cancelButtonText: '取消', type: 'warning' }
        )
        const res = await api.delete(`/system/users/${row.id}`)
        if (res.data.code === 200) {
          ElMessage.success('用户已删除')
          await loadSystemUsers()
        } else {
          ElMessage.warning(res.data.message || '删除失败')
        }
      } catch (err) {
        if (err !== 'cancel' && err?.response?.data?.message) {
          ElMessage.error(err.response.data.message)
        }
      }
    }

    async function resetUserPassword(row) {
      try {
        const { value } = await ElMessageBox.prompt('请输入新密码', '重置密码', {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          inputType: 'password',
          inputValidator: (val) => val && val.length >= 6 ? true : '密码至少6位'
        })
        await api.put(`/system/users/${row.id}/password`, { password: value })
        ElMessage.success('密码已重置')
      } catch { /* user cancelled */ }
    }

    function openRole(row) {
      Object.assign(roleForm, row ? { id: row.id, roleCode: row.role_code, roleName: row.role_name, roleDesc: row.role_desc, status: row.status } : { id: '', roleCode: '', roleName: '', roleDesc: '', status: 'enabled' })
      roleDialog.value = true
    }

    async function saveRole() {
      if (roleForm.id) await api.put(`/system/roles/${roleForm.id}`, roleForm)
      else await api.post('/system/roles', roleForm)
      roleDialog.value = false
      await loadSystemRoles()
    }

    async function editRolePermissions(row) {
      roleForm.roleCode = row.role_code
      roleForm.roleName = row.role_name
      selectedRolePermissions.value = (await api.get(`/system/roles/${row.role_code}/permissions`)).data.data
      permissionDialog.value = true
    }

    async function saveRolePermissions() {
      await api.put(`/system/roles/${roleForm.roleCode}/permissions`, { permissions: selectedRolePermissions.value })
      permissionDialog.value = false
      await loadSystemRoles()
    }

    async function openProject(row, type) {
      Object.assign(projectForm, defaultProject(), row ? fromProject(row) : { projectType: type || projectType.value || '软著' })
      projectFiles.value = []
      projectDialog.value = true
      if (projectForm.id) await loadBusinessFiles('PROJECT', projectForm.id, projectFiles)
    }

    async function saveProject() {
      if (projectForm.id) {
        await api.put(`/projects/${projectForm.id}`, projectForm)
        projectDialog.value = false
      } else {
        const res = await api.post('/projects', projectForm)
        projectForm.id = res.data?.data?.id || ''
        ElMessage.success('已保存，可继续上传资料')
      }
      await refreshAll()
    }

    async function deleteProject(row) {
      await api.delete(`/projects/${row.id}`)
      await refreshAll()
    }

    async function openCert(row) {
      Object.assign(certForm, defaultCert(), row ? fromCert(row) : {})
      certFiles.value = []
      certDialog.value = true
      if (certForm.id) await loadBusinessFiles('CERT', certForm.id, certFiles)
    }

    async function saveCert() {
      certForm.certificationSubject = joinCertificationSubjects(certForm.certificationSubjects, certForm.otherCertificationSubject)
      if (certForm.id) {
        await api.put(`/certifications/${certForm.id}`, certForm)
        certDialog.value = false
      } else {
        const res = await api.post('/certifications', certForm)
        certForm.id = res.data?.data?.id || ''
        ElMessage.success('已保存，可继续上传资料')
      }
      await refreshAll()
    }

    async function deleteCert(row) {
      try {
        await ElMessageBox.confirm(
          `确定删除认证记录“${row.cert_no || row.certified_company || row.id}”吗？`,
          '删除确认',
          {
            confirmButtonText: '确认删除',
            cancelButtonText: '取消',
            type: 'warning'
          }
        )
      } catch {
        return
      }

      certForm.deletingId = row.id
      try {
        const response = await api.delete(`/certifications/${row.id}`)
        assertApiOk(response)
        certifications.value = certifications.value.filter(item => item.id !== row.id)
        ElMessage.success('认证记录已删除')
        await Promise.allSettled([loadCertifications(), loadDashboard()])
      } catch (error) {
        ElMessage.error(error?.response?.data?.message || error?.message || '删除失败，请稍后重试')
      } finally {
        certForm.deletingId = null
      }
    }

    async function openOperatorPatent(row) {
      Object.assign(operatorPatentForm, defaultOperatorPatent(), row ? fromOperatorPatent(row) : {})
      operatorPatentFiles.value = []
      operatorPatentDialog.value = true
      if (operatorPatentForm.id) await loadOperatorPatentFiles(operatorPatentForm.id)
    }

    async function saveOperatorPatent() {
      if (operatorPatentForm.id) {
        await api.put(`/operator-patents/${operatorPatentForm.id}`, operatorPatentForm)
        operatorPatentDialog.value = false
      }
      else {
        const res = await api.post('/operator-patents', operatorPatentForm)
        operatorPatentForm.id = res.data?.data?.id || ''
        operatorPatentForm.patentNo = res.data?.data?.patentNo || operatorPatentForm.patentNo
        ElMessage.success('已保存，可继续上传档案资料')
      }
      await refreshAll()
    }

    async function loadOperatorPatentFiles(id) {
      operatorPatentFiles.value = (await api.get(`/operator-patents/${id}/files`)).data.data
    }

    async function uploadOperatorPatentFile(option, category) {
      if (!operatorPatentForm.id) {
        ElMessage.warning(isIsoBrand ? '请先保存运营商专利信息' : '该专题已下线')
        return
      }
      const form = new FormData()
      form.append('file', option.file)
      form.append('fileCategory', category)
      await api.post(`/operator-patents/${operatorPatentForm.id}/files`, form)
      ElMessage.success('档案已上传')
      await loadOperatorPatentFiles(operatorPatentForm.id)
      await loadOperatorPatents()
    }

    async function uploadDisclosureFile(option) {
      await uploadOperatorPatentFile(option, '交底书')
    }

    async function uploadSearchReportFile(option) {
      await uploadOperatorPatentFile(option, '检索报告')
    }

    async function uploadOtherPatentFile(option) {
      await uploadOperatorPatentFile(option, '其他资料')
    }

    async function deleteOperatorPatentFile(file) {
      await api.delete(`/operator-patents/files/${file.id}`)
      await loadOperatorPatentFiles(operatorPatentForm.id)
      await loadOperatorPatents()
    }

    async function openFileUrl(url) {
      if (!url) return
      const path = apiDownloadPath(url)
      if (!path) {
        // 安全校验：仅允许同源或相对路径 URL，防止开放重定向攻击
        const resolved = /^https?:\/\//.test(url) ? url : `${appOrigin}${url}`
        if (!resolved.startsWith(appOrigin) && !resolved.startsWith('/icoa/') && !resolved.startsWith('./')) {
          ElMessage.warning('不允许打开外部链接')
          return
        }
        window.open(resolved, '_blank', 'noopener,noreferrer')
        return
      }
      const fallback = decodeURIComponent(String(url).split('/').pop()?.split('?')[0] || '附件下载')
      await downloadBlob(path, fallback)
    }

    async function deleteOperatorPatent(row) {
      await api.delete(`/operator-patents/${row.id}`)
      await refreshAll()
    }

    async function openContract(row) {
      Object.assign(contractForm, defaultContract(), row ? fromContract(row) : {})
      contractFiles.value = []
      contractDialog.value = true
      if (contractForm.id) await loadContractFiles(contractForm.id)
    }

    async function saveContract() {
      if (contractForm.id) {
        await api.put(`/contracts/${contractForm.id}`, contractForm)
        contractDialog.value = false
      } else {
        const res = await api.post('/contracts', contractForm)
        contractForm.id = res.data?.data?.id || ''
        contractForm.contractNo = res.data?.data?.contractNo || contractForm.contractNo
        ElMessage.success('已保存，可继续上传合同档案')
      }
      await loadContracts()
      await loadOpportunities()
    }

    async function deleteContract(row) {
      await api.delete(`/contracts/${row.id}`)
      await loadContracts()
    }

    async function loadContractFiles(id) {
      contractFiles.value = (await api.get(`/contracts/${id}/files`)).data.data
    }

    async function uploadContractFile(option, category) {
      if (!contractForm.id) {
        ElMessage.warning('请先保存合同信息，再上传档案资料')
        return
      }
      const form = new FormData()
      form.append('file', option.file)
      form.append('fileCategory', category)
      await api.post(`/contracts/${contractForm.id}/files`, form)
      ElMessage.success('合同档案已上传')
      await loadContractFiles(contractForm.id)
      await loadContracts()
    }

    const uploadContractScan = option => uploadContractFile(option, '合同扫描件')
    const uploadContractOrder = option => uploadContractFile(option, '订单报价单')
    const uploadContractInvoice = option => uploadContractFile(option, '发票资料')
    const uploadContractPayment = option => uploadContractFile(option, '回款凭证')
    const uploadContractAcceptance = option => uploadContractFile(option, '验收材料')
    const uploadContractOther = option => uploadContractFile(option, '其他资料')

    async function deleteContractFile(file) {
      await api.delete(`/contracts/files/${file.id}`)
      await loadContractFiles(contractForm.id)
      await loadContracts()
    }

    async function loadBusinessFiles(type, id, targetRef) {
      targetRef.value = (await api.get(`/business-files/${type}/${id}`)).data.data
    }

    async function uploadBusinessFile(option, type, id, targetRef, category) {
      if (!id) {
        ElMessage.warning('请先保存信息，再上传资料')
        return
      }
      const form = new FormData()
      form.append('file', option.file)
      form.append('fileCategory', category)
      await api.post(`/business-files/${type}/${id}`, form)
      ElMessage.success('资料已上传')
      await loadBusinessFiles(type, id, targetRef)
    }

    async function deleteBusinessFile(file, type, id, targetRef) {
      await api.delete(`/business-files/${file.id}`)
      await loadBusinessFiles(type, id, targetRef)
    }

    const uploadProjectApply = option => uploadBusinessFile(option, 'PROJECT', projectForm.id, projectFiles, '申请表')
    const uploadProjectSource = option => uploadBusinessFile(option, 'PROJECT', projectForm.id, projectFiles, '源代码')
    const uploadProjectManual = option => uploadBusinessFile(option, 'PROJECT', projectForm.id, projectFiles, '操作说明书')
    const uploadProjectDisclosure = option => uploadBusinessFile(option, 'PROJECT', projectForm.id, projectFiles, '交底书')
    const uploadProjectSearch = option => uploadBusinessFile(option, 'PROJECT', projectForm.id, projectFiles, '检索报告')
    const uploadProjectDelivery = option => uploadBusinessFile(option, 'PROJECT', projectForm.id, projectFiles, '交付资料')
    const uploadProjectAcceptance = option => uploadBusinessFile(option, 'PROJECT', projectForm.id, projectFiles, '验收资料')
    const uploadProjectOther = option => uploadBusinessFile(option, 'PROJECT', projectForm.id, projectFiles, '其他资料')
    const deleteProjectFile = file => deleteBusinessFile(file, 'PROJECT', projectForm.id, projectFiles)
    const uploadPaperDraft = option => uploadBusinessFile(option, 'PAPER', paperForm.id, paperFiles, '论文稿件')
    const uploadPaperAcceptance = option => uploadBusinessFile(option, 'PAPER', paperForm.id, paperFiles, '录用通知')
    const uploadPaperPublication = option => uploadBusinessFile(option, 'PAPER', paperForm.id, paperFiles, '版面证明')
    const uploadPaperIndex = option => uploadBusinessFile(option, 'PAPER', paperForm.id, paperFiles, '检索证明')
    const uploadPaperOther = option => uploadBusinessFile(option, 'PAPER', paperForm.id, paperFiles, '其他资料')
    const deletePaperFile = file => deleteBusinessFile(file, 'PAPER', paperForm.id, paperFiles)
    const uploadCertOrder = option => uploadBusinessFile(option, 'CERT', certForm.id, certFiles, '合同/订单')
    const uploadCertApply = option => uploadBusinessFile(option, 'CERT', certForm.id, certFiles, '认证申请资料')
    const uploadCertPlan = option => uploadBusinessFile(option, 'CERT', certForm.id, certFiles, '审核计划')
    const uploadCertCertificate = option => uploadBusinessFile(option, 'CERT', certForm.id, certFiles, '证书')
    const uploadCertReview = option => uploadBusinessFile(option, 'CERT', certForm.id, certFiles, '年审资料')
    const uploadCertRectification = option => uploadBusinessFile(option, 'CERT', certForm.id, certFiles, '整改资料')
    const uploadCertOther = option => uploadBusinessFile(option, 'CERT', certForm.id, certFiles, '其他资料')
    const deleteCertFile = file => deleteBusinessFile(file, 'CERT', certForm.id, certFiles)
    const uploadTrademarkEntrust = option => uploadBusinessFile(option, 'TRADEMARK', trademarkForm.id, trademarkFiles, '委托资料')
    const uploadTrademarkLicense = option => uploadBusinessFile(option, 'TRADEMARK', trademarkForm.id, trademarkFiles, '营业执照')
    const uploadTrademarkPattern = option => uploadBusinessFile(option, 'TRADEMARK', trademarkForm.id, trademarkFiles, '商标图样')
    const uploadTrademarkReceipt = option => uploadBusinessFile(option, 'TRADEMARK', trademarkForm.id, trademarkFiles, '申请回执')
    const uploadTrademarkAcceptance = option => uploadBusinessFile(option, 'TRADEMARK', trademarkForm.id, trademarkFiles, '受理通知')
    const uploadTrademarkCertificate = option => uploadBusinessFile(option, 'TRADEMARK', trademarkForm.id, trademarkFiles, '证书/完成文件')
    const uploadTrademarkOther = option => uploadBusinessFile(option, 'TRADEMARK', trademarkForm.id, trademarkFiles, '其他资料')
    const deleteTrademarkFile = file => deleteBusinessFile(file, 'TRADEMARK', trademarkForm.id, trademarkFiles)

    async function openPaper(row) {
      Object.assign(paperForm, defaultPaper(), row ? fromPaper(row) : {})
      paperFiles.value = []
      paperDialog.value = true
      if (paperForm.id) await loadBusinessFiles('PAPER', paperForm.id, paperFiles)
    }

    async function savePaper() {
      if (paperForm.id) {
        await api.put(`/papers/${paperForm.id}`, paperForm)
        paperDialog.value = false
      } else {
        const res = await api.post('/papers', paperForm)
        paperForm.id = res.data?.data?.id || ''
        ElMessage.success('已保存，可继续上传资料')
      }
      await refreshAll()
    }

    async function deletePaper(row) {
      await api.delete(`/papers/${row.id}`)
      await refreshAll()
    }

    async function openTrademark(row) {
      Object.assign(trademarkForm, defaultTrademark(), row ? fromTrademark(row) : {})
      trademarkFiles.value = []
      trademarkDialog.value = true
      if (trademarkForm.id) await loadBusinessFiles('TRADEMARK', trademarkForm.id, trademarkFiles)
    }

    async function saveTrademark() {
      if (trademarkForm.id) {
        await api.put(`/trademarks/${trademarkForm.id}`, trademarkForm)
        trademarkDialog.value = false
      } else {
        const res = await api.post('/trademarks', trademarkForm)
        trademarkForm.id = res.data?.data?.id || ''
        trademarkForm.trademarkNo = res.data?.data?.trademarkNo || trademarkForm.trademarkNo
        trademarkForm.projectId = res.data?.data?.projectId || trademarkForm.projectId
        ElMessage.success('已保存，可继续上传商标资料')
      }
      await refreshAll()
    }

    async function deleteTrademark(row) {
      await api.delete(`/trademarks/${row.id}`)
      await refreshAll()
    }

    async function saveCost() {
      await api.post('/costs', costForm)
      Object.assign(costForm, { projectId: '', costType: '官费', amount: 0, paymentStatus: '未付款', invoiceStatus: '未开票' })
      costDialog.value = false
      await refreshAll()
    }

    async function uploadFile(option) {
      const form = new FormData()
      form.append('file', option.file)
      if (option.data.projectId) form.append('projectId', option.data.projectId)
      await api.post('/files/upload', form)
      await loadFiles()
    }

    async function importExcel(option) {
      await uploadAndSyncFile(option.file)
    }

    function openMobilePage(page) {
      if (page === 'mobileAi' && !canUseAi.value) {
        ElMessage.warning('仅系统管理员和运营主管可以使用AI')
        return
      }
      const rootPages = mobileRootPages.value
      if (rootPages.includes(page)) {
        mobileHistory.value = []
        keyword.value = ''
        const fromIndex = rootPages.indexOf(active.value)
        const toIndex = rootPages.indexOf(page)
        if (fromIndex >= 0 && fromIndex !== toIndex) beginMobileSlide(toIndex > fromIndex ? 'left' : 'right')
        selectMenu(page)
        return
      }
      if (page !== active.value) mobileHistory.value.push(active.value)
      keyword.value = ''
      selectMenu(page)
    }

    function beginMobileSlide(direction) {
      mobileSlideDirection.value = direction
      if (mobileSlideTimer) clearTimeout(mobileSlideTimer)
      mobileSlideTimer = setTimeout(() => {
        mobileSlideDirection.value = ''
      }, 240)
    }

    function onMobileTouchStart(event) {
      if (window.innerWidth > 760 || !mobileRootPages.value.includes(active.value) || event.touches.length !== 1) return
      mobileTouchStartX = event.touches[0].clientX
      mobileTouchStartY = event.touches[0].clientY
      mobileTouchLocked = false
    }

    function onMobileTouchMove(event) {
      if (!mobileTouchStartX || event.touches.length !== 1) return
      const distanceX = event.touches[0].clientX - mobileTouchStartX
      const distanceY = event.touches[0].clientY - mobileTouchStartY
      if (Math.abs(distanceY) > Math.abs(distanceX) + 8) mobileTouchLocked = true
    }

    function onMobileTouchEnd(event) {
      const rootPages = mobileRootPages.value
      if (!mobileTouchStartX || mobileTouchLocked || !rootPages.includes(active.value)) {
        mobileTouchStartX = 0
        mobileTouchStartY = 0
        return
      }
      const touch = event.changedTouches[0]
      const distanceX = touch.clientX - mobileTouchStartX
      const distanceY = touch.clientY - mobileTouchStartY
      mobileTouchStartX = 0
      mobileTouchStartY = 0
      if (Math.abs(distanceX) < 56 || Math.abs(distanceX) <= Math.abs(distanceY) * 1.15) return
      const currentIndex = rootPages.indexOf(active.value)
      const nextIndex = distanceX < 0 ? currentIndex + 1 : currentIndex - 1
      if (nextIndex < 0 || nextIndex >= rootPages.length) return
      openMobilePage(rootPages[nextIndex])
    }

    function closeTopDialog() {
      const dialogs = [opportunityDialog, announcementDialog, permissionDialog, roleDialog, userDialog, paperDialog, trademarkDialog, contractDialog, operatorPatentDialog, certDialog, projectDialog, periodDialog, costDialog]
      const visible = dialogs.find(dialog => dialog.value)
      if (!visible) return false
      visible.value = false
      return true
    }

    function goMobileBack() {
      if (closeTopDialog()) return
      const previous = mobileHistory.value.pop() || 'dashboard'
      keyword.value = ''
      selectMenu(previous)
    }

    function appDownloadUrl(file) {
      return `${appOrigin}/icoa/download/${file}`
    }

    async function loadUnreadNotifications(showPopup = false) {
      if (!token.value || isDemoToken(token.value)) return
      try {
        const res = await api.get('/notifications/unread')
        if (res.data.code !== 200) return
        unreadNotifications.value = res.data.data || []
        if (showPopup || !notificationDialog.value) showNextNotification()
      } catch {
        // Notification polling should not interrupt ordinary work.
      }
    }

    function showNextNotification() {
      if (notificationDialog.value || !unreadNotifications.value.length) return
      const next = unreadNotifications.value.find(item => item.type === 'global_popup')
        || unreadNotifications.value.find(item => item.type === 'sales_daily_missing')
        || unreadNotifications.value[0]
      if (!next) return
      activeNotification.value = next
      notificationDialog.value = true
    }

    function isGlobalPopupNotification(notification = activeNotification.value) {
      return notification?.type === 'global_popup'
    }

    async function markNotificationRead(notification = activeNotification.value) {
      if (!notification?.id || isDemoToken(token.value)) return
      try {
        await api.post(`/notifications/${notification.id}/read`)
      } catch {
        // Best effort; the next poll can retry if the mark-read request fails.
      }
      unreadNotifications.value = unreadNotifications.value.filter(item => item.id !== notification.id)
    }

    async function closeNotificationPopup() {
      const current = activeNotification.value
      await markNotificationRead(current)
      notificationDialog.value = false
      activeNotification.value = null
      showNextNotification()
    }

    async function goNotificationTarget() {
      const current = activeNotification.value
      await markNotificationRead(current)
      notificationDialog.value = false
      activeNotification.value = null
      if (current?.type === 'sales_daily_missing') {
        const date = current.bizDate || formatIsoDate(new Date())
        const todayStart = startOfMondayWeek(new Date())
        const targetStart = startOfMondayWeek(new Date(`${date}T00:00:00`))
        workWeekOffset.value = Math.round((targetStart - todayStart) / 604800000)
        reportCenterTab.value = 'work'
        active.value = 'operationTracking'
        await loadWorkDailyRows()
      } else if (current?.targetUrl) {
        const target = String(current.targetUrl || '')
        if (target.startsWith('/')) {
          const targetPage = target.split('?')[0].replace(/^\//, '')
          if (targetPage) active.value = targetPage
        } else if (/^https?:\/\//.test(target)) {
          window.open(target, '_blank')
        }
      }
      showNextNotification()
    }

    async function enableNotifications() {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications')
        const status = await LocalNotifications.requestPermissions()
        if (status.display !== 'granted') {
          ElMessage.warning('请在系统设置中允许通知')
          return
        }
      } catch {
        // Browsers keep in-app reminders available without a native permission prompt.
      }
      notificationsEnabled.value = true
      localStorage.setItem('icoa_alerts', 'enabled')
      await scheduleRiskNotifications(true)
      ElMessage.success('风险提醒已开启')
    }

    async function scheduleRiskNotifications(force = false) {
      if (!notificationsEnabled.value || !import.meta.env.VITE_API_BASE) return
      const scheduleDate = new Date().toISOString().slice(0, 10)
      if (!force && localStorage.getItem('icoa_alert_schedule_date') === scheduleDate) return
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications')
        await LocalNotifications.cancel({ notifications: [{ id: 1 }, { id: 2 }, { id: 3 }] })
        const notifications = []
        if (mobileReviewAlerts.value.length) notifications.push({ id: 1, title: '认证年审提醒', body: `${mobileReviewAlerts.value.length} 项认证需在 60 天内处理`, schedule: { at: new Date(Date.now() + 5000) } })
        if (Number(dashboard.value.unpaidAmount || 0) > 0) notifications.push({ id: 2, title: '未回款事项', body: `当前未回款 ${money(dashboard.value.unpaidAmount)} 元`, schedule: { at: new Date(Date.now() + 8000) } })
        if (notifications.length) {
          await LocalNotifications.schedule({ notifications })
          localStorage.setItem('icoa_alert_schedule_date', scheduleDate)
        }
      } catch {
        // Native scheduling is optional; risk cards remain visible in the workspace.
      }
    }

    async function shareOverview() {
      const text = `运营管理平台 ${dashboardPeriodText.value}\n项目 ${dashboard.value.projectTotal || 0} 项\n已回款 ${money(dashboard.value.paymentAmount)} 元\n未回款 ${money(dashboard.value.unpaidAmount)} 元`
      try {
        const { Share } = await import('@capacitor/share')
        await Share.share({ title: '运营概览', text })
      } catch {
        if (navigator.share) await navigator.share({ title: '运营概览', text })
        else {
          await navigator.clipboard.writeText(text)
          ElMessage.success('运营概览已复制')
        }
      }
    }

    function callPhone(phone) {
      if (phone) window.location.href = `tel:${phone}`
    }

    function updateLoginTime() {
      const now = new Date()
      const pad = n => String(n).padStart(2, '0')
      dashboardNow.value = now
      loginTimeText.value = `${now.getFullYear()}年${pad(now.getMonth() + 1)}月${pad(now.getDate())}日 ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
    }

    onMounted(() => {
      updateLoginTime()
      setInterval(updateLoginTime, 1000)
      setInterval(() => {
        if (token.value) loadDashboardWeather()
      }, 30 * 60 * 1000)
      setInterval(() => {
        if (token.value) loadUnreadNotifications(false)
      }, 60 * 1000)
      if (token.value) {
        refreshAll()
        loadUnreadNotifications(true)
      }
      if (import.meta.env.VITE_API_BASE) {
        checkBiometryAvailability()
        import('@capacitor/status-bar').then(({ StatusBar, Style }) => {
          StatusBar.setBackgroundColor({ color: '#0f4bd8' })
          StatusBar.setStyle({ style: Style.Light })
        }).catch(() => {})
      import('@capacitor/app').then(({ App }) => {
        App.addListener('backButton', () => {
          if (closeTopDialog()) return
          if (!mobileRootPages.value.includes(active.value)) goMobileBack()
          else if (active.value !== 'dashboard') openMobilePage('dashboard')
          else App.exitApp()
        })
      }).catch(() => {})
      } else if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations()
          .then(registrations => Promise.all(registrations.map(registration => registration.unregister())))
          .catch(() => {})
        if ('caches' in window) {
          caches.keys()
            .then(keys => Promise.all(keys.map(key => caches.delete(key))))
            .catch(() => {})
        }
      }
    })

    return { token, user, userRoleCodes, hasRole, permissions, can, isRetiredPage, canUseAi, active, appLogo, appBrand, appCompany, appWebsite, appPlatformTitle, appPlatformEn, loginSupportQr, aiAssistantIcon, appVersions, appDownloadUrl, showMobileGuide, guidePage, finishGuide, nextGuide, biometricEnabled, biometricAvailable, biometricLogin, enableBiometricLogin, disableBiometricLogin, mobilePageTitle, mobileCanBack, mobileSlideDirection, mobileTrendBars, mobileContractFilter, filteredMobileContracts, notificationsEnabled, unreadNotifications, activeNotification, notificationDialog, isGlobalPopupNotification, closeNotificationPopup, goNotificationTarget, mobileReviewAlerts, unpaidProjects, dashboardPeriod, dashboardPeriodDraft, dashboardYears, quarterOptions, monthOptions, dashboardPeriodText, periodDialog, summaryFilters, activeSummaryType, overviewDrilldownType, overviewDrilldownTitle, overviewSubjectRows, overviewDetailRows, categoryChartMax, categoryChartScale, filteredSummaryCards, desktopSummaryCards, useUnifiedProjectChart, unifiedProjectChartRows, projectOverviewTotal, projectOverviewActiveTypes, projectOverviewDonutStyle, activeSummaryChartRows, desktopPatentRows, filteredDrilldownRows, dashboardClockInfo, dashboardWeather, aiOpen, assistantVisible, aiQuestion, aiSending, aiMessages, aiSuggestions, reportMode, aiReportDraftVisible, reportScope, reportDraftSections, reportCenterTab, workReportVisible, reportDataSources, weekDays, workDailyRows, workDailySaved, workWeekLabel, workDayMetas, callRate, changeWorkWeek, resetWorkWeek, selectedWorkReportOwnerId, workReportOwnerOptions, changeWorkReportOwner, selectedReportOwner, currentSavedWorkReport, isSalesConsultant, canManageOperationReports, canMaintainSalesDaily, canSendSalesDailyReminder, canViewOperationReportTabs, salesDailyDate, salesDailyLoading, salesDailyData, salesDailyStatusFilter, salesDailyViewTab, selectedSalesDailyRow, salesDailyRows, salesDailySummaryCards, salesDailyContext, salesDailyAiVisible, salesDailyAiSummary, salesDailyReminderDialog, salesDailyReminderTarget, salesDailyReminderRemark, salesDailyReminderSending, openSalesDailyReminder, sendSalesDailyReminder, loadSalesDailyDashboard, selectSalesDailyRow, editSalesDailyRow, createSalesDailyForMissing, deleteSalesDailyRow, generateSalesDailyAiSummary, exportSalesDaily, operationReportTitle, weeklyStats, monthlyStats, weeklyOperationStatsData, monthlyOperationStatsData, staffWorkWeeklies, weeklyReportSections, monthlyReportSections, opportunityStageReportRows, opportunityReportRows, operatorPatentCarrierRows, workReportSections, activeGeneratedTitle, generateWeeklyReport, generateMonthlyReport, generateWorkReport, loadWeeklyOperationStats, loadMonthlyOperationStats, loadStaffWorkWeeklies, addWorkDailyRow, removeWorkDailyRow, saveWorkDailyRows, saveGeneratedReport, previewGeneratedReport, exportGeneratedReport, exportSavedReport, onDraftEdit, reports, filteredReports, reportArchiveRows, reportViewDialog, reportEditDialog, selectedReport, reportEditForm, knowledgeKeyword, knowledgeCategories, knowledgeCategory, knowledgeFiles, filteredKnowledgeFiles, knowledgeUploadDialog, knowledgePreviewDialog, selectedKnowledgeFile, knowledgeUploadFile, knowledgeUploadForm, isSystemAdmin, canManageAnnouncements, canManageGlobalPopups, isSalesConsultant, announcements, announcementDialog, announcementDetailDialog, announcementForm, selectedAnnouncement, publishedAnnouncements, dashboardAnnouncementRows, openAnnouncement, saveAnnouncement, deleteAnnouncement, viewAnnouncement, globalPopups, globalPopupDialog, globalPopupReceiptDialog, globalPopupForm, selectedGlobalPopup, globalPopupReceipts, globalPopupTargets, loadGlobalPopupTargets, openGlobalPopup, saveGlobalPopup, publishGlobalPopup, stopGlobalPopup, deleteGlobalPopup, viewGlobalPopupReceipts, crmCustomerKeyword, privateCustomers, publicCustomers, crmPrivateCreatedRange, crmPrivateMarkerColor, crmPrivateCommunicationStatus, crmPrivateReleaseRange, crmPrivateReleaseDue, crmPrivateFilterStats, crmPrivateFilterSummary, setCrmPrivateReleaseDue, resetCrmPrivateFilters, crmCustomerDialog, crmCustomerPool, crmCustomerForm, crmCustomerReadOnly, canManageCrmCustomer, crmCanAppendCommunication, crmCanSaveCustomer, crmCommunicationRecords, crmPublicCustomerDetail, crmPublicCommunicationContent, crmClaimDialog, crmClaimTarget, crmClaimReason, crmMarkerColorOptions, crmCommunicationStatusOptions, crmServiceInterestOptions, crmCommunicationMethodOptions, crmRegionOptions, crmRegionCascaderProps, crmReleaseDialog, crmReleaseTarget, crmReleaseForm, crmPublicFilterServiceInterest, crmPublicFilterCustomerLevel, crmPublicFilterPublicDaysMin, crmPublicFilterPublicDaysMax, crmPublicFilterPrevOwner, crmPublicViewMode, crmTodayClaimCount, crmDailyClaimMax, crmTimeoutWarnings, crmTimeoutWarningVisible, crmAssignDialog, crmAssignTarget, crmAssignForm, crmAssignUserOptions, crmPrivateFieldDialog, crmPrivateFieldTarget, crmPrivateFieldForm, crmOpportunityStageOptions, loadTimeoutWarnings, acknowledgeTimeoutWarning, openAssignCrmCustomer, confirmAssignCrmCustomer, openPrivateFieldEdit, savePrivateFields, crmDeleteDialog, crmDeleteTarget, crmDeleteAuthForm, crmDeleteError, crmDeleteSubmitting, openCrmDelete, executeCrmDelete, crmImportDialog, crmImportLoading, crmImportBatch, crmImportBatches, crmImportStrategy, crmTyyCustomers, crmTyyKeyword, crmTyyFilterServiceInterest, crmTyyFilterCustomerLevel, crmTyyFilterPrevOwner, crmTyyFilterPublicSourceStart, crmTyyFilterPublicSourceEnd, crmTyyFilterCreatedStart, crmTyyFilterCreatedEnd, crmTyyFilterPublicDays, crmTyyFilterPhoneState, crmTyyFilterSource, crmTyySortBy, crmTyyMoreFilters, crmTyyPage, crmTyyPageSize, crmTyyTotal, crmTyyLoading, crmTyyLevelTiles, crmTyyTodayClaimCount, crmTyyDailyClaimMax, crmTyyPublicCustomerDetail, crmTyyCommunicationContent, crmTyyCommunicationRecords, crmTyyClaimDialog, crmTyyClaimTarget, loadTyyCustomers, setTyyLevelFilter, resetTyyFilters, handleTyyPageChange, handleTyyPageSizeChange, claimTyyCustomer, confirmClaimTyyCustomer, openTyyCustomerDetail, closeTyyCustomerDetail, submitTyyCommunicationRecord, uploadTyyExcel, crmCustomerStats, crmTodayFollowRows, crmHighIntentRows, crmOverdueReleaseRows, loadCrmCustomers, loadCrmAll, openCrmCustomer, openPublicCrmCustomerDetail, closePublicCrmCustomerDetail, submitPublicCommunicationRecord, saveCrmCustomer, addCrmCommunicationRecord, removeCrmCommunicationRecord, claimCrmCustomer, confirmClaimCrmCustomer, openReleaseCrmCustomer, releaseCrmCustomer, autoReleaseOverdueCustomers, openCrmImport, downloadCrmImportTemplate, previewCrmImport, viewCrmImportBatch, confirmCrmImport, opportunityKeyword, opportunityStageFilter, opportunityView, opportunityDialog, opportunityStages, opportunities, opportunityForm, opportunityStats, opportunityFunnel, opportunityQuoteRows, opportunityNegotiationRows, filteredOpportunities, waitingOpportunities, dashboardOpportunityRows, latestOpportunityRecord, openOpportunity, saveOpportunity, addOpportunityRecord, removeOpportunityRecord, archiveOpportunity, returnOpportunityToPublic, convertOpportunity, convertOpportunityToContract, deleteOpportunity, handleOpportunityAttachmentChange, downloadOpportunityAttachments, removeOpportunityAttachment, persistLocalRows, projectType, projectTypes, certificationSubjectOptions, splitCertificationSubjects, loading, loginForm, loginTimeText, dashboard, projects, projectSummary, certifications, annualReviewSummary, annualReviewRows, annualReviewTotal, annualReviewPage, annualReviewPageSize, annualReviewFilter, annualReviewKeyword, annualReviewBodyFilter, annualReviewBodyList, annualReviewSelected, annualReviewTable, annualReviewRemarkVisible, annualReviewRemarkRow, annualReviewRemarkText, annualReviewBatchModifyVisible, annualReviewBatchStatus, annualReviewBatchAction, annualReviewBatchRemark, annualReviewAuthVisible, annualReviewAuthForm, annualReviewAuthSubmitting, annualReviewAuthError, annualReviewPendingOp, annualReviewDeleteConfirmVisible, annualReviewDeleteConfirmChecked, annualReviewDedupLoading, annualReviewStats, annualReviewImportSummary, annualReviewFilterLabel, annualReviewPages, annualReviewImporting, canDownloadAnnualReview, uploadAnnualReviewExcel, loadAnnualReviewData, dedupAnnualReview, downloadAnnualReview, applyAnnualReviewFilter, applyBodyFilter, onAnnualReviewSelect, cellBg, batchDeleteAnnualReviewRows, openBatchModify, saveBatchModify, submitAnnualReviewAuth, executeAnnualReviewBatchDelete, openAnnualReviewRemark, saveAnnualReviewRemark, operatorPatents, operatorPatentSummary, operatorPatentFiles, trademarks, trademarkSummary, trademarkFiles, contracts, contractSummary, contractFiles, papers, paperSummary, projectFiles, paperFiles, certFiles, stagingFiles, syncLogs, showSyncLogs, costs, files, systemUsers, systemRoles, systemPermissions, systemLoginLogs, selectedRolePermissions, keyword,
      selectedLoginLogIds, onLoginLogSelectionChange, deleteLoginLog, batchDeleteLoginLogs,
      // 批量操作 + 管理员验证
      authModalVisible, authForm, authSubmitting, authErrorMsg, authConfirmToken, authOperationDesc,
      deleteConfirmVisible, deleteConfirmChecked, batchSelectedIds, batchSelectedReports,
      handleBatchDelete, handleBatchUpdate, submitAuth, executeBatchDelete, cancelAuth, cancelDeleteConfirm, onBatchSelect,
      // 数据备份专区
      dataBackupList, dataBackupLoading, dataBackupKeyword, dataBackupDateRange, dataBackupReason, dataBackupExpandedRows, dataBackupStats,
      restoreAuthVisible, restoreAuthForm, purgeAuthVisible, purgeConfirmVisible, purgeConfirmChecked, purgeTargetBatchId,
      dataViewVisible, viewingBackupData,
      loadDataBackup, loadBackupDetail, viewBackupData, openRestoreAuth, submitRestore, openPurgeAuth, submitPurgeAuth, executePurge, formatBackupSize, lastExcelName, projectDialog, certDialog, operatorPatentDialog, trademarkDialog, contractDialog, paperDialog, costDialog, userDialog, roleDialog, permissionDialog, projectForm, certForm, operatorPatentForm, trademarkForm, contractForm, paperForm, costForm, userForm, roleForm, projectOptions, login, logout, selectMenu, openMobilePage, goMobileBack, onMobileTouchStart, onMobileTouchMove, onMobileTouchEnd, enableNotifications, shareOverview, callPhone, refreshAll, loadOpportunities, loadProjects, loadCertifications, loadOperatorPatents, loadTrademarks, loadContracts, loadPapers, loadExcelStaging, loadSystemUsers, loadSystemRoles, loadSystemPermissions, loadSystemLoginLogs, openPeriodDialog, confirmDashboardPeriod, sendAiQuestion, generateAiReportDraft, saveReportDraft, submitReport, viewReport, editReport, saveReportEdit, deleteReport, previewCurrentReport, openKnowledgeUpload, handleKnowledgeFileChange, saveKnowledgeUpload, previewKnowledge, downloadKnowledge, canDeleteKnowledge, deleteKnowledge, changeDashboardPeriod, syncLatestExcel, syncExcelFile, downloadProjectReport, downloadStagingFile, uploadStagingExcel, uploadAndSyncStagingExcel, chooseLocalExcelAndSync, syncLastLocalExcel, money, amountOf, amountPercent, progressTagType, selectSummaryType, clearSummaryType, openOverviewDrilldown, toggleSummaryType, drilldownRows, barWidth, reviewTagType, reviewClass, daysLeftText, openProject, saveProject, deleteProject, openCert, saveCert, deleteCert, openOperatorPatent, saveOperatorPatent, deleteOperatorPatent, loadOperatorPatentFiles, uploadOperatorPatentFile, uploadDisclosureFile, uploadSearchReportFile, uploadOtherPatentFile, deleteOperatorPatentFile, openTrademark, saveTrademark, deleteTrademark, uploadTrademarkEntrust, uploadTrademarkLicense, uploadTrademarkPattern, uploadTrademarkReceipt, uploadTrademarkAcceptance, uploadTrademarkCertificate, uploadTrademarkOther, deleteTrademarkFile, openContract, saveContract, deleteContract, loadContractFiles, uploadContractScan, uploadContractOrder, uploadContractInvoice, uploadContractPayment, uploadContractAcceptance, uploadContractOther, deleteContractFile, loadBusinessFiles, uploadProjectApply, uploadProjectSource, uploadProjectManual, uploadProjectDisclosure, uploadProjectSearch, uploadProjectDelivery, uploadProjectAcceptance, uploadProjectOther, deleteProjectFile, uploadPaperDraft, uploadPaperPublication, uploadPaperIndex, uploadPaperOther, deletePaperFile, uploadCertOrder, uploadPaperAcceptance, uploadPaperPublication, uploadPaperIndex, uploadPaperOther, deletePaperFile, uploadCertOrder, uploadCertApply, uploadCertPlan, uploadCertCertificate, uploadCertReview, uploadCertRectification, uploadCertOther, deleteCertFile, openFileUrl, openPaper, savePaper, deletePaper, saveCost, uploadFile, importExcel, openUser, saveUser, toggleUserStatus, deleteUser, resetUserPassword, openRole, saveRole, editRolePermissions, saveRolePermissions }
  },
  template: appTemplate
}

function defaultProject() {
  return { id: '', excelSeq: '', sourceOpportunityId: '', projectName: '', projectType: '软著', customerName: '', businessTime: '', orderTime: '', projectAmount: 0, purchaseUnit: '', purchaseAmount: 0, netSalesAmount: 0, paymentTime: '', paymentAmount: 0, unpaidAmount: 0, companyName: '', departmentName: '', ownerName: '', status: '进行中', currentStage: '', priority: '中', startDate: '', plannedFinishDate: '', actualFinishDate: '', latestProgress: '', riskNote: '', remark: '' }
}

function loadLocalRows(key, fallback) {
  try {
    const rows = JSON.parse(localStorage.getItem(key) || '[]')
    return Array.isArray(rows) && rows.length ? rows : fallback
  } catch {
    return fallback
  }
}

function loadLocalObject(key, fallback = {}) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : fallback
  } catch {
    return fallback
  }
}


function defaultAnnouncement() {
  return { title: '', scope: '全员', publisher: '运营部', publishDate: new Date().toISOString().slice(0, 10), expireDate: '', status: '草稿', pinned: false, summary: '' }
}

function defaultGlobalPopup() {
  const now = new Date()
  now.setSeconds(0, 0)
  return {
    id: '',
    title: '',
    content: '',
    level: '普通',
    receiveScope: '全员',
    targetType: 'all',
    targetRoleCodes: [],
    targetDepartmentNames: [],
    targetUserIds: [],
    repeatMode: 'once',
    contentFormat: 'text',
    status: '草稿',
    effectiveAt: now.toISOString().slice(0, 16).replace('T', ' '),
    expireAt: '',
    requireConfirm: true,
    targetUrl: '',
    attachmentName: '',
    attachmentUrl: '',
    attachmentType: ''
  }
}

function defaultOpportunity() {
  return { id: '', code: '', crmCustomerId: '', sourceCustomerPool: '', convertedProjectId: '', convertedContractId: '', customer: '', contact: '', phone: '', type: '认证', title: '', source: '官网咨询', resultStatus: '跟进中', amount: 0, certificationCompany: '', certificationScope: '', hasCnas: '带CNAS', initialAuditQuote: 0, annualAuditQuote: 0, confirmedInitialAuditPrice: 0, confirmedAnnualAuditPrice: 0, initialQuote: 0, finalQuote: 0, purchaseCompany: '', settlementPrice: 0, netSalesAmount: 0, owner: '', createdAt: new Date().toISOString().slice(0, 10), archiveDate: '', archiveNote: '', quoteRecords: [], contractRecords: [], implementationRecords: [], customerProfile: null, attachments: [] }
}

function defaultCrmCustomer() {
  return { id: '', customerCode: '', customerName: '', creditCode: '', contactName: '', contactPhone: '', wechat: '', address: '', region: '', regionPath: [], industry: '', source: '电话营销', serviceInterest: [], tags: '', customerLevel: 'B', communicationStatus: '第一次沟通', status: '新客户', dealStatus: '未成交', poolType: 'private', markerColor: 'middle', pinned: false, protectedUntil: '', protectedReason: '', nextFollowDate: '', releaseAt: '', remark: '', createdByName: '', createdAt: '' }
}

function defaultCrmCommunicationRecord() {
  return { communicationTime: new Date().toISOString().slice(0, 16).replace('T', ' '), communicationMethod: '电话', content: '' }
}

function fromCrmCustomer(row) {
  // serviceInterest 在 API 中是逗号分隔字符串，UI 中是数组
  let serviceInterestArray = []
  if (row.serviceInterest) {
    serviceInterestArray = Array.isArray(row.serviceInterest) ? row.serviceInterest : String(row.serviceInterest).split(/[,，、;；]/).map(s => s.trim()).filter(Boolean)
  } else if (row.service_interest) {
    serviceInterestArray = Array.isArray(row.service_interest) ? row.service_interest : String(row.service_interest).split(/[,，、;；]/).map(s => s.trim()).filter(Boolean)
  }
  const regionPath = findCrmRegionPath(row.region)
  return {
    id: row.id,
    customerCode: row.customerCode || row.customer_code || '',
    customerName: row.customerName || row.customer_name || '',
    creditCode: row.creditCode || row.credit_code || '',
    contactName: row.contactName || row.contact_name || '',
    contactPhone: row.contactPhone || row.contact_phone || '',
    wechat: row.wechat || '',
    address: row.address || '',
    region: row.region || '',
    regionPath: regionPath,
    industry: row.industry || '',
    source: row.source || '电话营销',
    serviceInterest: serviceInterestArray,
    tags: row.tags || '',
    customerLevel: row.customerLevel || row.customer_level || '中意向',
    communicationStatus: row.communicationStatus || row.communication_status || '第一次沟通',
    status: row.status || '新客户',
    dealStatus: row.dealStatus || row.deal_status || '未成交',
    poolType: row.poolType || row.pool_type || 'public',
    ownerId: row.ownerId || row.owner_id || '',
    ownerName: row.ownerName || row.owner_name || '',
    markerColor: row.markerColor || row.marker_color || 'middle',
    pinned: row.pinned === true || row.pinned === 1 || row.pinned === '1',
    createdByName: row.createdByName || row.created_by_name || '',
    createdAt: row.createdAt || row.created_at || '',
    releaseAt: row.releaseAt || row.release_at || '',
    privateStartedAt: row.privateStartedAt || row.private_started_at || '',
    privateHeldDays: row.privateHeldDays ?? row.private_held_days ?? '',
    lastPrivateOwnerName: row.lastPrivateOwnerName || row.last_private_owner_name || '',
    publicSourceOwnerName: row.publicSourceOwnerName || row.public_source_owner_name || '',
    publicSourceAt: row.publicSourceAt || row.public_source_at || '',
    releaseReason: row.releaseReason || row.release_reason || '',
    protectedUntil: row.protectedUntil || row.protected_until || '',
    protectedReason: row.protectedReason || row.protected_reason || '',
    nextFollowDate: row.nextFollowDate || row.next_follow_date || '',
    lastFollowAt: row.lastFollowAt || row.last_follow_at || '',
    latestCommunicationContent: row.latestCommunicationContent || '',
    latestCommunicationTime: row.latestCommunicationTime || '',
    latestCommunicationMethod: row.latestCommunicationMethod || '',
    remark: row.remark || '',
    updatedAt: row.updatedAt || row.updated_at || ''
  }
}

function nextOpportunityCode() {
  const now = new Date()
  const month = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`
  const suffix = String(Date.now()).slice(-3)
  return `SJ-${month}-${suffix}`
}

function parseOpportunityAttachments(value) {
  if (Array.isArray(value)) return value
  try {
    const rows = JSON.parse(value || '[]')
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

function parseOpportunityObject(value) {
  if (value && typeof value === 'object') return value
  try {
    const row = JSON.parse(value || 'null')
    return row && typeof row === 'object' && !Array.isArray(row) ? row : null
  } catch {
    return null
  }
}

function fromOpportunity(row) {
  const originCustomerSnapshot = parseOpportunityObject(row.originCustomerSnapshot || row.origin_customer_snapshot || row.originCustomerSnapshotJson || row.origin_customer_snapshot_json)
  return {
    id: row.id,
    code: row.code,
    customer: row.customer,
    contact: row.contact,
    phone: row.phone,
    type: row.type || '其他',
    title: row.title,
    source: row.source || '',
    stage: row.stage || row.result_status || '跟进中',
    resultStatus: row.resultStatus || row.result_status || row.stage || '跟进中',
    crmCustomerId: row.crmCustomerId || row.crm_customer_id || '',
    sourceCustomerPool: row.sourceCustomerPool || row.source_customer_pool || '',
    convertedProjectId: row.convertedProjectId || row.converted_project_id || '',
    convertedContractId: row.convertedContractId || row.converted_contract_id || '',
    amount: row.amount || 0,
    certificationCompany: row.certificationCompany || row.certification_company || row.purchaseCompany || row.purchase_company || '',
    certificationScope: row.certificationScope || row.certification_scope || row.type || '',
    hasCnas: (row.hasCnas || row.has_cnas || '').toUpperCase() === 'CNAS' ? '带CNAS' : (row.hasCnas || row.has_cnas || '带CNAS'),
    initialAuditQuote: row.initialAuditQuote ?? row.initial_audit_quote ?? row.initialQuote ?? row.initial_quote ?? 0,
    annualAuditQuote: row.annualAuditQuote ?? row.annual_audit_quote ?? 0,
    confirmedInitialAuditPrice: row.confirmedInitialAuditPrice ?? row.confirmed_initial_audit_price ?? row.finalQuote ?? row.final_quote ?? 0,
    confirmedAnnualAuditPrice: row.confirmedAnnualAuditPrice ?? row.confirmed_annual_audit_price ?? 0,
    initialQuote: row.initialQuote ?? row.initial_quote ?? row.initialAuditQuote ?? row.initial_audit_quote ?? 0,
    finalQuote: row.finalQuote ?? row.final_quote ?? row.confirmedInitialAuditPrice ?? row.confirmed_initial_audit_price ?? 0,
    purchaseCompany: row.purchaseCompany || row.purchase_company || row.certificationCompany || row.certification_company || '',
    settlementPrice: row.settlementPrice ?? row.settlement_price ?? 0,
    netSalesAmount: row.netSalesAmount ?? row.net_sales_amount ?? 0,
    owner: row.owner || row.owner_name || '',
    createdAt: row.createdAt || row.business_date || row.created_at || '',
    archiveDate: row.archiveDate || row.archive_date || '',
    archiveNote: row.archiveNote || row.archive_note || '',
    archived: row.archived === true || row.archived === 1,
    quoteRecords: parseOpportunityAttachments(row.quoteRecords || row.quote_records || row.quoteRecordsJson || row.quote_records_json),
    contractRecords: parseOpportunityAttachments(row.contractRecords || row.contract_records || row.contractRecordsJson || row.contract_records_json),
    implementationRecords: parseOpportunityAttachments(row.implementationRecords || row.implementation_records || row.implementationRecordsJson || row.implementation_records_json),
    customerProfile: row.customerProfile || row.customer_profile || originCustomerSnapshot || null,
    originCustomerSnapshot,
    attachments: parseOpportunityAttachments(row.attachments || row.attachmentsJson || row.attachments_json)
  }
}

function defaultCert() {
  return { id: '', certifiedCompany: '', certificationBody: '', certificationSubject: '', certificationSubjects: [], otherCertificationSubject: '', certificationStandard: '', customerContact: '', customerPhone: '', certificateNo: '', certPrice: 0, purchasePrice: 0, netSalesAmount: 0, initialAuditDate: '', issueDate: '', expiryDate: '', annualReviewPlan: '', nextReviewDate: '', status: '审核安排中', ownerName: '', remark: '' }
}

function fromCert(row) {
  const parsedSubjects = splitCertificationSubjects(row.certification_subject)
  return { id: row.id, certifiedCompany: row.certified_company, certificationBody: row.certification_body, certificationSubject: row.certification_subject, certificationSubjects: parsedSubjects.selected, otherCertificationSubject: parsedSubjects.other, certificationStandard: row.certification_standard, customerContact: row.customer_contact, customerPhone: row.customer_phone, certificateNo: row.certificate_no, certPrice: row.cert_price, purchasePrice: row.purchase_price, netSalesAmount: row.net_sales_amount, initialAuditDate: row.initial_audit_date, issueDate: row.issue_date, expiryDate: row.expiry_date, annualReviewPlan: row.annual_review_plan, nextReviewDate: row.next_review_date, status: row.status, ownerName: row.owner_name, remark: row.remark }
}

function defaultOperatorPatent() {
  return { id: '', patentNo: '', operatorCustomer: '', belongCompany: '', clientCompanyContact: '', patentName: '', patentType: '发明专利', patentSummary: '', customerContact: '', orderAmount: 0, purchaseAmount: 0, paymentAmount: 0, disclosureStatus: '未提供', searchReportStatus: '未检索', currentProgress: '待交底', archiveStatus: '待补齐', remark: '' }
}

function fromOperatorPatent(row) {
  return { id: row.id, patentNo: row.patent_no, operatorCustomer: row.operator_customer, belongCompany: row.belong_company, clientCompanyContact: row.client_company_contact, patentName: row.patent_name, patentType: row.patent_type || '发明专利', patentSummary: row.patent_summary, customerContact: row.customer_contact, orderAmount: row.order_amount || row.quote_amount || 0, purchaseAmount: row.purchase_amount || row.purchase_cost || 0, paymentAmount: row.payment_amount || 0, disclosureStatus: row.disclosure_status || '未提供', searchReportStatus: row.search_report_status || '未检索', currentProgress: row.current_progress || '待交底', archiveStatus: row.archive_status || '待补齐', remark: row.remark }
}

function defaultContract() {
  return { id: '', contractNo: '', sourceOpportunityId: '', contractName: '', contractType: '其他项目', customerName: '', clientCompany: '', contactName: '', contactPhone: '', relatedBizType: '', relatedBizNo: '', relatedBizName: '', contractAmount: 0, purchaseAmount: 0, paymentAmount: 0, invoiceAmount: 0, contractStatus: '草拟中', signDate: '', effectiveDate: '', expiryDate: '', nextPaymentDate: '', riskNote: '', remark: '' }
}

function fromContract(row) {
  return { id: row.id, contractNo: row.contract_no, sourceOpportunityId: row.source_opportunity_id || '', contractName: row.contract_name, contractType: row.contract_type || '其他项目', customerName: row.customer_name, clientCompany: row.client_company, contactName: row.contact_name, contactPhone: row.contact_phone, relatedBizType: row.related_biz_type, relatedBizNo: row.related_biz_no, relatedBizName: row.related_biz_name, contractAmount: row.contract_amount || 0, purchaseAmount: row.purchase_amount || 0, paymentAmount: row.payment_amount || 0, invoiceAmount: row.invoice_amount || 0, contractStatus: row.contract_status || '草拟中', signDate: row.sign_date, effectiveDate: row.effective_date, expiryDate: row.expiry_date, nextPaymentDate: row.next_payment_date, riskNote: row.risk_note, remark: row.remark }
}

function defaultPaper() {
  return { id: '', customerName: '', businessTime: '', orderTime: '', paperTitle: '', authorInfo: '', journalName: '', journalLevel: '知网', acceptanceStatus: '未收到', publishDate: '', indexedStatus: '未检索', currentProgress: '撰写中', ownerName: '', remark: '' }
}

function fromPaper(row) {
  return { id: row.id, customerName: row.customer_name, businessTime: row.business_time, orderTime: row.order_time, paperTitle: row.paper_title, authorInfo: row.author_info, journalName: row.journal_name, journalLevel: row.journal_level, acceptanceStatus: row.acceptance_status, publishDate: row.publish_date, indexedStatus: row.indexed_status, currentProgress: row.current_progress, ownerName: row.owner_name, remark: row.remark }
}

function defaultTrademark() {
  return { id: '', trademarkNo: '', projectId: '', customerName: '', belongCompany: '', applicantName: '', trademarkName: '', trademarkType: '文字', trademarkClass: '', agencyName: '', customerContact: '', customerPhone: '', applicationNo: '', registrationNo: '', orderAmount: 0, purchaseAmount: 0, paymentAmount: 0, currentProgress: '资料收集', status: '进行中', archiveStatus: '未上传', submitDate: '', acceptanceDate: '', finishDate: '', ownerName: '', remark: '' }
}

function fromTrademark(row) {
  return { id: row.id, trademarkNo: row.trademark_no, projectId: row.project_id, customerName: row.customer_name, belongCompany: row.belong_company, applicantName: row.applicant_name, trademarkName: row.trademark_name, trademarkType: row.trademark_type || '文字', trademarkClass: row.trademark_class, agencyName: row.agency_name, customerContact: row.customer_contact, customerPhone: row.customer_phone, applicationNo: row.application_no, registrationNo: row.registration_no, orderAmount: row.order_amount || 0, purchaseAmount: row.purchase_amount || 0, paymentAmount: row.payment_amount || 0, currentProgress: row.current_progress || '资料收集', status: row.status || '进行中', archiveStatus: row.archive_status || '未上传', submitDate: row.submit_date, acceptanceDate: row.acceptance_date, finishDate: row.finish_date, ownerName: row.owner_name, remark: row.remark }
}

function fromProject(row) {
  return {
    id: row.id,
    excelSeq: row.excel_seq,
    sourceOpportunityId: row.source_opportunity_id || '',
    projectName: row.project_name,
    projectType: row.project_type,
    customerName: row.customer_name,
    businessTime: row.business_time,
    orderTime: row.order_time,
    projectAmount: row.project_amount,
    purchaseUnit: row.purchase_unit,
    purchaseAmount: row.purchase_amount,
    netSalesAmount: row.net_sales_amount,
    paymentTime: row.payment_time,
    paymentAmount: row.payment_amount,
    unpaidAmount: row.unpaid_amount,
    companyName: row.company_name,
    departmentName: row.department_name,
    ownerName: row.owner_name,
    status: row.status,
    currentStage: row.current_stage,
    priority: row.priority,
    startDate: row.start_date,
    plannedFinishDate: row.planned_finish_date,
    actualFinishDate: row.actual_finish_date,
    latestProgress: row.latest_progress,
    riskNote: row.risk_note,
    remark: row.remark
  }
}

const app = createApp(App)
for (const [key, component] of Object.entries(Icons)) app.component(key, component)
app.use(ElementPlus, { locale: zhCn })
app.mount('#app')

