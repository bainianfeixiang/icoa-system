import { createApp, ref, reactive, computed, onMounted } from 'vue'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import 'element-plus/dist/index.css'
import * as Icons from '@element-plus/icons-vue'
import axios from 'axios'
import './style.css'

const apiBase = import.meta.env.VITE_API_BASE || '/icoa/api'
const appOrigin = import.meta.env.VITE_API_BASE ? new URL(import.meta.env.VITE_API_BASE).origin : ''
const appLogo = `${import.meta.env.BASE_URL}assets/logo.svg`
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
const demoPermissions = [
  'dashboard:view', 'projects:view', 'projects:export', 'paper:view', 'cert:view',
  'operatorPatent:view', 'trademark:view', 'crm:view', 'opportunities:view', 'contracts:view', 'operationTracking:view', 'files:view', 'costs:view', 'system:view'
]
function isDemoToken(value = localStorage.getItem('icoa_token')) {
  return String(value || '').startsWith('demo-token')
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
const defaultLocationText = '中国陕西省西安市雁塔区'

const zhWeekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
const workWeekdayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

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
    const user = ref(JSON.parse(localStorage.getItem('icoa_user') || 'null'))
    const permissions = ref(JSON.parse(localStorage.getItem('icoa_permissions') || '[]'))
    const active = ref('dashboard')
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
    const aiSuggestions = ['统计项目情况', '查看未回款', '认证年审提醒', '运营商专利进展']
    const projectType = ref('')
    const loading = ref(false)
    const loginForm = reactive({ username: '', password: '' })
    const loginTimeText = ref('')
    const dashboardNow = ref(new Date())
    const dashboardWeather = ref({ city: defaultLocationText, text: '暂无天气' })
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
    const tasks = ref([])
    const certifications = ref([])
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
    const selectedRolePermissions = ref([])
    const keyword = ref('')
    const lastExcelName = ref(localStorage.getItem('icoa_last_excel_name') || '')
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
    const reportArchiveRows = computed(() => {
      const newTypes = ['运营周报', '运营月报', '工作周报', '下周计划']
      return reports.value.filter(item => newTypes.includes(item.type))
    })
    const todoSamples = [
      { id: 'sample-cert', task_name: 'ISO27001 年审已逾期', project_name: '江苏华信信息技术有限公司', due_date: '逾期 3 天', priority: '高', danger: true },
      { id: 'sample-contract', task_name: '软件开发服务合同待回款', project_name: '宁夏乾一科技有限公司', due_date: '2026-05-30', priority: '中' },
      { id: 'sample-patent', task_name: '专利补正材料待提交', project_name: '杭州云创智能科技有限公司', due_date: '2026-06-02', priority: '中' },
      { id: 'sample-delivery', task_name: '客户交付材料待确认', project_name: '深圳星火软件有限公司', due_date: '2026-06-04', priority: '低' },
      { id: 'sample-report', task_name: '本周周报待提交', project_name: '内部任务', due_date: '2026-05-30', priority: '低' }
    ]
    const intelligentTodoStats = [
      { name: '交付临期', count: 3, level: 'warning' },
      { name: '回款异常', count: 2, level: 'danger' },
      { name: '资料缺失', count: 1, level: 'primary' },
      { name: '周期填报', count: 1, level: 'info' }
    ]
    const intelligentTodos = [
      { id: 'smart-cert-review-overdue', title: 'ISO27001年审逾期3天', project: '江苏华信信息技术有限公司', source: '认证跟踪', reason: '证书年审计划日期已过，项目状态仍为年审待安排。', action: '更新年审安排或填写客户延期原因', priority: '高', due: '逾期3天' },
      { id: 'smart-contract-unpaid', title: '软件开发服务合同待回款', project: '宁夏乾一科技有限公司', source: '合同管理', reason: '项目已交付，合同金额尚有36.8万元未回款。', action: '填写回款说明并同步项目台账', priority: '中', due: '05-30' },
      { id: 'smart-patent-material', title: '专利补正材料待提交', project: '杭州云创智能科技有限公司', source: '专题跟踪', reason: '补正截止日期临近，交底书附件仍未补齐。', action: '上传补正材料并更新专利进度', priority: '中', due: '06-02' }
    ]
    const todoStatusMap = reactive(isDemoToken(token.value) ? loadLocalObject('icoa_todo_status', {}) : {})
    const todoProcessMap = reactive(isDemoToken(token.value) ? loadLocalObject('icoa_todo_process', {}) : {})
    const activeIntelligentTodos = computed(() => intelligentTodos.filter(row => !isTodoArchived(row) && !isTodoHandled(row)))
    const handledIntelligentTodos = computed(() => intelligentTodos.filter(row => !isTodoArchived(row) && isTodoHandled(row)))
    const archivedIntelligentTodos = computed(() => intelligentTodos.filter(row => isTodoArchived(row)))
    const dashboardIntelligentTodos = computed(() => activeIntelligentTodos.value.slice(0, 2))
    const activeIntelligentTodoStats = computed(() => intelligentTodoStats.map(item => ({
      ...item,
      count: activeIntelligentTodos.value.filter(row => {
        if (item.name === '交付临期') return row.source === '认证跟踪' || row.due?.includes('逾期')
        if (item.name === '回款异常') return row.source === '合同管理'
        if (item.name === '资料缺失') return row.source === '专题跟踪'
        return false
      }).length
    })))
    const reportDraftSections = [
      { title: '一、本周期经营概览', content: '本周期项目台账共128项，合同金额128.60万元，采购额42.60万元，净销售额86.00万元，已回款92.40万元，未回款36.80万元。' },
      { title: '二、项目进展情况', content: '论文、软著、认证、专利、其他项目整体推进平稳，其中认证年审和专利补正存在临期事项，需要优先跟进。' },
      { title: '三、回款与风险事项', content: '本周期回款跟随大屏筛选周期统计。当前重点风险为已交付未回款项目和年审逾期项目，建议本周优先处理2项回款异常。' },
      { title: '四、下周期工作计划', content: '完成逾期年审安排、推进合同回款确认、补齐专利材料，并将本周待办处理结果同步回填项目台账。' }
    ]
    const reportCenterTab = ref('operation')
    const operationReportKind = ref('weekly')
    const workReportVisible = ref(false)
    const nextWeekPlanVisible = ref(false)
    const reportDataSources = [
      { module: '合同管理', content: '落单合同、合同金额、客户项目', status: '已接入' },
      { module: '项目台账', content: '项目阶段、进度、风险、负责人', status: '已接入' },
      { module: '运营大屏', content: '项目总量、销售额、采购额、回款额', status: '已接入' },
      { module: '专题跟踪', content: '移动、联通、电信专利跟进', status: '已接入' }
    ]
    const weekDays = workWeekdayLabels
    const workWeekOffset = ref(0)
    const workWeekWeather = ref({ city: defaultLocationText, days: {} })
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
    const workDailyRows = reactive(Object.fromEntries(weekDays.map((day, index) => [day, [
      { no: 1, project: index === 0 ? '认证资料归档' : '', content: index === 0 ? '完成客户交付资料核对与清单整理' : '', due: '' }
    ]])))
    const nextWeekPlanRows = ref([
      { no: 1, project: '重点项目推进', task: '跟进合同签署、交付节点和回款确认', due: '', description: '需要商务、运营共同确认客户反馈' },
      { no: 2, project: '运营商专利专题', task: '梳理移动、联通、电信专利材料状态', due: '', description: '重点识别需补充交底书和查新报告的项目' }
    ])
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
    const isSystemAdmin = computed(() => ['admin', 'system_admin', '系统管理员'].includes(user.value?.role_code) || user.value?.username === 'admin' || user.value?.real_name === '系统管理员')
    const canManageAnnouncements = computed(() => {
      const role = user.value?.role_code || user.value?.role_name || user.value?.real_name || ''
      return isSystemAdmin.value || ['operator', 'operation_manager', 'operations_manager', '运营主管', '运营经理'].includes(role)
    })
    const defaultAnnouncementRows = [
      { title: '6月认证项目资料归档要求', scope: '全员', publisher: '运营部', publishDate: '2026-06-01', expireDate: '2026-06-30', status: '已发布', pinned: true, summary: '所有认证项目需在交付后3个工作日内完成证书、审核计划、整改记录归档。' },
      { title: '客户响应与交付事项值班安排', scope: '商务组、项目组', publisher: '综合部', publishDate: '2026-06-03', expireDate: '2026-06-10', status: '已发布', pinned: true, summary: '客户咨询由值班商务统一登记，紧急交付事项同步到运营事务通知和智能待办。' },
      { title: '知识库模板更新：ISO9001审核清单', scope: '认证组', publisher: '认证组', publishDate: '2026-05-27', expireDate: '2026-07-31', status: '草稿', pinned: false, summary: '新版监督审核资料清单已上传，请认证组按最新版模板准备客户材料。' }
    ]
    const announcements = ref(isDemoToken(token.value) ? loadLocalRows('icoa_announcements', defaultAnnouncementRows) : [])
    const announcementDialog = ref(false)
    const announcementForm = reactive(defaultAnnouncement())
    const selectedAnnouncement = ref(null)
    const publishedAnnouncements = computed(() => announcements.value.filter(row => row.status === '已发布').sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.publishDate || '').localeCompare(String(a.publishDate || ''))))
    const dashboardAnnouncementRows = computed(() => publishedAnnouncements.value.slice(0, 4))
    const opportunityKeyword = ref('')
    const opportunityStageFilter = ref('全部')
    const opportunityView = ref('active')
    const opportunityDialog = ref(false)
    const opportunityStages = ['线索', '需求确认', '方案报价', '合同谈判', '已赢单', '已丢单']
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
    const crmCustomerDialog = ref(false)
    const crmCustomerPool = ref('private')
    const crmCustomerForm = reactive(defaultCrmCustomer())
    const crmReleaseDialog = ref(false)
    const crmReleaseTarget = ref(null)
    const crmReleaseForm = reactive({ reason: '暂无需求', remark: '' })
    const crmImportDialog = ref(false)
    const crmImportLoading = ref(false)
    const crmImportBatch = ref(null)
    const crmImportBatches = ref([])
    const crmImportStrategy = ref('SKIP')
    const crmCustomerStats = computed(() => ({
      privateTotal: privateCustomers.value.length,
      publicTotal: publicCustomers.value.length,
      todayFollow: privateCustomers.value.filter(row => row.nextFollowDate && row.nextFollowDate <= new Date().toISOString().slice(0, 10)).length,
      highIntent: privateCustomers.value.filter(row => ['A', '重点', '高意向'].includes(row.customerLevel) || String(row.tags || '').includes('高意向')).length,
      overdueRelease: privateCustomers.value.filter(row => Number(row.privateHeldDays || 0) > 30 && row.dealStatus !== '已成交' && row.status !== '已成交').length
    }))
    const crmTodayFollowRows = computed(() => privateCustomers.value.filter(row => row.nextFollowDate && row.nextFollowDate <= new Date().toISOString().slice(0, 10)).slice(0, 6))
    const crmHighIntentRows = computed(() => privateCustomers.value.filter(row => ['A', '重点', '高意向'].includes(row.customerLevel) || String(row.tags || '').includes('高意向')).slice(0, 6))
    const crmOverdueReleaseRows = computed(() => privateCustomers.value.filter(row => Number(row.privateHeldDays || 0) > 30 && row.dealStatus !== '已成交' && row.status !== '已成交').slice(0, 6))
    const opportunityStats = computed(() => {
      const total = opportunities.value.length
      const activeRows = opportunities.value.filter(row => !['已赢单', '已丢单'].includes(row.stage))
      const amount = opportunities.value.reduce((sum, row) => sum + Number(row.amount || 0), 0)
      const weighted = opportunities.value.reduce((sum, row) => sum + Number(row.amount || 0) * Number(row.probability || 0) / 100, 0)
      return { total, leads: opportunities.value.filter(row => row.stage === '线索').length, active: activeRows.length, amount, weighted, win: opportunities.value.filter(row => row.stage === '已赢单').length }
    })
    const opportunityFunnel = computed(() => opportunityStages.map(stage => {
      const rows = opportunities.value.filter(row => row.stage === stage)
      return { stage, count: rows.length, amount: rows.reduce((sum, row) => sum + Number(row.amount || 0), 0) }
    }))
    const filteredOpportunities = computed(() => {
      const keywordText = opportunityKeyword.value.trim().toLowerCase()
      return opportunities.value.filter(row => {
        const matchesKeyword = !keywordText || [row.code, row.customer, row.contact, row.phone, row.type, row.title, row.owner].some(value => String(value || '').toLowerCase().includes(keywordText))
        const matchesStage = opportunityStageFilter.value === '全部' || row.stage === opportunityStageFilter.value
        const matchesView = opportunityView.value === 'all' || (opportunityView.value === 'archived' ? row.archived : !row.archived)
        return matchesKeyword && matchesStage && matchesView
      })
    })
    const dashboardOpportunityRows = computed(() => opportunities.value.filter(row => !row.archived).slice(0, 5))
    const opportunityQuoteRows = computed(() => opportunities.value.filter(row => !row.archived && ['需求确认', '方案报价'].includes(row.stage)).slice(0, 6))
    const opportunityNegotiationRows = computed(() => opportunities.value.filter(row => !row.archived && row.stage === '合同谈判').slice(0, 6))
    const canManageOperationReports = computed(() => {
      const role = user.value?.role_code || user.value?.role_name || user.value?.real_name || ''
      return isSystemAdmin.value || ['operator', 'operation_manager', 'operations_manager', '运营主管', '运营经理'].includes(role)
    })
    const operationReportTitle = computed(() => {
      const kind = operationReportKind.value === 'monthly' ? '运营月报' : '运营周报'
      return `${dashboardPeriodText.value}${kind}`
    })
    const operationStats = computed(() => {
      const contractAmount = contracts.value.reduce((sum, row) => sum + Number(row.contract_amount || row.amount || 0), 0)
      const riskProjects = projects.value.filter(row => String(row.risk_status || row.status || row.current_progress || '').includes('风险') || Number(row.unpaid_amount || 0) > 0)
      return [
        { label: '本期落单', value: contracts.value.length, hint: money(contractAmount), tone: 'green' },
        { label: '项目进展', value: projects.value.length, hint: `${riskProjects.length} 项需关注`, tone: 'amber' },
        { label: '运营商专利', value: operatorPatents.value.length || (dashboard.value.operatorPatentStatus?.total || 0), hint: `${operatorPatentSummary.value?.archivePending || dashboard.value.operatorPatentStatus?.archivePending || 0} 项待归档`, tone: 'violet' }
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
    const operatorPatentCarrierRows = computed(() => {
      const rows = ['移动', '联通', '电信'].map(name => ({ name, count: operatorPatents.value.filter(row => String(row.operator_customer || '').includes(name)).length }))
      const other = Math.max(0, operatorPatents.value.length - rows.reduce((sum, row) => sum + row.count, 0))
      return other ? [...rows, { name: '其他', count: other }] : rows
    })
    const operationReportSections = computed(() => [
      { title: `一、${operationReportKind.value === 'monthly' ? '本月' : '本周'}运营概览`, content: `本期落单合同 ${contracts.value.length} 份，项目台账记录 ${projects.value.length} 项，运营商专利专题 ${operatorPatents.value.length || (dashboard.value.operatorPatentStatus?.total || 0)} 项。AI 文字仅基于当前系统统计生成，数据为空时不虚构内容。` },
      { title: `二、${operationReportKind.value === 'monthly' ? '本月' : '本周'}落单统计`, content: `本期合同金额合计 ${money(contracts.value.reduce((sum, row) => sum + Number(row.contract_amount || row.amount || 0), 0))}，需持续跟踪签署、开票、回款与验收节点。` },
      { title: `三、${operationReportKind.value === 'monthly' ? '本月' : '本周'}项目风险与台账跟进`, content: '项目推进以项目台账和运营大屏为准，重点识别延期、未回款、资料缺失和交付风险。' },
      { title: '四、运营商专利跟进统计', content: '移动、联通、电信等运营商客户专利项目按专题跟踪汇总，重点关注交底书、查新、撰写、待提交、授权及归档状态。' },
      { title: '五、问题风险与下周期建议', content: '建议运营主管结合异常项目、未回款合同和待补充专利材料安排下周期重点跟进事项。' }
    ])
    const workReportSections = computed(() => {
      const rows = weekDays.flatMap(day => (workDailyRows[day] || []).filter(row => row.project || row.content).map(row => ({ day: workDayMetas.value[day]?.title || day, ...row })))
      const projectsCount = new Set(rows.map(row => row.project).filter(Boolean)).size
      return [
        { title: '一、本周工作概览', content: `${workWeekLabel.value}共记录 ${rows.length} 条日报事项，涉及 ${projectsCount} 个项目。主要工作围绕项目推进、资料整理、合同跟进和客户沟通展开。` },
        { title: '二、重点完成内容', content: rows.length ? rows.map(row => `${row.day}：${row.project || '未命名项目'}，${row.content || '未填写完成内容'}`).join('\n') : '本周暂无日报内容，请先填写周一至周日工作日报。' },
        { title: '三、延期与提醒', content: '系统根据计划完成时间识别需要继续跟进的事项，未填写计划时间的任务建议补充节点。' },
        { title: '四、下周工作建议', content: '建议将未完成事项同步到公司下周计划，并明确负责人和预期结束时间。' }
      ]
    })
    const nextWeekPlanSections = computed(() => {
      const rows = nextWeekPlanRows.value.filter(row => row.project || row.task || row.description)
      return [
        { title: '一、下周计划概览', content: `公司下周计划共 ${rows.length} 项，覆盖重点项目交付、合同回款和运营商专利专题跟进。` },
        { title: '二、重点项目计划', content: rows.length ? rows.map(row => `${row.no}. ${row.project || '未命名项目'}：${row.task || '未填写计划任务'}，预期结束时间 ${row.due || '待定'}`).join('\n') : '暂无计划事项。' },
        { title: '三、风险与协调事项', content: 'AI 根据项目描述识别需协调、待确认、客户反馈、材料补充等关键词，供运营主管安排资源。' },
        { title: '四、管理建议', content: '建议每项计划明确责任人、完成节点和验收方式，并在下周运营周报中回看完成情况。' }
      ]
    })
    const projectDialog = ref(false)
    const taskDialog = ref(false)
    const taskLedgerDrawer = ref(false)
    const taskAiDialog = ref(false)
    const taskHandleDialog = ref(false)
    const selectedTodo = ref(null)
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
    const taskForm = reactive({ projectId: '', taskName: '', taskType: '回款异常', sourceModule: '项目台账', relatedNo: '', customerName: '', assigneeName: '', status: '待处理', priority: '中', dueDate: '', autoFillLedger: true, syncRelatedModule: true, nextReminderDate: '', description: '' })
    const taskAiForm = reactive({ reply: '', fillFields: ['回款说明', '预计回款时间', '当前阶段'] })
    const taskHandleForm = reactive({ result: '已处理', remark: '', finishTask: true, nextReminderDate: '', fillLedger: true, syncModule: true })
    const certForm = reactive(defaultCert())
    const operatorPatentForm = reactive(defaultOperatorPatent())
    const contractForm = reactive(defaultContract())
    const paperForm = reactive(defaultPaper())
    const trademarkForm = reactive(defaultTrademark())
    const costForm = reactive({ projectId: '', costType: '官费', amount: 0, paymentStatus: '未付款', invoiceStatus: '未开票' })
    const userForm = reactive({ id: '', username: '', password: '', realName: '', phone: '', email: '', roleCode: 'viewer', status: 'enabled' })
    const changePasswordForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
    const changePasswordVisible = ref(false)
    const roleForm = reactive({ id: '', roleCode: '', roleName: '', roleDesc: '', status: 'enabled' })
    const projectOptions = computed(() => projects.value.map(p => ({ label: p.project_name, value: p.id })))
    const mobileTasks = computed(() => tasks.value.filter(task => task.status !== '已完成' && !isTodoArchived(task) && !isTodoHandled(task)))
    const handledMobileTasks = computed(() => tasks.value.filter(task => task.status !== '已完成' && !isTodoArchived(task) && isTodoHandled(task)))
    const archivedMobileTasks = computed(() => tasks.value.filter(task => isTodoArchived(task)))
    const desktopTodoRows = computed(() => {
      const live = mobileTasks.value.slice(0, 5).map(item => ({ ...item, danger: item.priority === '高' }))
      return [...live, ...todoSamples].slice(0, 5)
    })
    const mobileReviewAlerts = computed(() => dashboard.value.certReviewList || [])
    const unpaidProjects = computed(() => projects.value.filter(project => Number(project.unpaid_amount || 0) > 0).slice(0, 4))
    const canUseAi = computed(() => can('ai:chat'))
    const mobilePageTitle = computed(() => ({
      dashboard: '工作台',
      projects: '业务台账',
      certifications: '体系认证',
      operatorPatents: '专利协同',
      trademarkTrack: '商标跟踪',
      crmWorkbench: '电销行动台',
      privateCustomers: '私域档案',
      publicCustomers: '公海客户池',
      opportunities: '商机管理',
      announcements: '运营事务通知',
      contracts: '合同回款',
      operationTracking: '运营事务跟踪',
      paperTrack: '论文跟踪',
      mobileTasks: '智能待办',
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
        try {
          await refreshAll()
        } catch {
          ElMessage.warning('登录成功，部分数据暂无权限或加载失败')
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

    function logout() {
      localStorage.removeItem('icoa_token')
      localStorage.removeItem('icoa_user')
      localStorage.removeItem('icoa_permissions')
      token.value = ''
      user.value = null
      permissions.value = []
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
      if (reportCenterTab.value === 'plan') return nextWeekPlanSections.value
      return operationReportSections.value
    }

    function activeGeneratedTitle() {
      if (reportCenterTab.value === 'work') return `${user.value?.real_name || '个人'} ${workWeekLabel.value}工作周报`
      if (reportCenterTab.value === 'plan') return `公司 ${dashboardPeriodText.value}下周计划`
      return operationReportTitle.value
    }

    function generatedReportContent() {
      return activeGeneratedSections().map(item => `${item.title}\n${item.content}`).join('\n\n')
    }

    function generateOperationReport() {
      if (!canManageOperationReports.value) {
        ElMessage.warning('仅运营主管和系统管理员可以生成运营周报/月报')
        return
      }
      aiReportDraftVisible.value = true
      reportCenterTab.value = 'operation'
      ElMessage.success('已基于合同、项目台账、运营大屏和专题跟踪生成运营报告')
    }

    async function generateWorkReport() {
      const rows = weekDays.flatMap(day => workDailyRows[day] || []).filter(row => row.project || row.content)
      if (!rows.length) {
        ElMessage.warning('请先填写每天的工作日报')
        return
      }
      const saved = await saveWorkDailyRows()
      if (!saved) return
      workReportVisible.value = true
      reportCenterTab.value = 'work'
      ElMessage.success('已根据本周周一至周日日报生成工作周报')
    }

    async function generateNextWeekPlan() {
      const rows = nextWeekPlanRows.value.filter(row => row.project || row.task || row.description)
      if (!rows.length) {
        ElMessage.warning('请先填写公司下周计划')
        return
      }
      const saved = await saveNextWeekPlanRows()
      if (!saved) return
      nextWeekPlanVisible.value = true
      reportCenterTab.value = 'plan'
      ElMessage.success('已根据公司计划表生成下周计划报告')
    }

    function addWorkDailyRow(day) {
      workDailyRows[day].push({ no: workDailyRows[day].length + 1, project: '', content: '', due: '' })
    }

    function removeWorkDailyRow(day, index) {
      workDailyRows[day].splice(index, 1)
      workDailyRows[day].forEach((row, rowIndex) => { row.no = rowIndex + 1 })
    }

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

    function addNextWeekPlanRow() {
      nextWeekPlanRows.value.push({ no: nextWeekPlanRows.value.length + 1, project: '', task: '', due: '', description: '' })
    }

    function removeNextWeekPlanRow(index) {
      nextWeekPlanRows.value.splice(index, 1)
      nextWeekPlanRows.value.forEach((row, rowIndex) => { row.no = rowIndex + 1 })
    }

    async function saveGeneratedReport(status = '草稿') {
      const now = new Date().toLocaleString('zh-CN', { hour12: false })
      const type = reportCenterTab.value === 'operation' ? (operationReportKind.value === 'monthly' ? '运营月报' : '运营周报') : reportCenterTab.value === 'work' ? '工作周报' : '下周计划'
      const sourceSnapshot = JSON.stringify({
        tab: reportCenterTab.value,
        generatedAt: now,
        operationStats: operationStats.value,
        workDailyRows,
        workWeek: currentWorkWeek.value,
        workDayMetas: workDayMetas.value,
        workWeekWeather: workWeekWeather.value,
        nextWeekPlanRows: nextWeekPlanRows.value
      })
      const payload = { title: activeGeneratedTitle(), type, period: reportCenterTab.value === 'work' ? workWeekLabel.value : dashboardPeriodText.value, scope: reportCenterTab.value === 'operation' ? '公司运营数据' : '人工填报表格', status, content: generatedReportContent(), sourceSnapshot }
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
      selectedReport.value = { title: activeGeneratedTitle(), type: reportCenterTab.value === 'operation' ? (operationReportKind.value === 'monthly' ? '运营月报' : '运营周报') : reportCenterTab.value === 'work' ? '工作周报' : '下周计划', period: dashboardPeriodText.value, owner: user.value?.real_name || '系统管理员', status: '预览', updated: new Date().toLocaleString('zh-CN', { hour12: false }), content: generatedReportContent() }
      reportViewDialog.value = true
    }

    function exportGeneratedReport(format) {
      const escapeHtml = value => String(value).replace(/[<>&]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[char]))
      const title = activeGeneratedTitle()
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:Microsoft YaHei,Arial,sans-serif;line-height:1.75;color:#1f2937;padding:32px}h1{font-size:24px}h2{font-size:18px;margin-top:24px}pre{white-space:pre-wrap;font-family:inherit}</style></head><body><h1>${escapeHtml(title)}</h1><p>统计周期：${escapeHtml(dashboardPeriodText.value)}　生成时间：${new Date().toLocaleString('zh-CN', { hour12: false })}</p>${activeGeneratedSections().map(item => `<h2>${escapeHtml(item.title)}</h2><pre>${escapeHtml(item.content)}</pre>`).join('')}</body></html>`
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

    function todoKey(row) {
      return row?.id ? `task:${row.id}` : `smart:${row?.title || ''}|${row?.project || row?.project_name || ''}`
    }

    function todoStatus(row) {
      return todoStatusMap[todoKey(row)] || row?.status || '待处理'
    }

    function persistTodoStatus() {
      if (isDemoToken(token.value)) localStorage.setItem('icoa_todo_status', JSON.stringify({ ...todoStatusMap }))
    }

    function persistTodoProcess() {
      if (isDemoToken(token.value)) localStorage.setItem('icoa_todo_process', JSON.stringify({ ...todoProcessMap }))
    }

    function todoProcessRows(row) {
      return todoProcessMap[todoKey(row)] || []
    }

    function appendTodoProcess(row, record) {
      const key = todoKey(row)
      todoProcessMap[key] = [record, ...(todoProcessMap[key] || [])].slice(0, 12)
      persistTodoProcess()
    }

    async function persistTodoState(row) {
      const key = todoKey(row)
      if (isDemoToken(token.value)) {
        persistTodoStatus()
        persistTodoProcess()
        return
      }
      await api.post('/tasks/todo-states', {
        todoKey: key,
        status: todoStatusMap[key] || row?.status || '待处理',
        processRows: todoProcessMap[key] || []
      })
    }

    function isTodoHandled(row) {
      return todoStatus(row) === '已处理'
    }

    function isTodoArchived(row) {
      return todoStatus(row) === '已归档'
    }

    async function markTodoHandled(row) {
      todoStatusMap[todoKey(row)] = '已处理'
      await persistTodoState(row)
      ElMessage.success('已标记为已处理，可归档')
    }

    async function archiveTodo(row) {
      if (!isTodoHandled(row)) {
        ElMessage.warning('请先标记已处理后再归档')
        return
      }
      todoStatusMap[todoKey(row)] = '已归档'
      if (!isDemoToken(token.value) && row?.id) {
        await api.put(`/tasks/${row.id}/handle`, {
          result: '已处理并完结',
          remark: todoProcessRows(row)[0]?.remark || '已归档',
          archiveTask: true,
          finishTask: true
        })
      }
      await persistTodoState(row)
      if (!isDemoToken(token.value)) await loadTasks()
      ElMessage.success('已归档，不再在运营大屏展示')
    }

    async function restoreTodo(row) {
      const key = todoKey(row)
      if (isDemoToken(token.value)) delete todoStatusMap[key]
      else {
        todoStatusMap[key] = '待处理'
        if (row?.id) {
          await api.put(`/tasks/${row.id}/handle`, {
            result: '继续跟进',
            remark: '恢复待处理',
            archiveTask: false,
            finishTask: false
          })
        }
      }
      await persistTodoState(row)
      if (!isDemoToken(token.value)) await loadTasks()
      ElMessage.success('已恢复到待处理')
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
        if (selectedAnnouncement.value) Object.assign(selectedAnnouncement.value, row)
        else announcements.value.unshift(row)
        persistLocalRows('icoa_announcements', announcements.value)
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
        const index = announcements.value.indexOf(row)
        if (index >= 0) announcements.value.splice(index, 1)
        persistLocalRows('icoa_announcements', announcements.value)
      } else if (row?.id) {
        await api.delete(`/announcements/${row.id}`)
        await loadAnnouncements()
      }
      ElMessage.success('运营事务通知已删除')
    }

    function viewAnnouncement(row) {
      selectedAnnouncement.value = row
      Object.assign(announcementForm, { ...row })
      announcementDialog.value = true
    }

    async function loadCrmCustomers(pool = 'private') {
      const res = await api.get('/crm/customers', { params: { pool, keyword: crmCustomerKeyword.value } })
      if (res.data.code === 200) {
        const rows = res.data.data.map(fromCrmCustomer)
        if (pool === 'public') publicCustomers.value = rows
        else privateCustomers.value = rows
      }
    }

    async function loadCrmAll() {
      await Promise.all([loadCrmCustomers('private'), loadCrmCustomers('public'), loadOpportunities()])
    }

    function openCrmCustomer(pool = 'private', row = null) {
      crmCustomerPool.value = pool
      Object.assign(crmCustomerForm, defaultCrmCustomer(), row ? { ...row } : { poolType: pool })
      crmCustomerDialog.value = true
    }

    async function saveCrmCustomer() {
      if (!crmCustomerForm.customerName) {
        ElMessage.warning('请填写客户名称')
        return
      }
      const payload = { ...crmCustomerForm, poolType: crmCustomerPool.value }
      if (payload.id) await api.put(`/crm/customers/${payload.id}`, payload)
      else await api.post('/crm/customers', payload)
      crmCustomerDialog.value = false
      await loadCrmCustomers(crmCustomerPool.value)
      ElMessage.success('客户信息已保存到数据库')
    }

    async function claimCrmCustomer(row) {
      await api.post(`/crm/customers/${row.id}/claim`)
      await loadCrmAll()
      ElMessage.success('已领取到私域客户')
    }

    function openReleaseCrmCustomer(row) {
      crmReleaseTarget.value = row
      Object.assign(crmReleaseForm, { reason: '暂无需求', remark: '' })
      crmReleaseDialog.value = true
    }

    async function releaseCrmCustomer(row = crmReleaseTarget.value) {
      if (!row?.id) return
      await api.post(`/crm/customers/${row.id}/release`, { ...crmReleaseForm })
      crmReleaseDialog.value = false
      await loadCrmAll()
      ElMessage.success('已释放回公海客户池')
    }

    async function autoReleaseOverdueCustomers() {
      const res = await api.post('/crm/customers/auto-release-overdue')
      await loadCrmAll()
      ElMessage.success(`已自动释放 ${res.data?.data?.released || 0} 个超期未成交客户`)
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

    function openOpportunity(row) {
      Object.assign(opportunityForm, defaultOpportunity(), row ? { ...row, attachments: [...(row.attachments || [])] } : { code: nextOpportunityCode() })
      if (!opportunityForm.code) opportunityForm.code = nextOpportunityCode()
      opportunityPendingFiles.value = []
      opportunityDialog.value = true
    }

    async function saveOpportunity() {
      if (!opportunityForm.title || !opportunityForm.customer) {
        ElMessage.warning('请填写客户名称和商机名称')
        return
      }
      const row = { ...opportunityForm, attachments: [...(opportunityForm.attachments || [])].filter(file => !file.pending) }
      if (row.id) {
        await api.put(`/opportunities/${row.id}`, row)
        await uploadOpportunityPendingFiles(row.id)
        await loadOpportunities()
      } else {
        const res = await api.post('/opportunities', row)
        const id = res.data?.data?.id
        if (id) await uploadOpportunityPendingFiles(id)
        await loadOpportunities()
      }
      opportunityPendingFiles.value = []
      opportunityDialog.value = false
      ElMessage.success('商机已保存')
    }

    async function convertOpportunity(row) {
      row.archived = true
      row.stage = row.stage === '已丢单' ? row.stage : '已赢单'
      if (row.id) {
        await api.put(`/opportunities/${row.id}`, row)
        await loadOpportunities()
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

    async function convertOpportunityToContract(row) {
      if (!row.id) return
      Object.assign(contractForm, defaultContract(), {
        contractName: row.title,
        contractType: row.type || '其他项目',
        customerName: row.customer,
        contactName: row.contact,
        contactPhone: row.phone,
        relatedBizType: row.type || '商机',
        relatedBizNo: row.code,
        relatedBizName: row.title,
        contractAmount: row.amount || 0,
        contractStatus: '草拟中',
        sourceOpportunityId: row.id,
        riskNote: row.nextAction || '',
        remark: `由商机 ${row.code} 转入合同草稿`
      })
      contractFiles.value = []
      contractDialog.value = true
      ElMessage.success('已生成合同草稿，保存后将写入数据库并关联商机')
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

    function openTaskLedger(row) {
      selectedTodo.value = row
      taskLedgerDrawer.value = true
    }

    function openTaskAiReply(row) {
      selectedTodo.value = row
      taskAiForm.reply = `针对“${row.title}”，建议先核实关联项目台账与${row.source}中的最新状态。${row.action}。处理结果可同步写入项目台账，并保留本次待办处理日志。`
      taskAiDialog.value = true
    }

    function openTaskHandle(row) {
      selectedTodo.value = row
      Object.assign(taskHandleForm, {
        result: isTodoHandled(row) ? '已处理' : '已处理',
        remark: row.action || row.description || '',
        finishTask: true,
        nextReminderDate: '',
        fillLedger: true,
        syncModule: true
      })
      taskHandleDialog.value = true
    }

    function confirmTaskPrototype(message) {
      ElMessage.success(message)
      taskAiDialog.value = false
      taskHandleDialog.value = false
    }

    async function confirmTaskHandle() {
      if (!selectedTodo.value) return
      appendTodoProcess(selectedTodo.value, {
        result: taskHandleForm.result,
        remark: taskHandleForm.remark,
        nextReminderDate: taskHandleForm.nextReminderDate,
        fillLedger: taskHandleForm.fillLedger,
        syncModule: taskHandleForm.syncModule,
        handledAt: new Date().toLocaleString('zh-CN', { hour12: false })
      })
      if (taskHandleForm.result === '已处理' || taskHandleForm.finishTask) {
        todoStatusMap[todoKey(selectedTodo.value)] = '已处理'
      } else {
        todoStatusMap[todoKey(selectedTodo.value)] = '待处理'
      }
      if (!isDemoToken(token.value) && selectedTodo.value?.id) {
        await api.put(`/tasks/${selectedTodo.value.id}/handle`, {
          result: taskHandleForm.finishTask ? '已处理待核实' : taskHandleForm.result,
          remark: taskHandleForm.remark,
          nextReminderDate: taskHandleForm.nextReminderDate,
          finishTask: false,
          archiveTask: false
        })
      }
      await persistTodoState(selectedTodo.value)
      if (!isDemoToken(token.value)) await loadTasks()
      ElMessage.success(taskHandleForm.result === '已处理' || taskHandleForm.finishTask ? '处理过程已保存，事项已进入已处理待归档' : '处理过程已保存，事项继续跟进')
      taskHandleDialog.value = false
    }

    function selectMenu(index) {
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
      if (index === 'operatorPatents') loadOperatorPatents()
      if (index === 'crmWorkbench') loadCrmAll()
      if (index === 'privateCustomers') loadCrmCustomers('private')
      if (index === 'publicCustomers') loadCrmCustomers('public')
      if (index === 'opportunities') {
        loadOpportunities()
      }
      if (index === 'announcements') {
        if (isDemoToken(token.value)) persistLocalRows('icoa_announcements', announcements.value)
        else loadAnnouncements()
      }
      if (index === 'contracts') loadContracts()
      if (index === 'operationTracking') loadOperationTracking()
      if (index === 'paperTrack') loadPapers()
      if (index === 'trademarkTrack') loadTrademarks()
      if (index === 'mobileTasks') loadTasks()
      if (index.startsWith('knowledge')) {
        const map = { knowledgeHome: '全部', knowledgePaper: '论文知识库', knowledgeCert: '认证知识库', knowledgeTech: '前沿技术知识库', knowledgePatent: '专利案例库', knowledgeTemplate: '制度模板库' }
        knowledgeCategory.value = map[index] || '全部'
      }
      if (index === 'systemUsers') loadSystemUsers()
      if (index === 'systemRoles') loadSystemRoles()
      if (index === 'systemPermissions') loadSystemPermissions()
      if (index === 'systemLoginLogs') loadSystemLoginLogs()
    }

    async function refreshAll() {
      if (isDemoToken(token.value)) return
      await Promise.allSettled([loadDashboard(), loadAnnouncements(), loadOpportunities(), loadProjects(), loadTasks(), loadCertifications(), loadOperatorPatents(), loadTrademarks(), loadContracts(), loadPapers(), loadExcelStaging(), loadReports(), loadWorkDailyRows(), loadWorkWeekWeather(), loadNextWeekPlanRows(), loadKnowledgeFiles()])
      await scheduleRiskNotifications()
    }

    async function loadReports() {
      if (isDemoToken(token.value)) return
      const res = await api.get('/operation-tracking')
      if (res.data.code === 200) reports.value = res.data.data
    }

    async function loadOperationTracking() {
      if (isDemoToken(token.value)) return
      await Promise.allSettled([loadReports(), loadWorkDailyRows(), loadWorkWeekWeather(), loadNextWeekPlanRows()])
    }

    async function loadWorkDailyRows() {
      if (isDemoToken(token.value)) return
      const res = await api.get('/operation-tracking/work-daily', { params: { period: workWeekLabel.value } })
      if (res.data.code !== 200) return
      weekDays.forEach(day => workDailyRows[day].splice(0, workDailyRows[day].length))
      ;(res.data.data || []).forEach(row => {
        const day = row.day || '周一'
        if (!workDailyRows[day]) workDailyRows[day] = []
        workDailyRows[day].push({ no: row.no || workDailyRows[day].length + 1, project: row.project || '', content: row.content || '', due: row.due || '' })
      })
      weekDays.forEach(day => {
        if (!workDailyRows[day].length) workDailyRows[day].push({ no: 1, project: '', content: '', due: '' })
      })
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

    async function saveWorkDailyRows() {
      const rows = weekDays.flatMap(day => (workDailyRows[day] || []).map(row => ({ day, ...row }))).filter(row => row.project || row.content)
      if (isDemoToken(token.value)) {
        ElMessage.success('工作日报已保存')
        return true
      }
      const res = await api.post('/operation-tracking/work-daily/batch', { period: workWeekLabel.value, rows })
      if (res.data.code !== 200) {
        ElMessage.warning(res.data.message || '工作日报保存失败')
        return false
      }
      ElMessage.success('工作日报已保存')
      return true
    }

    async function loadNextWeekPlanRows() {
      if (isDemoToken(token.value)) return
      const res = await api.get('/operation-tracking/next-week-plan', { params: { period: dashboardPeriodText.value } })
      if (res.data.code !== 200) return
      const rows = (res.data.data || []).map((row, index) => ({ no: row.no || index + 1, project: row.project || '', task: row.task || '', due: row.due || '', description: row.description || '' }))
      nextWeekPlanRows.value = rows.length ? rows : [{ no: 1, project: '', task: '', due: '', description: '' }]
    }

    async function saveNextWeekPlanRows() {
      const rows = nextWeekPlanRows.value.filter(row => row.project || row.task || row.description)
      if (isDemoToken(token.value)) {
        ElMessage.success('下周计划已保存')
        return true
      }
      const res = await api.post('/operation-tracking/next-week-plan/batch', { period: dashboardPeriodText.value, rows })
      if (res.data.code !== 200) {
        ElMessage.warning(res.data.message || '下周计划保存失败')
        return false
      }
      ElMessage.success('下周计划已保存')
      return true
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
      if (localStorage.getItem('icoa_announcements_migrated') === 'yes') return
      const raw = localStorage.getItem('icoa_announcements')
      if (!raw) {
        localStorage.setItem('icoa_announcements_migrated', 'yes')
        return
      }
      try {
        const rows = JSON.parse(raw)
        if (Array.isArray(rows) && rows.length) {
          for (const row of rows) await api.post('/announcements', row)
        }
        localStorage.setItem('icoa_announcements_migrated', 'yes')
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

    async function loadTasks() {
      if (isDemoToken(token.value)) return
      const [activeRes, archivedRes] = await Promise.all([
        api.get('/tasks'),
        api.get('/tasks', { params: { archived: true } })
      ])
      tasks.value = [...(activeRes.data.data || []), ...(archivedRes.data.data || [])]
      await loadTodoStates()
    }

    async function loadTodoStates() {
      if (isDemoToken(token.value)) return
      await migrateLocalTodoStates()
      const res = await api.get('/tasks/todo-states')
      if (res.data.code !== 200) return
      Object.keys(todoStatusMap).forEach(key => delete todoStatusMap[key])
      Object.keys(todoProcessMap).forEach(key => delete todoProcessMap[key])
      ;(res.data.data || []).forEach(row => {
        if (!row.todoKey) return
        todoStatusMap[row.todoKey] = row.status || '待处理'
        todoProcessMap[row.todoKey] = parseTodoProcess(row.processJson)
      })
    }

    async function migrateLocalTodoStates() {
      if (localStorage.getItem('icoa_todo_states_migrated') === 'yes') return
      const statusRows = loadLocalObject('icoa_todo_status', {})
      const processRows = loadLocalObject('icoa_todo_process', {})
      const keys = Array.from(new Set([...Object.keys(statusRows), ...Object.keys(processRows)]))
      try {
        for (const key of keys) {
          await api.post('/tasks/todo-states', {
            todoKey: key,
            status: statusRows[key] || '待处理',
            processRows: Array.isArray(processRows[key]) ? processRows[key] : []
          })
        }
        localStorage.setItem('icoa_todo_states_migrated', 'yes')
      } catch {
        ElMessage.warning('本地待办处理记录迁移失败，请稍后重新进入智能待办')
      }
    }

    async function loadCertifications() {
      if (isDemoToken(token.value)) return
      certifications.value = (await api.get('/certifications', { params: { keyword: keyword.value } })).data.data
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
        localStorage.setItem('icoa_last_excel_name', file.name)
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
      return new Promise((resolve, reject) => {
        const request = indexedDB.open('icoa-local-files', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('handles')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    }

    async function saveLastExcelHandle(handle) {
      const db = await openHandleDb()
      await new Promise((resolve, reject) => {
        const tx = db.transaction('handles', 'readwrite')
        tx.objectStore('handles').put(handle, 'projectTrackingExcel')
        tx.oncomplete = resolve
        tx.onerror = () => reject(tx.error)
      })
      db.close()
    }

    async function getLastExcelHandle() {
      const db = await openHandleDb()
      const handle = await new Promise((resolve, reject) => {
        const tx = db.transaction('handles', 'readonly')
        const request = tx.objectStore('handles').get('projectTrackingExcel')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      db.close()
      return handle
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
      await saveLastExcelHandle(handle)
      const file = await handle.getFile()
      await uploadAndSyncFile(file)
    }

    async function syncLastLocalExcel() {
      if (!window.showOpenFilePicker) {
        ElMessage.warning('当前浏览器不支持直接选择本地 Excel，请更换新版 Chrome 或 Edge 后重试')
        return
      }
      const handle = await getLastExcelHandle()
      if (!handle) {
        ElMessage.warning('还没有默认 Excel，请先选择本地 Excel 并同步')
        return
      }
      if (!await ensureReadPermission(handle)) {
        ElMessage.warning('浏览器未获得读取权限，请重新选择本地Excel')
        return
      }
      const file = await handle.getFile()
      await uploadAndSyncFile(file)
    }

    function money(value) {
      return Number(value || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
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
      costs.value = (await api.get('/costs')).data.data
    }

    async function loadFiles() {
      files.value = (await api.get('/files')).data.data
    }

    async function loadSystemUsers() {
      const [usersRes, rolesRes] = await Promise.all([
        api.get('/system/users', { params: { keyword: keyword.value } }),
        api.get('/system/roles')
      ])
      systemUsers.value = usersRes.data.data
      systemRoles.value = rolesRes.data.data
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
      if (res.data.code === 200) systemLoginLogs.value = Array.isArray(res.data.data) ? res.data.data : (res.data.data.records || [])
    }

    function openUser(row) {
      Object.assign(userForm, row ? { id: row.id, username: row.username, password: '', realName: row.real_name, phone: row.phone, email: row.email, roleCode: row.role_code, status: row.status } : { id: '', username: '', password: '', realName: '', phone: '', email: '', roleCode: 'viewer', status: 'enabled' })
      userDialog.value = true
    }

    async function saveUser() {
      if (userForm.id) await api.put(`/system/users/${userForm.id}`, userForm)
      else await api.post('/system/users', userForm)
      userDialog.value = false
      await loadSystemUsers()
    }

    async function disableUser(row) {
      await api.delete(`/system/users/${row.id}`)
      await loadSystemUsers()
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

    async function saveTask() {
      if (isDemoToken(token.value)) {
        ElMessage.success('原型已保存：待办已加入智能待办')
      } else {
        await api.post('/tasks', taskForm)
        ElMessage.success('待办已保存')
      }
      Object.assign(taskForm, { projectId: '', taskName: '', taskType: '回款异常', sourceModule: '项目台账', relatedNo: '', customerName: '', assigneeName: '', status: '待处理', priority: '中', dueDate: '', autoFillLedger: true, syncRelatedModule: true, nextReminderDate: '', description: '' })
      taskDialog.value = false
      await refreshAll()
    }

    async function finishTask(row) {
      await api.put(`/tasks/${row.id}/finish`)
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
      await api.delete(`/certifications/${row.id}`)
      await refreshAll()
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
        ElMessage.warning('请先保存运营商专利信息，再上传档案资料')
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
        window.open(/^https?:\/\//.test(url) ? url : `${appOrigin}${url}`, '_blank')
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
      const dialogs = [opportunityDialog, announcementDialog, permissionDialog, roleDialog, userDialog, paperDialog, trademarkDialog, contractDialog, operatorPatentDialog, certDialog, projectDialog, taskDialog, periodDialog, costDialog]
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
        if (mobileTasks.value.length) notifications.push({ id: 3, title: '智能待办', body: `您有 ${mobileTasks.value.length} 项待处理任务`, schedule: { at: new Date(Date.now() + 11000) } })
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
      if (token.value) refreshAll()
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
        navigator.serviceWorker.addEventListener('message', event => {
          if (event.data?.type === 'ICOA_CACHE_PURGED' && !sessionStorage.getItem('icoa_cache_refresh_done')) {
            sessionStorage.setItem('icoa_cache_refresh_done', 'yes')
            window.location.reload()
          }
        })
        navigator.serviceWorker.register('/icoa/sw.js').catch(() => {})
      }
    })

    return { token, user, permissions, can, canUseAi, active, appLogo, aiAssistantIcon, appVersions, appDownloadUrl, showMobileGuide, guidePage, finishGuide, nextGuide, biometricEnabled, biometricAvailable, biometricLogin, enableBiometricLogin, disableBiometricLogin, mobilePageTitle, mobileCanBack, mobileSlideDirection, mobileTrendBars, mobileContractFilter, filteredMobileContracts, notificationsEnabled, mobileTasks, handledMobileTasks, archivedMobileTasks, desktopTodoRows, mobileReviewAlerts, unpaidProjects, dashboardPeriod, dashboardPeriodDraft, dashboardYears, quarterOptions, monthOptions, dashboardPeriodText, periodDialog, summaryFilters, activeSummaryType, overviewDrilldownType, overviewDrilldownTitle, overviewSubjectRows, overviewDetailRows, categoryChartMax, categoryChartScale, filteredSummaryCards, desktopSummaryCards, useUnifiedProjectChart, unifiedProjectChartRows, projectOverviewTotal, projectOverviewActiveTypes, projectOverviewDonutStyle, activeSummaryChartRows, desktopPatentRows, filteredDrilldownRows, dashboardClockInfo, dashboardWeather, aiOpen, assistantVisible, aiQuestion, aiSending, aiMessages, aiSuggestions, reportMode, aiReportDraftVisible, reportScope, intelligentTodoStats, activeIntelligentTodoStats, intelligentTodos, activeIntelligentTodos, handledIntelligentTodos, archivedIntelligentTodos, dashboardIntelligentTodos, reportDraftSections, reportCenterTab, operationReportKind, workReportVisible, nextWeekPlanVisible, reportDataSources, weekDays, workDailyRows, workWeekLabel, workDayMetas, changeWorkWeek, resetWorkWeek, nextWeekPlanRows, canManageOperationReports, operationReportTitle, operationStats, opportunityStageReportRows, operatorPatentCarrierRows, operationReportSections, workReportSections, nextWeekPlanSections, activeGeneratedTitle, generateOperationReport, generateWorkReport, generateNextWeekPlan, addWorkDailyRow, removeWorkDailyRow, addNextWeekPlanRow, removeNextWeekPlanRow, saveWorkDailyRows, saveNextWeekPlanRows, saveGeneratedReport, previewGeneratedReport, exportGeneratedReport, exportSavedReport, reports, filteredReports, reportArchiveRows, reportViewDialog, reportEditDialog, selectedReport, reportEditForm, knowledgeKeyword, knowledgeCategories, knowledgeCategory, knowledgeFiles, filteredKnowledgeFiles, knowledgeUploadDialog, knowledgePreviewDialog, selectedKnowledgeFile, knowledgeUploadFile, knowledgeUploadForm, isSystemAdmin, canManageAnnouncements, announcements, announcementDialog, announcementForm, selectedAnnouncement, publishedAnnouncements, dashboardAnnouncementRows, openAnnouncement, saveAnnouncement, deleteAnnouncement, viewAnnouncement, crmCustomerKeyword, privateCustomers, publicCustomers, crmCustomerDialog, crmCustomerPool, crmCustomerForm, crmReleaseDialog, crmReleaseTarget, crmReleaseForm, crmImportDialog, crmImportLoading, crmImportBatch, crmImportBatches, crmImportStrategy, crmCustomerStats, crmTodayFollowRows, crmHighIntentRows, crmOverdueReleaseRows, loadCrmCustomers, loadCrmAll, openCrmCustomer, saveCrmCustomer, claimCrmCustomer, openReleaseCrmCustomer, releaseCrmCustomer, autoReleaseOverdueCustomers, openCrmImport, downloadCrmImportTemplate, previewCrmImport, viewCrmImportBatch, confirmCrmImport, opportunityKeyword, opportunityStageFilter, opportunityView, opportunityDialog, opportunityStages, opportunities, opportunityForm, opportunityStats, opportunityFunnel, opportunityQuoteRows, opportunityNegotiationRows, filteredOpportunities, dashboardOpportunityRows, openOpportunity, saveOpportunity, convertOpportunity, convertOpportunityToContract, deleteOpportunity, handleOpportunityAttachmentChange, downloadOpportunityAttachments, removeOpportunityAttachment, persistLocalRows, todoStatus, todoProcessRows, isTodoHandled, isTodoArchived, markTodoHandled, archiveTodo, restoreTodo, projectType, projectTypes, certificationSubjectOptions, splitCertificationSubjects, loading, loginForm, loginTimeText, dashboard, projects, projectSummary, tasks, certifications, operatorPatents, operatorPatentSummary, operatorPatentFiles, trademarks, trademarkSummary, trademarkFiles, contracts, contractSummary, contractFiles, papers, paperSummary, projectFiles, paperFiles, certFiles, stagingFiles, syncLogs, showSyncLogs, costs, files, systemUsers, systemRoles, systemPermissions, systemLoginLogs, selectedRolePermissions, keyword, lastExcelName, projectDialog, taskDialog, taskLedgerDrawer, taskAiDialog, taskHandleDialog, selectedTodo, certDialog, operatorPatentDialog, trademarkDialog, contractDialog, paperDialog, costDialog, userDialog, roleDialog, permissionDialog, projectForm, taskForm, taskAiForm, taskHandleForm, certForm, operatorPatentForm, trademarkForm, contractForm, paperForm, costForm, userForm, roleForm, projectOptions, login, logout, selectMenu, openMobilePage, goMobileBack, onMobileTouchStart, onMobileTouchMove, onMobileTouchEnd, enableNotifications, shareOverview, callPhone, refreshAll, loadOpportunities, loadProjects, loadCertifications, loadOperatorPatents, loadTrademarks, loadContracts, loadPapers, loadExcelStaging, loadSystemUsers, loadSystemRoles, loadSystemPermissions, loadSystemLoginLogs, openPeriodDialog, confirmDashboardPeriod, sendAiQuestion, generateAiReportDraft, saveReportDraft, submitReport, viewReport, editReport, saveReportEdit, deleteReport, previewCurrentReport, openKnowledgeUpload, handleKnowledgeFileChange, saveKnowledgeUpload, previewKnowledge, downloadKnowledge, canDeleteKnowledge, deleteKnowledge, changeDashboardPeriod, syncLatestExcel, syncExcelFile, downloadProjectReport, downloadStagingFile, uploadStagingExcel, uploadAndSyncStagingExcel, chooseLocalExcelAndSync, syncLastLocalExcel, money, progressTagType, selectSummaryType, clearSummaryType, openOverviewDrilldown, toggleSummaryType, drilldownRows, barWidth, reviewTagType, reviewClass, daysLeftText, openProject, saveProject, deleteProject, saveTask, finishTask, openTaskLedger, openTaskAiReply, openTaskHandle, confirmTaskPrototype, confirmTaskHandle, openCert, saveCert, deleteCert, openOperatorPatent, saveOperatorPatent, deleteOperatorPatent, loadOperatorPatentFiles, uploadOperatorPatentFile, uploadDisclosureFile, uploadSearchReportFile, uploadOtherPatentFile, deleteOperatorPatentFile, openTrademark, saveTrademark, deleteTrademark, uploadTrademarkEntrust, uploadTrademarkLicense, uploadTrademarkPattern, uploadTrademarkReceipt, uploadTrademarkAcceptance, uploadTrademarkCertificate, uploadTrademarkOther, deleteTrademarkFile, openContract, saveContract, deleteContract, loadContractFiles, uploadContractScan, uploadContractOrder, uploadContractInvoice, uploadContractPayment, uploadContractAcceptance, uploadContractOther, deleteContractFile, loadBusinessFiles, uploadProjectApply, uploadProjectSource, uploadProjectManual, uploadProjectDisclosure, uploadProjectSearch, uploadProjectDelivery, uploadProjectAcceptance, uploadProjectOther, deleteProjectFile, uploadPaperDraft, uploadPaperPublication, uploadPaperIndex, uploadPaperOther, deletePaperFile, uploadCertOrder, uploadPaperAcceptance, uploadPaperPublication, uploadPaperIndex, uploadPaperOther, deletePaperFile, uploadCertOrder, uploadCertApply, uploadCertPlan, uploadCertCertificate, uploadCertReview, uploadCertRectification, uploadCertOther, deleteCertFile, openFileUrl, openPaper, savePaper, deletePaper, saveCost, uploadFile, importExcel, openUser, saveUser, disableUser, resetUserPassword, openRole, saveRole, editRolePermissions, saveRolePermissions }
  },
  template: `
  <section v-if="showMobileGuide" class="mobile-guide mobile-only">
    <div class="guide-brand"><img :src="appLogo" alt="亿动优创" /><strong>运营管理平台</strong></div>
    <div class="guide-visual" :class="'guide-' + guidePage">
      <el-icon v-if="guidePage===0"><DataBoard /></el-icon>
      <el-icon v-else-if="guidePage===1"><Bell /></el-icon>
      <el-icon v-else><Pointer /></el-icon>
    </div>
    <h1>{{ ['经营数据随身掌握', '关键事项及时预警', '指纹验证安心进入'][guidePage] }}</h1>
    <p>{{ ['项目、合同、回款和趋势汇总在一处查看', '认证年审和运营商专利动态即时跟进', '在“我的”中开启指纹登录，访问更便捷'][guidePage] }}</p>
    <div class="guide-dots"><i v-for="index in 3" :key="index" :class="{active: guidePage===index-1}"></i></div>
    <button class="guide-next" type="button" @click="nextGuide">{{ guidePage===2 ? '进入平台' : '下一步' }}</button>
    <button v-if="guidePage<2" class="guide-skip" type="button" @click="finishGuide">跳过</button>
  </section>
  <div v-else-if="!token" class="login-page">
    <section class="login-visual">
      <div class="login-time">{{ loginTimeText }}</div>
      <div class="login-brand-center">
        <div class="login-logo brand-logo"><img :src="appLogo" alt="亿动优创" /></div>
        <h1 class="login-platform">公司项目运营与成果资产管理系统</h1>
        <div class="login-brand-desc">亿动优创 WORLDWEMOON · 项目运营管理平台</div>
      </div>
      <div class="login-support">技术支持：WORLDWE信息技术研究中心<br />技术联系人：魏世杰&nbsp;&nbsp;联系电话：13389183057</div>
    </section>
    <section class="login-panel">
      <div class="login-card">
        <div class="login-card-logo"><img :src="appLogo" alt="亿动优创" /></div>
        <h1>欢迎登录</h1>
        <p class="login-subtitle">运营台账 · 成果资产 · 回款跟踪</p>
        <el-form :model="loginForm" label-position="top" @keyup.enter="login">
          <el-form-item label="项目编号">
            <el-input class="login-input-wrap" model-value="WORLDWEMOON" disabled>
              <template #prefix><el-icon><Search /></el-icon></template>
            </el-input>
          </el-form-item>
          <el-form-item label="账号">
            <el-input class="login-input-wrap" v-model="loginForm.username">
              <template #prefix><el-icon><User /></el-icon></template>
            </el-input>
          </el-form-item>
          <el-form-item label="密码">
            <el-input class="login-input-wrap" v-model="loginForm.password" type="password" show-password>
              <template #prefix><el-icon><Lock /></el-icon></template>
            </el-input>
          </el-form-item>
          <el-button class="login-main-btn" :loading="loading" @click="login"><el-icon><Right /></el-icon>登录</el-button>
        </el-form>
        <button v-if="biometricEnabled" class="biometric-login mobile-only" type="button" @click="biometricLogin"><el-icon><Pointer /></el-icon>指纹登录</button>
        <button class="register-btn" type="button">注册</button>
        <div class="login-links"><span>服务商管理端</span><span>手机号登录</span><span>第三方登录</span><span>账号登录</span></div>
      </div>
    </section>
  </div>

  <el-container v-else class="app-shell">
    <header v-if="active!=='mobileProfile'" class="mobile-appbar mobile-only" :class="{'mobile-page-titlebar': active!=='dashboard'}">
      <button v-if="mobileCanBack" class="mobile-back" type="button" title="返回" @click="goMobileBack"><el-icon><ArrowLeft /></el-icon></button>
      <template v-if="active==='dashboard'">
        <img :src="appLogo" alt="亿动优创" />
        <div><strong>亿动优创</strong><span>运营管理平台</span></div>
        <button class="mobile-notice" type="button" title="智能待办" @click="openMobilePage('mobileTasks')"><el-icon><Bell /></el-icon><em v-if="mobileTasks.length">{{ mobileTasks.length }}</em></button>
      </template>
      <strong v-else class="mobile-current-title">{{ mobilePageTitle }}</strong>
    </header>
    <el-aside width="220px">
      <div class="brand">
        <div class="brand-mark brand-logo"><img :src="appLogo" alt="亿动优创" /></div>
        <div>
          <strong>亿动优创</strong>
          <span>WORLDWEMOON</span>
        </div>
      </div>
        <el-menu :default-active="active" @select="selectMenu">
        <el-menu-item v-if="can('dashboard:view')" index="dashboard"><el-icon><DataBoard /></el-icon>运营大屏</el-menu-item>
        <el-sub-menu v-if="isSystemAdmin || can('crm:view') || can('opportunities:view')" index="crmManage">
          <template #title><el-icon><TrendCharts /></el-icon>商机管理</template>
          <el-menu-item v-if="isSystemAdmin || can('crm:view')" index="crmWorkbench">电销行动台</el-menu-item>
          <el-menu-item v-if="isSystemAdmin || can('crm:view')" index="privateCustomers">私域客户档案</el-menu-item>
          <el-menu-item v-if="isSystemAdmin || can('crm:view')" index="publicCustomers">公海客户池</el-menu-item>
          <el-menu-item v-if="isSystemAdmin || can('opportunities:view')" index="opportunities">商机管理</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="projectTrack">
          <template #title><el-icon><FolderOpened /></el-icon>项目跟踪</template>
          <el-menu-item v-if="can('projects:view')" index="projects">项目台账</el-menu-item>
          <el-menu-item v-if="can('projects:view')" index="softTrack">软著跟踪</el-menu-item>
          <el-menu-item v-if="can('paper:view')" index="paperTrack">论文跟踪</el-menu-item>
          <el-menu-item v-if="can('projects:view')" index="patentTrack">专利跟踪</el-menu-item>
          <el-menu-item v-if="can('trademark:view') || can('projects:view')" index="trademarkTrack">商标跟踪</el-menu-item>
          <el-menu-item v-if="can('cert:view')" index="certifications">认证跟踪</el-menu-item>
          <el-menu-item v-if="can('projects:view')" index="otherTrack">其他项目跟踪</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="topicTrack">
          <template #title><el-icon><Document /></el-icon>专题跟踪</template>
          <el-menu-item v-if="can('operatorPatent:view')" index="operatorPatents">运营商专利专题</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="operationTrack">
          <template #title><el-icon><Tickets /></el-icon>运营事务</template>
          <el-menu-item index="announcements">运营事务通知</el-menu-item>
          <el-menu-item v-if="can('operationTracking:view') || can('reports:view') || isSystemAdmin" index="operationTracking">运营事务跟踪</el-menu-item>
          <el-menu-item index="mobileTasks">智能待办</el-menu-item>
          <el-menu-item v-if="can('contracts:view')" index="contracts">合同管理</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="knowledgeManage">
          <template #title><el-icon><Collection /></el-icon>知识管理</template>
          <el-menu-item index="knowledgeHome">知识库</el-menu-item>
          <el-menu-item index="appDownloads">移动端下载</el-menu-item>
        </el-sub-menu>
        <el-sub-menu v-if="can('system:view')" index="system">
          <template #title><el-icon><Setting /></el-icon>系统管理</template>
          <el-menu-item index="systemUsers">用户管理</el-menu-item>
          <el-menu-item index="systemRoles">角色管理</el-menu-item>
          <el-menu-item index="systemPermissions">权限管理</el-menu-item>
          <el-menu-item index="systemLoginLogs">登录日志</el-menu-item>
        </el-sub-menu>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header>
        <div class="header-title">
          <strong>公司项目运营与成果资产管理系统</strong>
          <span>项目台账 · 成果资产 · 合同回款 · 年审预警</span>
        </div>
        <div class="header-spacer"></div>
        <div class="dashboard-header-clock">
          <div class="dashboard-time-copy">
            <strong>{{ dashboardClockInfo.time }}</strong>
            <span>{{ dashboardClockInfo.date }}</span>
          </div>
          <i class="dashboard-status-divider"></i>
          <div class="dashboard-weather-copy">
            <div class="weather-symbol">☁</div>
            <div>
              <strong>多云 <span>28°C</span></strong>
              <em>{{ dashboardClockInfo.weekday }} · {{ dashboardWeather.city || '中国陕西省西安市雁塔区' }}</em>
            </div>
          </div>
        </div>
        <button class="header-notice-btn" type="button" title="运营提醒">
          <el-icon><Bell /></el-icon>
          <span>{{ activeIntelligentTodos.length || 0 }}</span>
        </button>
        <div class="user-chip">
          <div class="user-avatar">{{ (user?.real_name || user?.username || '管').slice(0, 1) }}</div>
          <div>
            <strong>{{ user?.real_name || user?.username }}</strong>
            <span>{{ user?.role_code || 'admin' }}</span>
          </div>
          <el-icon class="user-chip-arrow"><ArrowDown /></el-icon>
        </div>
        <el-button class="logout-btn" @click="logout"><el-icon><SwitchButton /></el-icon>退出</el-button>
      </el-header>
      <el-main class="mobile-swipe-surface" :class="mobileSlideDirection ? 'mobile-slide-' + mobileSlideDirection : ''" @touchstart.passive="onMobileTouchStart" @touchmove.passive="onMobileTouchMove" @touchend="onMobileTouchEnd">
        <section v-if="active==='dashboard'" class="dashboard-page">
          <div class="screen-title">
            <div>
              <h1>运营大屏</h1>
              <p>合同金额、采购额、净销售额、未回款额跟随当前筛选周期统计</p>
            </div>
            <div class="title-actions dashboard-period-controls">
              <el-radio-group v-model="dashboardPeriod.mode" @change="changeDashboardPeriod(dashboardPeriod)">
                <el-radio-button label="all">全部</el-radio-button>
                <el-radio-button label="year">按年</el-radio-button>
                <el-radio-button label="quarter">按季度</el-radio-button>
                <el-radio-button label="month">按月</el-radio-button>
              </el-radio-group>
              <el-select v-if="dashboardPeriod.mode !== 'all'" v-model="dashboardPeriod.year" class="period-inline-select" @change="changeDashboardPeriod(dashboardPeriod)">
                <el-option v-for="year in dashboardYears" :key="year" :label="year + '年'" :value="year" />
              </el-select>
              <el-select v-if="dashboardPeriod.mode === 'quarter'" v-model="dashboardPeriod.quarter" class="period-inline-select" @change="changeDashboardPeriod(dashboardPeriod)">
                <el-option v-for="quarter in quarterOptions" :key="quarter" :label="'第' + quarter + '季度'" :value="quarter" />
              </el-select>
              <el-select v-if="dashboardPeriod.mode === 'month'" v-model="dashboardPeriod.month" class="period-inline-select" @change="changeDashboardPeriod(dashboardPeriod)">
                <el-option v-for="month in monthOptions" :key="month" :label="month + '月'" :value="month" />
              </el-select>
              <el-tag effect="dark" type="info">当前周期：{{ dashboardPeriodText }}</el-tag>
            </div>
          </div>
          <div class="mobile-period-switch mobile-only">
            <button :class="{active: dashboardPeriod.mode==='month'}" @click="changeDashboardPeriod({...dashboardPeriod, mode:'month'})">本月</button>
            <button :class="{active: dashboardPeriod.mode==='quarter'}" @click="changeDashboardPeriod({...dashboardPeriod, mode:'quarter'})">本季</button>
            <button :class="{active: dashboardPeriod.mode==='year'}" @click="changeDashboardPeriod({...dashboardPeriod, mode:'year'})">本年</button>
          </div>
          <div class="mobile-period-detail mobile-only">
            <button type="button" @click="openPeriodDialog">{{ dashboardPeriod.year }}年 <el-icon><ArrowDown /></el-icon></button>
            <button type="button" @click="openPeriodDialog">第{{ dashboardPeriod.quarter }}季度 <el-icon><ArrowDown /></el-icon></button>
            <button type="button" @click="openPeriodDialog">{{ dashboardPeriod.month }}月 <el-icon><ArrowDown /></el-icon></button>
          </div>
          <div class="overview-strip desktop-overview">
            <div class="overview-card clickable" :class="{active:overviewDrilldownType==='projectTotal'}" @click="openOverviewDrilldown('projectTotal')"><label>项目总数</label><b>{{ dashboard.projectTotal || 0 }}</b><small>点击钻取科目明细</small></div>
            <div class="overview-card clickable" :class="{active:overviewDrilldownType==='salesTotal'}" @click="openOverviewDrilldown('salesTotal')"><label>销售总额</label><b>{{ money(dashboard.projectAmount) }}</b><small>口径：合同金额</small></div>
            <div class="overview-card clickable" :class="{active:overviewDrilldownType==='purchaseTotal'}" @click="openOverviewDrilldown('purchaseTotal')"><label>采购额</label><b>{{ money(dashboard.purchaseAmount) }}</b><small>按项目采购成本汇总</small></div>
            <div class="overview-card clickable" :class="{active:overviewDrilldownType==='netSalesTotal'}" @click="openOverviewDrilldown('netSalesTotal')"><label>净销售额</label><b>{{ money(dashboard.netSalesAmount) }}</b><small>销售总额 - 采购额</small></div>
            <div class="overview-card clickable warn" :class="{active:overviewDrilldownType==='unpaidTotal'}" @click="openOverviewDrilldown('unpaidTotal')"><label>未回款额</label><b>{{ money(dashboard.unpaidAmount) }}</b><small>销售总额 - 已回款</small></div>
            <div class="overview-card clickable opportunity" @click="selectMenu('opportunities')"><label>商机线索</label><b>{{ opportunityStats.leads || 0 }}</b><small>跟进中商机 {{ opportunityStats.active || 0 }} 项</small></div>
          </div>
          <section v-if="overviewDrilldownType" class="panel overview-drill-panel desktop-only">
            <div class="panel-title-row"><div><h2>{{ overviewDrilldownTitle }}</h2><span class="muted-text">按论文、软著、认证、专利、其他科目钻取，保留当前筛选周期</span></div><el-button text @click="overviewDrilldownType=''">收起</el-button></div>
            <div class="overview-subject-grid">
              <article v-for="row in overviewSubjectRows" :key="'overview-' + row.subject">
                <header><strong>{{ row.subject }}</strong><el-tag size="small">{{ row.projectCount }}项</el-tag></header>
                <div><span>销售</span><b>{{ money(row.salesAmount) }}</b></div>
                <div><span>采购</span><b>{{ money(row.purchaseAmount) }}</b></div>
                <div><span>净销售</span><b>{{ money(row.netSalesAmount) }}</b></div>
                <div><span>未回款</span><b class="danger">{{ money(row.unpaidAmount) }}</b></div>
              </article>
            </div>
            <el-table :data="overviewDetailRows" stripe class="overview-detail-table">
              <el-table-column prop="project_no" label="项目编号" width="130" />
              <el-table-column prop="subject" label="科目" width="90" />
              <el-table-column prop="customer_name" label="客户名称" min-width="160" show-overflow-tooltip />
              <el-table-column prop="project_name" label="项目名称" min-width="220" show-overflow-tooltip />
              <el-table-column prop="contract_amount" label="合同金额" width="120" align="right"><template #default="{row}">{{ money(row.contract_amount || row.project_amount) }}</template></el-table-column>
              <el-table-column prop="purchase_amount" label="采购额" width="110" align="right"><template #default="{row}">{{ money(row.purchase_amount) }}</template></el-table-column>
              <el-table-column prop="net_sales_amount" label="净销售额" width="120" align="right"><template #default="{row}">{{ money(row.net_sales_amount) }}</template></el-table-column>
              <el-table-column prop="unpaid_amount" label="未回款" width="110" align="right"><template #default="{row}"><span class="warn-money">{{ money(row.unpaid_amount) }}</span></template></el-table-column>
              <el-table-column prop="current_stage" label="状态" width="120" />
              <el-table-column prop="owner_name" label="负责人" width="100" />
            </el-table>
          </section>
          <div class="overview-strip mobile-overview mobile-only">
            <div class="mobile-kpi project"><el-icon><FolderOpened /></el-icon><label>项目总数</label><b>{{ dashboard.projectTotal || projects.length || 0 }}</b><small>个</small></div>
            <div class="mobile-kpi unpaid"><el-icon><Tickets /></el-icon><label>待回款</label><b>{{ money(dashboard.unpaidAmount) }}</b><small>元</small></div>
            <div class="mobile-kpi paid"><el-icon><Wallet /></el-icon><label>本期到账</label><b>{{ money(dashboard.paymentAmount) }}</b><small>元</small></div>
            <div class="mobile-kpi todo"><el-icon><Bell /></el-icon><label>待处理</label><b>{{ mobileTasks.length }}</b><small>项</small></div>
          </div>
          <section class="mobile-trend-panel mobile-only">
            <div class="mobile-panel-head"><strong>回款趋势 <small>（万元）</small></strong><span>按月 <el-icon><ArrowDown /></el-icon></span></div>
            <div class="mobile-trend-graph">
              <span>120</span><span>90</span><span>60</span><span>30</span><span>0</span>
              <div class="trend-bars" aria-label="月度回款柱状图">
                <div v-for="item in mobileTrendBars" :key="item.month" class="trend-bar-item" :style="{'--bar-height': item.value / 120 * 100 + '%'}">
                  <b>{{ item.value }}</b>
                  <i :style="{height: item.value / 120 * 100 + '%'}"></i>
                </div>
              </div>
            </div>
            <div class="trend-months"><span v-for="item in mobileTrendBars" :key="item.month">{{ item.month }}</span></div>
          </section>
          <section class="mobile-alert-panel mobile-only">
            <div class="mobile-panel-head"><strong>认证年审预警</strong><el-button text @click="openMobilePage('certifications')">查看全部</el-button></div>
            <article v-for="row in mobileReviewAlerts.slice(0, 2)" :key="'review-' + row.id" class="mobile-alert danger" @click="openCert(row)">
              <div><strong>{{ row.certified_company }}</strong><span>认证年审 · {{ row.next_review_date }}</span></div>
              <b>{{ daysLeftText(row.days_left) }}</b>
            </article>
            <div v-if="!mobileReviewAlerts.length" class="mobile-empty">当前没有年审预警事项</div>
          </section>
          <section class="mobile-patent-panel mobile-only">
            <div class="mobile-panel-head"><strong>运营商专利动态</strong><el-button text @click="openMobilePage('operatorPatents')">更多动态</el-button></div>
            <article v-for="row in (dashboard.operatorPatentRecent || []).slice(0, 2)" :key="'patent-' + row.id" class="mobile-patent" @click="openOperatorPatent(row)">
              <div><strong>{{ row.patent_name }}</strong><span>{{ row.operator_customer || '运营商客户' }} · {{ row.current_progress || row.disclosure_status }}</span></div>
              <el-tag size="small" type="primary">{{ row.payment_status || '跟进中' }}</el-tag>
            </article>
            <div v-if="!(dashboard.operatorPatentRecent || []).length" class="mobile-empty">暂无最新专利动态</div>
          </section>
          <div class="mobile-actions mobile-only">
            <button type="button" @click="openProject()"><el-icon><UserFilled /></el-icon><span>新增项目</span></button>
            <button type="button" @click="openMobilePage('contracts')"><el-icon><Tickets /></el-icon><span>合同回款</span></button>
            <button type="button" @click="openMobilePage('operatorPatents')"><el-icon><Document /></el-icon><span>专利动态</span></button>
            <button type="button" @click="openMobilePage('mobileTasks')"><el-icon><List /></el-icon><span>全部待办</span></button>
          </div>
          <div class="dashboard-top-info-grid desktop-only">
            <section class="panel dashboard-announcement-panel top-info-panel">
              <div class="panel-title-row"><div><h2>运营事务通知</h2><span class="muted-text">规范日常运营管理，保障业务有序开展</span></div><el-button v-if="canManageAnnouncements" text @click="selectMenu('announcements')">通知管理</el-button></div>
              <div class="opportunity-mini-kpis todo-mini-kpis">
                <article class="primary"><label>已发布</label><b>{{ publishedAnnouncements.length }}</b></article>
                <article class="warning"><label>置顶通知</label><b>{{ publishedAnnouncements.filter(row => row.pinned).length }}</b></article>
                <article class="danger"><label>草稿</label><b>{{ announcements.filter(row => row.status==='草稿').length }}</b></article>
              </div>
              <div class="dashboard-announcement-list todo-preview-list">
                <article v-for="row in dashboardAnnouncementRows" :key="'dash-top-ann-' + row.title" class="announcement-row" @click="viewAnnouncement(row)">
                  <div><strong>{{ row.title }}</strong><span>{{ row.summary }}</span></div><el-tag v-if="row.pinned" size="small" type="warning">置顶</el-tag>
                </article>
                <div v-if="!dashboardAnnouncementRows.length" class="empty-state">暂无已发布运营事务通知</div>
              </div>
            </section>
            <section class="panel dashboard-opportunity-panel top-info-panel">
              <div class="panel-title-row"><div><h2>商机中心</h2><span class="muted-text">商机线索、近期跟进和预计金额</span></div><el-button text @click="selectMenu('opportunities')">进入</el-button></div>
              <div class="opportunity-mini-kpis">
                <article><label>商机线索</label><b>{{ opportunityStats.leads }}</b></article>
                <article><label>跟进中</label><b>{{ opportunityStats.active }}</b></article>
                <article><label>预测金额</label><b>{{ money(opportunityStats.weighted) }}</b></article>
              </div>
              <div class="dashboard-opportunity-list">
                <article v-for="row in dashboardOpportunityRows" :key="'dash-top-opp-' + row.code" @click="openOpportunity(row)">
                  <div><strong>{{ row.title }}</strong><span>{{ row.customer }} · {{ row.stage }} · {{ row.nextDate || '未设置跟进日' }}</span></div><b>{{ money(row.amount) }}</b>
                </article>
                <div v-if="!dashboardOpportunityRows.length" class="empty-state">暂无跟进中商机</div>
              </div>
            </section>
            <section class="panel todo-panel compact-todo-panel top-info-panel" @click="openMobilePage('mobileTasks')">
              <div class="panel-title-row"><div><h2>智能待办</h2><span class="muted-text">自动采集台账、合同、回款和材料风险</span></div><el-button text @click.stop="openMobilePage('mobileTasks')">全部</el-button></div>
              <div class="todo-ai-note">
                <strong>AI分析摘要</strong>
                <span>本周期新增7项待办，其中回款异常2项、交付临期3项。建议优先处理年审逾期和已交付未回款事项。</span>
              </div>
              <div class="todo-risk-grid">
                <article v-for="item in activeIntelligentTodoStats" :key="'top-' + item.name" :class="item.level"><strong>{{ item.count }}</strong><span>{{ item.name }}</span></article>
              </div>
              <div class="smart-todo-list">
                <article v-for="row in dashboardIntelligentTodos" :key="'top-' + row.title">
                  <header><strong>{{ row.title }}</strong><el-tag size="small" :type="row.priority==='高' ? 'danger' : 'warning'">{{ row.priority }}</el-tag></header>
                  <p>{{ row.project }}</p>
                  <div><span>{{ row.source }}</span><b>{{ row.due }}</b></div>
                </article>
                <div v-if="!dashboardIntelligentTodos.length" class="empty-state">暂无待处理智能待办</div>
              </div>
            </section>
          </div>
          <div class="dashboard-main-grid full-summary-layout desktop-only">
          <section class="panel dashboard-section">
            <div class="panel-title-row">
              <h2>论文、软著、认证、专利、商标、其他项目总览</h2>
              <span class="muted-text">仅统计项目数量，Y轴单位为项</span>
            </div>
            <div class="summary-filter-tags">
              <el-tag :effect="activeSummaryType === '' ? 'dark' : 'plain'" class="summary-filter-tag" @click="clearSummaryType">全部</el-tag>
              <el-tag v-for="type in projectTypes" :key="type" :effect="activeSummaryType === type ? 'dark' : 'plain'" class="summary-filter-tag" @click="selectSummaryType(type)">{{ type }}</el-tag>
            </div>
            <div class="project-overview-visual desktop-only" aria-label="六类项目数量图形总览">
              <div class="project-overview-donut-card">
                <div class="project-overview-donut" :style="projectOverviewDonutStyle">
                  <div>
                    <strong>{{ projectOverviewTotal }}</strong>
                    <span>六类项目总数</span>
                  </div>
                </div>
                <div class="project-overview-kpis">
                  <article><label>项目总数</label><b>{{ projectOverviewTotal }} 项</b></article>
                  <article><label>有数据分类</label><b>{{ projectOverviewActiveTypes }} 类</b></article>
                </div>
                <div class="project-overview-legend">
                  <span v-for="item in unifiedProjectChartRows" :key="'overview-legend-' + item.name" :class="'tone-' + item.tone"><i></i>{{ item.name }} {{ item.projectCount || 0 }}项</span>
                </div>
              </div>
              <div class="project-overview-bars">
                <div class="overview-chart-legend">
                  <span><i class="count"></i>项目数量</span>
                </div>
                <div class="overview-chart-grid">
                  <div v-for="tick in categoryChartScale" :key="'overview-tick-' + tick" class="overview-y-tick"><span>{{ tick }}</span></div>
                  <button
                    v-for="item in unifiedProjectChartRows"
                    :key="'overview-bar-' + item.name"
                    class="overview-bar-item"
                    :class="['tone-' + item.tone, {active: activeSummaryType===item.name, empty: item.isEmpty}]"
                    :style="{'--count-height': item.barHeight}"
                    :title="item.name + ': ' + (item.projectCount || 0) + '项'"
                    @click="toggleSummaryType(item.name)"
                  >
                    <div class="overview-bar-stack">
                      <span class="count-bar"><b>{{ item.projectCount || 0 }}</b></span>
                    </div>
                    <strong>{{ item.name }}</strong>
                  </button>
                </div>
              </div>
            </div>
          </section>
          <section class="panel todo-panel compact-todo-panel">
            <div class="panel-title-row"><div><h2>智能待办</h2><span class="muted-text">自动采集台账、合同、回款和材料风险</span></div><el-button text @click="openMobilePage('mobileTasks')">全部</el-button></div>
            <div class="todo-ai-note">
              <strong>AI分析摘要</strong>
              <span>本周期新增7项待办，其中回款异常2项、交付临期3项。建议优先处理年审逾期和已交付未回款事项。</span>
            </div>
            <div class="todo-risk-grid">
              <article v-for="item in intelligentTodoStats" :key="item.name" :class="item.level"><strong>{{ item.count }}</strong><span>{{ item.name }}</span></article>
            </div>
            <div class="smart-todo-list">
              <article v-for="row in activeIntelligentTodos" :key="row.title">
                <header><strong>{{ row.title }}</strong><el-tag size="small" :type="row.priority==='高' ? 'danger' : 'warning'">{{ row.priority }}</el-tag></header>
                <p>{{ row.project }}</p>
                <div><span>{{ row.source }}</span><b>{{ row.due }}</b></div>
                <em>原因：{{ row.reason }}</em>
                <footer><small>建议：{{ row.action }}</small><button type="button">处理</button></footer>
              </article>
            </div>
            <button class="todo-answer-btn" type="button" @click="openMobilePage('mobileTasks')">进入智能待办并回填台账</button>
          </section>
          <section class="panel dashboard-announcement-panel top-info-panel">
            <div class="panel-title-row"><div><h2>运营事务通知</h2><span class="muted-text">规范日常运营管理，保障业务有序开展</span></div><el-button v-if="canManageAnnouncements" text @click="selectMenu('announcements')">通知管理</el-button></div>
            <div class="opportunity-mini-kpis todo-mini-kpis">
              <article class="primary"><label>已发布</label><b>{{ publishedAnnouncements.length }}</b></article>
              <article class="warning"><label>置顶通知</label><b>{{ publishedAnnouncements.filter(row => row.pinned).length }}</b></article>
              <article class="danger"><label>草稿</label><b>{{ announcements.filter(row => row.status==='草稿').length }}</b></article>
            </div>
            <div class="dashboard-announcement-list todo-preview-list">
              <article v-for="row in dashboardAnnouncementRows" :key="'dash-ann-' + row.title" class="announcement-row" @click="viewAnnouncement(row)">
                <div><strong>{{ row.title }}</strong><span>{{ row.summary }}</span></div><el-tag v-if="row.pinned" size="small" type="warning">置顶</el-tag>
              </article>
              <div v-if="!dashboardAnnouncementRows.length" class="empty-state">暂无已发布运营事务通知</div>
            </div>
          </section>
          <section class="panel dashboard-opportunity-panel top-info-panel">
            <div class="panel-title-row"><div><h2>商机中心</h2><span class="muted-text">商机线索、近期跟进和预计金额</span></div><el-button text @click="selectMenu('opportunities')">进入</el-button></div>
            <div class="opportunity-mini-kpis">
              <article><label>商机线索</label><b>{{ opportunityStats.leads }}</b></article>
              <article><label>跟进中</label><b>{{ opportunityStats.active }}</b></article>
              <article><label>预测金额</label><b>{{ money(opportunityStats.weighted) }}</b></article>
            </div>
            <div class="dashboard-opportunity-list">
              <article v-for="row in dashboardOpportunityRows" :key="'dash-opp-' + row.code" @click="openOpportunity(row)">
                <div><strong>{{ row.title }}</strong><span>{{ row.customer }} · {{ row.stage }} · {{ row.nextDate || '未设置跟进日' }}</span></div><b>{{ money(row.amount) }}</b>
              </article>
              <div v-if="!dashboardOpportunityRows.length" class="empty-state">暂无跟进中商机</div>
            </div>
          </section>
          </div>
          <div class="dashboard-secondary-grid desktop-only">
          <section class="panel review-panel">
            <div class="panel-title-row"><div><h2>认证年审预警</h2><span class="muted-text">未来60天内需处理的年审事项</span></div><span class="muted-text">按到期时间升序</span></div>
            <div class="review-stat-grid">
              <div class="review-stat primary"><label>60天预警</label><b>{{ dashboard.certReviewStats?.within60 || 0 }}</b></div>
              <div class="review-stat warning"><label>30天预警</label><b>{{ dashboard.certReviewStats?.within30 || 0 }}</b></div>
              <div class="review-stat urgent"><label>15天预警</label><b>{{ dashboard.certReviewStats?.within15 || 0 }}</b></div>
              <div class="review-stat danger"><label>逾期暂停</label><b>{{ dashboard.certReviewStats?.overduePaused || 0 }}</b></div>
            </div>
            <div v-if="!dashboard.certReviewList || dashboard.certReviewList.length===0" class="empty-state">未来60天内暂无年审风险</div>
            <div v-else class="review-list">
              <div v-for="row in dashboard.certReviewList" :key="row.id" class="review-item" :class="reviewClass(row.review_level)">
                <div>
                  <strong>{{ row.certified_company }}</strong>
                  <span>{{ row.certification_body || '未填写认证机构' }} · {{ row.certification_subject || '未填写认证科目' }}</span>
                </div>
                <div class="review-countdown">
                  <el-tag :type="reviewTagType(row.review_level)" round>{{ row.review_level }}</el-tag>
                  <b>{{ daysLeftText(row.days_left) }}</b>
                  <span>{{ row.next_review_date }}</span>
                </div>
                <div class="review-contact">
                  <el-tag :type="row.certificate_status === '逾期' ? 'danger' : 'success'" round>{{ row.certificate_status }}</el-tag>
                  <span>{{ row.customer_contact || '未填写联系人' }}</span>
                  <span>{{ row.customer_phone || '未填写联系方式' }}</span>
                </div>
              </div>
            </div>
          </section>
          <section class="panel operator-panel">
            <div class="panel-title-row"><h2>运营商专利动态</h2><span class="muted-text">交底、检索、回款、档案状态</span></div>
            <div class="operator-stat-grid">
              <div><label>专利总数</label><b>{{ dashboard.operatorPatentStatus?.total || 0 }}</b></div>
              <div><label>待交底</label><b>{{ dashboard.operatorPatentStatus?.pendingDisclosure || 0 }}</b></div>
              <div><label>检索中</label><b>{{ dashboard.operatorPatentStatus?.searching || 0 }}</b></div>
              <div><label>撰写中</label><b>{{ dashboard.operatorPatentStatus?.writing || 0 }}</b></div>
              <div><label>待提交</label><b>{{ dashboard.operatorPatentStatus?.pendingSubmit || 0 }}</b></div>
              <div><label>已授权</label><b>{{ dashboard.operatorPatentStatus?.authorized || 0 }}</b></div>
              <div><label>档案待补齐</label><b>{{ dashboard.operatorPatentStatus?.archivePending || 0 }}</b></div>
              <div><label>未回款</label><b>{{ dashboard.operatorPatentStatus?.unpaid || 0 }}</b></div>
            </div>
            <div class="operator-recent-list">
              <div class="operator-list-head"><span>专利名称</span><span>运营商</span><span>状态</span><span>更新时间</span></div>
              <article v-for="row in desktopPatentRows" :key="row.id || row.patent_name"><strong>{{ row.patent_name }}</strong><span>{{ row.operator_customer }}</span><el-tag size="small" :type="row.current_progress==='待补正' ? 'warning' : row.current_progress==='已受理' ? 'success' : 'primary'">{{ row.current_progress }}</el-tag><time>{{ row.updated_at || row.updatedAt || '今天' }}</time></article>
            </div>
          </section>
            <section class="panel report-snapshot">
              <div class="panel-title-row"><h2>周报/月报概览</h2><el-button text @click="selectMenu('reports')">进入报表</el-button></div>
              <div class="report-tabs"><button :class="{active:reportMode==='周报'}" @click="reportMode='周报'">周报</button><button :class="{active:reportMode==='月报'}" @click="reportMode='月报'">月报</button></div>
              <article v-for="row in filteredReports.slice(0, 2)" :key="row.title" class="report-row"><div><strong>{{ row.title }}</strong><span>提交人：{{ row.owner }} · {{ row.updated }}</span></div><el-tag :type="row.status==='已提交' ? 'success' : row.status==='草稿' ? 'warning' : 'info'">{{ row.status }}</el-tag></article>
            </section>
          </div>
          <footer class="dashboard-footer desktop-only">
            <span>©2022-2026 西安亿动优创企业管理咨询有限公司</span>
            <span>www.9001iso.cn</span>
            <span>版权所有</span>
            <a href="https://beian.miit.gov.cn/#/Integrated/index" target="_blank" rel="noopener noreferrer">陕ICP备2023000383号</a>
            <a href="https://beian.mps.gov.cn/#/query/webSearch" target="_blank" rel="noopener noreferrer">陕公网安备61019002002329号</a>
          </footer>
        </section>

        <section v-if="active==='paperTrack'">
          <div class="metric-grid">
            <div class="metric"><label>论文总数</label><b>{{ paperSummary.total || 0 }}</b></div>
            <div class="metric"><label>撰写中</label><b>{{ paperSummary.writing || 0 }}</b></div>
            <div class="metric"><label>已录用</label><b>{{ paperSummary.accepted || 0 }}</b></div>
            <div class="metric"><label>已刊载</label><b>{{ paperSummary.published || 0 }}</b></div>
            <div class="metric"><label>已检索</label><b>{{ paperSummary.indexed || 0 }}</b></div>
            <div class="metric warn"><label>未检索</label><b>{{ paperSummary.notIndexed || 0 }}</b></div>
          </div>
          <div class="toolbar">
            <el-input v-model="keyword" placeholder="搜索客户、论文题目、期刊名称" clearable @keyup.enter="loadPapers" />
            <el-button @click="loadPapers">搜索</el-button>
            <el-button type="primary" @click="openPaper()">新增论文</el-button>
          </div>
          <div class="mobile-card-list mobile-only">
            <article v-for="row in papers" :key="row.id" @click="openPaper(row)">
              <header><strong>{{ row.paper_title || '未填写题目' }}</strong><el-tag size="small">{{ row.current_progress }}</el-tag></header>
              <p>{{ row.customer_name || '未填写客户' }} · {{ row.journal_name || '未填写期刊' }}</p>
              <div class="mobile-card-meta"><span>{{ row.acceptance_status }}</span><span>{{ row.indexed_status }}</span></div>
            </article>
          </div>
          <el-table class="desktop-data-table" :data="papers" stripe>
            <el-table-column prop="paper_no" label="序号" width="120" />
            <el-table-column prop="customer_name" label="客户名称" min-width="170" />
            <el-table-column prop="business_time" label="商机时间" width="115" />
            <el-table-column prop="order_time" label="落单时间" width="115" />
            <el-table-column prop="paper_title" label="论文题目" min-width="220" />
            <el-table-column prop="author_info" label="作者信息" min-width="180" />
            <el-table-column prop="journal_name" label="期刊名称" min-width="160" />
            <el-table-column prop="journal_level" label="期刊级别" width="110" />
            <el-table-column prop="acceptance_status" label="录用状态" width="110" />
            <el-table-column prop="publish_date" label="刊载时间" width="115" />
            <el-table-column prop="indexed_status" label="检索状态" width="110" />
            <el-table-column prop="owner_name" label="负责人" width="100" />
            <el-table-column prop="remark" label="备注" min-width="160" />
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{row}">
                <el-button text @click="openPaper(row)">编辑</el-button>
                <el-button text type="danger" @click="deletePaper(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='trademarkTrack'">
          <div class="metric-grid">
            <div class="metric"><label>商标总数</label><b>{{ trademarkSummary.total || 0 }}</b></div>
            <div class="metric"><label>资料收集中</label><b>{{ trademarkSummary.collecting || 0 }}</b></div>
            <div class="metric"><label>已提交</label><b>{{ trademarkSummary.submitted || 0 }}</b></div>
            <div class="metric"><label>受理中</label><b>{{ trademarkSummary.accepted || 0 }}</b></div>
            <div class="metric"><label>已完成</label><b>{{ trademarkSummary.finished || 0 }}</b></div>
            <div class="metric warn"><label>待归档</label><b>{{ trademarkSummary.archivePending || 0 }}</b></div>
          </div>
          <div class="toolbar">
            <el-input v-model="keyword" placeholder="搜索客户、商标名称、申请主体、类别、代理机构、申请号" clearable @keyup.enter="loadTrademarks" />
            <el-button @click="loadTrademarks">搜索</el-button>
            <el-button type="primary" @click="openTrademark()">新增商标</el-button>
          </div>
          <div class="mobile-card-list mobile-only">
            <article v-for="row in trademarks" :key="row.id" @click="openTrademark(row)">
              <header><strong>{{ row.trademark_name || '未填写商标' }}</strong><el-tag size="small">{{ row.current_progress }}</el-tag></header>
              <p>{{ row.customer_name || '未填写客户' }} · {{ row.trademark_class || '未填写类别' }}</p>
              <div class="mobile-money"><span>报价 {{ money(row.order_amount) }}</span><span class="warn">回款 {{ money(row.payment_amount) }}</span></div>
            </article>
          </div>
          <el-table class="desktop-data-table" :data="trademarks" stripe>
            <el-table-column prop="trademark_no" label="编号" width="120" />
            <el-table-column prop="customer_name" label="客户名称" min-width="170" />
            <el-table-column prop="trademark_name" label="商标名称" min-width="180" />
            <el-table-column prop="trademark_class" label="类别" width="120" />
            <el-table-column prop="trademark_type" label="类型" width="100" />
            <el-table-column prop="applicant_name" label="申请主体" min-width="170" />
            <el-table-column prop="agency_name" label="代理机构" min-width="160" />
            <el-table-column prop="application_no" label="申请号" min-width="140" />
            <el-table-column prop="order_amount" label="报价" width="110" align="right"><template #default="{row}">{{ money(row.order_amount) }}</template></el-table-column>
            <el-table-column prop="purchase_amount" label="成本" width="110" align="right"><template #default="{row}">{{ money(row.purchase_amount) }}</template></el-table-column>
            <el-table-column prop="payment_amount" label="回款" width="110" align="right"><template #default="{row}">{{ money(row.payment_amount) }}</template></el-table-column>
            <el-table-column prop="current_progress" label="当前进度" width="120" />
            <el-table-column prop="archive_status" label="归档状态" width="110">
              <template #default="{row}"><el-tag :type="row.certificate_file_count > 0 || row.archive_status === '已归档' ? 'success' : 'warning'">{{ row.archive_status || '未上传' }}</el-tag></template>
            </el-table-column>
            <el-table-column prop="owner_name" label="负责人" width="100" />
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{row}">
                <el-button text @click="openTrademark(row)">编辑</el-button>
                <el-button text type="danger" @click="deleteTrademark(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='projects'" class="mobile-single-page business-page">
          <div class="screen-title">
            <div>
              <h1>{{ projectType ? projectType + '跟踪' : '项目台账' }}</h1>
              <p>{{ projectType ? '用于对已签约' + projectType + '项目进行进度、金额、回款和负责人跟踪' : '所有已签约项目的统一运营台账' }}</p>
            </div>
          </div>
          <div class="project-summary-grid">
            <div class="summary-card"><label>项目总数</label><b>{{ projectSummary.total }}</b><span>条</span></div>
            <div class="summary-card"><label>项目金额</label><b>{{ money(projectSummary.projectAmount) }}</b><span>元</span></div>
            <div class="summary-card cost"><label>采购额</label><b>{{ money(projectSummary.purchaseAmount) }}</b><span>元</span></div>
            <div class="summary-card profit"><label>净销售额</label><b>{{ money(projectSummary.netSalesAmount) }}</b><span>元</span></div>
            <div class="summary-card paid"><label>回款金额</label><b>{{ money(projectSummary.paymentAmount) }}</b><span>元</span></div>
            <div class="summary-card warn"><label>未回款金额</label><b>{{ money(projectSummary.unpaidAmount) }}</b><span>元</span></div>
          </div>
          <div class="toolbar project-toolbar">
            <el-input v-model="keyword" placeholder="搜索项目名称、编号、客户" clearable @keyup.enter="loadProjects" />
            <el-button @click="loadProjects">搜索</el-button>
            <el-button @click="chooseLocalExcelAndSync">选择本地Excel并同步</el-button>
            <el-button @click="syncLatestExcel">同步最新状态</el-button>
            <el-button @click="downloadProjectReport">下载报表</el-button>
          </div>
          <el-tabs class="project-tabs" v-model="projectType" @tab-change="loadProjects">
            <el-tab-pane label="全部" name="" />
            <el-tab-pane v-for="type in projectTypes" :key="type" :label="type" :name="type" />
          </el-tabs>
          <div class="mobile-card-list mobile-business-list mobile-only">
            <article v-for="row in projects" :key="row.id" @click="openProject(row)">
              <header><strong>{{ row.project_name }}</strong><el-tag size="small" :type="progressTagType(row.current_stage)" round>{{ row.current_stage || row.status }}</el-tag></header>
              <p>{{ row.project_type || '项目' }} · {{ row.customer_name || '未填写客户' }}</p>
              <div class="mobile-card-meta"><span>项目编号：{{ row.excel_seq || '--' }}</span><span>预计完成：{{ row.planned_finish_date || '--' }}</span></div>
            </article>
          </div>
          <el-table class="project-ledger-table desktop-data-table" :data="projects" stripe height="calc(100vh - 390px)">
            <el-table-column prop="excel_seq" label="序号" width="100" fixed="left" align="center" />
            <el-table-column prop="customer_name" label="客户名称" min-width="180" fixed="left" show-overflow-tooltip />
            <el-table-column prop="project_name" label="项目名称" min-width="210" fixed="left" show-overflow-tooltip />
            <el-table-column prop="business_time" label="商机时间" width="115" align="center" />
            <el-table-column prop="order_time" label="落单时间" width="115" align="center" />
            <el-table-column prop="project_amount" label="项目金额" width="120" align="right" class-name="money-cell">
              <template #default="{row}">{{ money(row.project_amount) }}</template>
            </el-table-column>
            <el-table-column prop="purchase_unit" label="采购单位" min-width="170" show-overflow-tooltip />
            <el-table-column prop="purchase_amount" label="采购额" width="115" align="right" class-name="money-cell muted-money">
              <template #default="{row}">{{ money(row.purchase_amount) }}</template>
            </el-table-column>
            <el-table-column prop="net_sales_amount" label="净销售额" width="120" align="right" class-name="money-cell profit-money">
              <template #default="{row}">{{ money(row.net_sales_amount) }}</template>
            </el-table-column>
            <el-table-column prop="payment_time" label="回款时间" width="115" align="center" />
            <el-table-column prop="payment_amount" label="回款金额" width="120" align="right" class-name="money-cell paid-money">
              <template #default="{row}">{{ money(row.payment_amount) }}</template>
            </el-table-column>
            <el-table-column prop="unpaid_amount" label="未回款金额" width="130" align="right" class-name="money-cell warn-money">
              <template #default="{row}">{{ money(row.unpaid_amount) }}</template>
            </el-table-column>
            <el-table-column prop="current_stage" label="项目进度" width="130" align="center">
              <template #default="{row}">
                <el-tag :type="progressTagType(row.current_stage)" effect="light" round>{{ row.current_stage || '未填写' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="owner_name" label="负责人" width="100" align="center" />
            <el-table-column prop="remark" label="备注" min-width="200" show-overflow-tooltip />
            <el-table-column label="操作" width="120" fixed="right" align="center">
              <template #default="{row}">
                <el-button text @click="openProject(row)">编辑</el-button>
                <el-button text type="danger" @click="deleteProject(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
          <section class="panel ledger-log-panel">
            <div class="ledger-log-head">
              <div>
                <h2>项目台账同步日志</h2>
                <span>默认隐藏，展开后查看最近5次同步记录</span>
              </div>
              <el-button text type="primary" @click="showSyncLogs=!showSyncLogs">{{ showSyncLogs ? '收起' : '展开' }}</el-button>
            </div>
            <el-table v-if="showSyncLogs" :data="syncLogs.slice(0, 5)" stripe>
              <el-table-column prop="file_name" label="文件名" min-width="220" show-overflow-tooltip />
              <el-table-column prop="started_at" label="开始时间" width="180" />
              <el-table-column prop="status" label="状态" width="100" />
              <el-table-column prop="total_rows" label="总行" width="80" />
              <el-table-column prop="inserted_rows" label="新增" width="80" />
              <el-table-column prop="updated_rows" label="更新" width="80" />
              <el-table-column prop="skipped_rows" label="跳过" width="80" />
              <el-table-column prop="failed_rows" label="失败" width="80" />
              <el-table-column prop="message" label="消息" min-width="160" show-overflow-tooltip />
            </el-table>
          </section>
        </section>

        <section v-if="active==='certifications'">
          <div class="screen-title module-title">
            <div>
              <h1>体系认证</h1>
              <p>认证项目、证书年审、客户联系人与资料归档</p>
            </div>
            <el-button type="primary" @click="openCert()">新增认证</el-button>
          </div>
          <div class="toolbar module-toolbar">
            <el-input v-model="keyword" placeholder="搜索受认证公司、认证机构、认证科目、联系人、联系方式" clearable @keyup.enter="loadCertifications" />
            <el-button @click="loadCertifications">搜索</el-button>
          </div>
          <div class="mobile-card-list mobile-only">
            <article v-for="row in certifications" :key="row.id" @click="openCert(row)">
              <header><strong>{{ row.certified_company }}</strong><el-tag size="small">{{ row.status }}</el-tag></header>
              <p>{{ row.certification_body || '未填写认证机构' }}</p>
              <div class="mobile-card-meta"><span>{{ row.certification_subject || '未填写科目' }}</span><span>{{ row.next_review_date || '未安排年审' }}</span></div>
            </article>
          </div>
          <el-table class="desktop-data-table" :data="certifications" stripe>
            <el-table-column prop="cert_no" label="编号" width="130" />
            <el-table-column prop="certified_company" label="受认证公司" min-width="180" />
            <el-table-column prop="certification_body" label="认证机构" min-width="160" />
            <el-table-column prop="certification_subject" label="认证科目" min-width="220">
              <template #default="{row}">
                <div class="subject-tags">
                  <el-tag v-for="item in splitCertificationSubjects(row.certification_subject).selected.filter(x => x !== '其他')" :key="item" size="small" effect="plain">{{ item.split(' ')[0] }}</el-tag>
                  <el-tag v-if="splitCertificationSubjects(row.certification_subject).other" size="small" type="warning" effect="plain">{{ splitCertificationSubjects(row.certification_subject).other }}</el-tag>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="customer_contact" label="客户方联系人" width="130" />
            <el-table-column prop="customer_phone" label="联系方式" width="140" />
            <el-table-column prop="certification_standard" label="认证标准" min-width="140" />
            <el-table-column prop="cert_price" label="认证价格" width="110" />
            <el-table-column prop="purchase_price" label="采购价格" width="110" />
            <el-table-column prop="net_sales_amount" label="净销售额" width="110" />
            <el-table-column prop="annual_review_plan" label="年审时间安排" min-width="180" />
            <el-table-column prop="next_review_date" label="下次年审" width="120" />
            <el-table-column prop="status" label="状态" width="120" />
            <el-table-column prop="owner_name" label="负责人" width="100" />
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{row}">
                <el-button text @click="openCert(row)">编辑</el-button>
                <el-button text type="danger" @click="deleteCert(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='operatorPatents'">
          <div class="metric-grid">
            <div class="metric"><label>专利总数</label><b>{{ operatorPatentSummary.total || 0 }}</b></div>
            <div class="metric"><label>订单金额</label><b>{{ money(operatorPatentSummary.orderTotal) }}</b></div>
            <div class="metric"><label>采购金额</label><b>{{ money(operatorPatentSummary.purchaseTotal) }}</b></div>
            <div class="metric"><label>回款金额</label><b>{{ money(operatorPatentSummary.paymentTotal) }}</b></div>
            <div class="metric warn"><label>未回款金额</label><b>{{ money(operatorPatentSummary.unpaidTotal) }}</b></div>
            <div class="metric warn"><label>档案待补齐数量</label><b>{{ operatorPatentSummary.archivePending || 0 }}</b></div>
          </div>
          <div class="toolbar">
            <el-input v-model="keyword" placeholder="搜索编号、运营商客户、委托公司、联系人、专利名称" clearable @keyup.enter="loadOperatorPatents" />
            <el-button @click="loadOperatorPatents">搜索</el-button>
            <el-button type="primary" @click="openOperatorPatent()">新增运营商专利</el-button>
          </div>
          <div class="mobile-card-list mobile-only">
            <article v-for="row in operatorPatents" :key="row.id" @click="openOperatorPatent(row)">
              <header><strong>{{ row.patent_name }}</strong><el-tag size="small">{{ row.current_progress }}</el-tag></header>
              <p>{{ row.operator_customer || '未填写运营商' }} · {{ row.belong_company || '未填写委托公司' }}</p>
              <div class="mobile-money"><span>订单 {{ money(row.order_amount || row.quote_amount) }}</span><span class="warn">回款 {{ money(row.payment_amount) }}</span></div>
            </article>
          </div>
          <el-table class="desktop-data-table" :data="operatorPatents" stripe>
            <el-table-column prop="patent_no" label="编号" width="120" />
            <el-table-column prop="operator_customer" label="运营商客户" min-width="150" />
            <el-table-column prop="belong_company" label="委托公司" min-width="160" />
            <el-table-column prop="patent_name" label="专利名称" min-width="200" />
            <el-table-column prop="patent_type" label="专利类型" width="110" />
            <el-table-column prop="customer_contact" label="客户对接人" width="120" />
            <el-table-column prop="order_amount" label="订单金额" width="110" align="right"><template #default="{row}">{{ money(row.order_amount || row.quote_amount) }}</template></el-table-column>
            <el-table-column prop="purchase_amount" label="采购金额" width="110" align="right"><template #default="{row}">{{ money(row.purchase_amount || row.purchase_cost) }}</template></el-table-column>
            <el-table-column prop="payment_amount" label="回款金额" width="110" align="right"><template #default="{row}">{{ money(row.payment_amount) }}</template></el-table-column>
            <el-table-column label="档案状态" width="170">
              <template #default="{row}">
                <el-tag :type="row.disclosure_file_count > 0 && row.search_report_file_count > 0 ? 'success' : 'warning'" round>{{ row.archive_status || '待补齐' }}</el-tag>
                <span class="archive-mini">交底{{ row.disclosure_file_count || 0 }} / 检索{{ row.search_report_file_count || 0 }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{row}">
                <el-button text @click="openOperatorPatent(row)">编辑</el-button>
                <el-button text type="danger" @click="deleteOperatorPatent(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='announcements'" class="announcement-page">
          <div class="screen-title"><div><h1>运营事务通知</h1><p>运营事务通知公开阅读，管理员可发布、编辑、删除</p></div><el-button v-if="canManageAnnouncements" type="primary" @click="openAnnouncement()">发布通知</el-button></div>
          <section class="panel announcement-admin-panel">
            <el-table :data="canManageAnnouncements ? announcements : publishedAnnouncements" stripe>
              <el-table-column prop="title" label="通知标题" min-width="260" show-overflow-tooltip />
              <el-table-column prop="scope" label="发布范围" width="140" />
              <el-table-column prop="publisher" label="发布人" width="110" />
              <el-table-column prop="publishDate" label="发布日期" width="120" />
              <el-table-column prop="expireDate" label="有效期至" width="120" />
              <el-table-column prop="status" label="状态" width="100"><template #default="{row}"><el-tag :type="row.status==='已发布' ? 'success' : 'warning'">{{ row.status }}</el-tag></template></el-table-column>
              <el-table-column label="置顶" width="80"><template #default="{row}"><el-tag v-if="row.pinned" type="warning" size="small">置顶</el-tag><span v-else class="muted-text">否</span></template></el-table-column>
              <el-table-column label="操作" width="220" fixed="right"><template #default="{row}"><el-button text @click="viewAnnouncement(row)">打开</el-button><el-button v-if="canManageAnnouncements" text @click="openAnnouncement(row)">编辑</el-button><el-button v-if="canManageAnnouncements" text type="danger" @click="deleteAnnouncement(row)">删除</el-button></template></el-table-column>
            </el-table>
          </section>
          <section class="panel">
            <div class="panel-title-row"><h2>通知摘要</h2><span class="muted-text">运营大屏同步展示已发布通知</span></div>
            <div class="announcement-strip">
              <article v-for="row in publishedAnnouncements" :key="'ann-card-' + row.title" class="announcement-row" @click="viewAnnouncement(row)">
                <div><strong>{{ row.title }}</strong><span>{{ row.summary }}</span></div><el-tag v-if="row.pinned" type="warning" size="small">置顶</el-tag>
              </article>
            </div>
          </section>
        </section>

        <section v-if="active==='crmWorkbench'" class="opportunity-page">
          <div class="screen-title"><div><h1>电销行动工作台</h1><p>只展示今日待跟、高意向、待报价和合同谈判事项，全部统计来自数据库</p></div><el-button type="primary" @click="openCrmCustomer('private')">新增私域客户</el-button></div>
          <div class="metric-grid opportunity-metrics">
            <div class="metric"><label>私域客户</label><b>{{ crmCustomerStats.privateTotal }}</b></div>
            <div class="metric"><label>公海客户</label><b>{{ crmCustomerStats.publicTotal }}</b></div>
            <div class="metric warn"><label>今日/逾期待跟</label><b>{{ crmCustomerStats.todayFollow }}</b></div>
            <div class="metric"><label>高意向客户</label><b>{{ crmCustomerStats.highIntent }}</b></div>
            <div class="metric warn"><label>超期未成交</label><b>{{ crmCustomerStats.overdueRelease }}</b></div>
            <div class="metric"><label>跟进中商机</label><b>{{ opportunityStats.active }}</b></div>
          </div>
          <section class="panel opportunity-flow-panel">
            <div class="panel-title-row"><h2>电销转化流程</h2><span class="muted-text">公海领取、私域跟进、创建商机、成交后转项目/合同</span></div>
            <div class="opportunity-flow">
              <article><strong>公海客户池</strong><span>批量沉淀未分配客户，支持销售领取到私域。</span></article>
              <article><strong>私域客户档案</strong><span>维护客户档案、意向标签、下次跟进日期和沟通备注。</span></article>
              <article><strong>商机管理</strong><span>明确需求后创建认证、软著、专利、论文、商标商机。</span></article>
            </div>
          </section>
          <section class="panel opportunity-follow-panel">
            <div class="panel-title-row"><h2>今日行动</h2><span class="muted-text">工作台只呈现需要推进的事项，客户全量档案维护在私域客户档案中完成</span></div>
            <div class="report-chart-grid">
              <article>
                <h3>今日/逾期待跟客户</h3>
                <div class="dashboard-opportunity-list">
                  <div v-for="row in crmTodayFollowRows" :key="'today-crm-' + row.id" @click="openCrmCustomer('private', row)"><strong>{{ row.customerName }}</strong><span>{{ row.contactName || '未填联系人' }} · {{ row.nextFollowDate }}</span></div>
                  <div v-if="!crmTodayFollowRows.length" class="muted-text">暂无待跟客户</div>
                </div>
              </article>
              <article>
                <h3>高意向客户</h3>
                <div class="dashboard-opportunity-list">
                  <div v-for="row in crmHighIntentRows" :key="'intent-crm-' + row.id" @click="openOpportunity({ crmCustomerId: row.id, sourceCustomerPool: row.poolType || 'private', customer: row.customerName, contact: row.contactName, phone: row.contactPhone, type: row.serviceInterest || '认证', title: row.customerName + '-' + (row.serviceInterest || '业务咨询'), source: row.source || '私域客户', owner: row.ownerName || user?.real_name })"><strong>{{ row.customerName }}</strong><span>{{ row.serviceInterest || '未填意向业务' }} · {{ row.customerLevel }}</span></div>
                  <div v-if="!crmHighIntentRows.length" class="muted-text">暂无高意向客户</div>
                </div>
              </article>
              <article>
                <h3>待报价商机</h3>
                <div class="dashboard-opportunity-list">
                  <div v-for="row in opportunityQuoteRows" :key="'quote-op-' + row.id" @click="openOpportunity(row)"><strong>{{ row.title }}</strong><span>{{ row.customer }} · {{ row.stage }}</span></div>
                  <div v-if="!opportunityQuoteRows.length" class="muted-text">暂无待报价商机</div>
                </div>
              </article>
              <article>
                <h3>合同谈判商机</h3>
                <div class="dashboard-opportunity-list">
                  <div v-for="row in opportunityNegotiationRows" :key="'nego-op-' + row.id" @click="openOpportunity(row)"><strong>{{ row.title }}</strong><span>{{ row.customer }} · {{ money(row.amount) }}</span></div>
                  <div v-if="!opportunityNegotiationRows.length" class="muted-text">暂无合同谈判商机</div>
                </div>
              </article>
              <article>
                <h3>超期未成交客户</h3>
                <div class="dashboard-opportunity-list">
                  <div v-for="row in crmOverdueReleaseRows" :key="'overdue-crm-' + row.id" @click="openReleaseCrmCustomer(row)"><strong>{{ row.customerName }}</strong><span>私域 {{ row.privateHeldDays || 0 }} 天 · 点击释放</span></div>
                  <div v-if="!crmOverdueReleaseRows.length" class="muted-text">暂无超期客户</div>
                </div>
              </article>
            </div>
          </section>
        </section>

        <section v-if="active==='privateCustomers'" class="opportunity-page">
          <div class="screen-title"><div><h1>私域客户档案管理</h1><p>专注客户资料、归属、意向业务和下次跟进日期维护；行动事项统一进入电销行动工作台</p></div><div><el-button @click="autoReleaseOverdueCustomers">自动释放超期客户</el-button><el-button type="primary" @click="openCrmCustomer('private')">新增客户</el-button></div></div>
          <div class="toolbar project-toolbar"><el-input v-model="crmCustomerKeyword" placeholder="搜索客户、联系人、电话、意向业务、标签" clearable /><el-button @click="loadCrmCustomers('private')">查询</el-button></div>
          <el-table class="project-ledger-table" :data="privateCustomers" stripe height="calc(100vh - 290px)">
            <el-table-column prop="customerName" label="客户名称" min-width="210" fixed="left" show-overflow-tooltip />
            <el-table-column prop="contactName" label="联系人" width="110" />
            <el-table-column prop="contactPhone" label="电话" width="140" />
            <el-table-column prop="serviceInterest" label="意向业务" width="150" />
            <el-table-column prop="customerLevel" label="等级" width="90" />
            <el-table-column prop="status" label="状态" width="110" />
            <el-table-column prop="dealStatus" label="成交" width="90" />
            <el-table-column prop="privateHeldDays" label="持有天数" width="100" />
            <el-table-column prop="nextFollowDate" label="下次跟进" width="120" />
            <el-table-column prop="tags" label="标签" min-width="160" show-overflow-tooltip />
            <el-table-column label="操作" width="220" fixed="right"><template #default="{row}"><el-button text @click="openCrmCustomer('private', row)">编辑</el-button><el-button text @click="openReleaseCrmCustomer(row)">释放公海</el-button><el-button text @click="openOpportunity({ crmCustomerId: row.id, sourceCustomerPool: row.poolType || 'private', customer: row.customerName, contact: row.contactName, phone: row.contactPhone, type: row.serviceInterest || '认证', title: row.customerName + '-' + (row.serviceInterest || '业务咨询'), source: row.source || '私域客户', owner: row.ownerName || user?.real_name })">转商机</el-button></template></el-table-column>
          </el-table>
        </section>

        <section v-if="active==='publicCustomers'" class="opportunity-page">
          <div class="screen-title"><div><h1>公海客户池</h1><p>未分配、释放或待开发客户，领取后进入个人私域客户档案；保留来源私域人用于成交业绩结算</p></div><div><el-button @click="openCrmImport">导入客户</el-button><el-button type="primary" @click="openCrmCustomer('public')">新增公海客户</el-button></div></div>
          <div class="toolbar project-toolbar"><el-input v-model="crmCustomerKeyword" placeholder="搜索客户、联系人、电话、意向业务、标签" clearable /><el-button @click="loadCrmCustomers('public')">查询</el-button></div>
          <el-table class="project-ledger-table" :data="publicCustomers" stripe height="calc(100vh - 290px)">
            <el-table-column prop="customerName" label="客户名称" min-width="210" fixed="left" show-overflow-tooltip />
            <el-table-column prop="contactName" label="联系人" width="110" />
            <el-table-column prop="contactPhone" label="电话" width="140" />
            <el-table-column prop="region" label="地区" width="120" />
            <el-table-column prop="industry" label="行业" width="130" />
            <el-table-column prop="serviceInterest" label="意向业务" width="150" />
            <el-table-column prop="source" label="来源" width="120" />
            <el-table-column prop="publicSourceOwnerName" label="来源私域人" width="120" />
            <el-table-column prop="publicSourceAt" label="转入公海" width="150" />
            <el-table-column prop="releaseReason" label="释放原因" min-width="180" show-overflow-tooltip />
            <el-table-column prop="tags" label="标签" min-width="160" show-overflow-tooltip />
            <el-table-column label="操作" width="160" fixed="right"><template #default="{row}"><el-button text @click="openCrmCustomer('public', row)">编辑</el-button><el-button text type="primary" @click="claimCrmCustomer(row)">领取</el-button></template></el-table-column>
          </el-table>
        </section>

        <section v-if="active==='opportunities'" class="opportunity-page">
          <div class="screen-title"><div><h1>商机管理</h1><p>从线索、需求、报价到合同谈判的全流程商机池，赢单后衔接项目台账</p></div><el-button type="primary" @click="openOpportunity()">新增商机</el-button></div>
          <div class="metric-grid opportunity-metrics">
            <div class="metric"><label>商机总数</label><b>{{ opportunityStats.total }}</b></div>
            <div class="metric"><label>跟进中</label><b>{{ opportunityStats.active }}</b></div>
            <div class="metric"><label>预计金额</label><b>{{ money(opportunityStats.amount) }}</b></div>
            <div class="metric warn"><label>加权预测</label><b>{{ money(opportunityStats.weighted) }}</b></div>
            <div class="metric"><label>本月赢单</label><b>{{ opportunityStats.win }}</b></div>
          </div>
          <section class="panel opportunity-flow-panel">
            <div class="panel-title-row"><h2>商机流程</h2><span class="muted-text">线索、需求确认、方案报价、合同谈判、赢单归档</span></div>
            <div class="opportunity-flow">
              <article><strong>1. 线索进入</strong><span>记录客户、联系人、来源和初步需求</span></article>
              <article><strong>2. 方案报价</strong><span>沉淀报价单、沟通记录、会议纪要等附件</span></article>
              <article><strong>3. 赢单归档</strong><span>归档后可转入项目台账，继续交付跟踪</span></article>
            </div>
          </section>
          <section class="panel opportunity-funnel">
            <div class="panel-title-row"><h2>阶段漏斗</h2><span class="muted-text">点击阶段可快速筛选</span></div>
            <div class="report-chart-grid">
              <article v-for="item in opportunityFunnel" :key="item.stage" :class="{active: opportunityStageFilter===item.stage}" @click="opportunityStageFilter=item.stage">
                <h3>{{ item.stage }}</h3>
                <div class="report-bar-row"><span>数量</span><i><em :style="{width: barWidth(item.count, opportunityFunnel, 'count')}"></em></i><b>{{ item.count }}</b></div>
                <small>预计金额 {{ money(item.amount) }}</small>
              </article>
            </div>
          </section>
          <div class="toolbar">
            <el-input v-model="opportunityKeyword" placeholder="搜索商机编号、客户、联系人、业务类型、负责人" clearable />
            <el-select v-model="opportunityStageFilter" class="period-inline-select"><el-option label="全部阶段" value="全部" /><el-option v-for="stage in opportunityStages" :key="stage" :label="stage" :value="stage" /></el-select>
            <el-radio-group v-model="opportunityView">
              <el-radio-button label="active">跟进中</el-radio-button>
              <el-radio-button label="archived">已归档</el-radio-button>
              <el-radio-button label="all">全部</el-radio-button>
            </el-radio-group>
            <el-button @click="opportunityStageFilter='全部'; opportunityKeyword=''">重置</el-button>
          </div>
          <section class="panel opportunity-follow-panel">
            <div class="panel-title-row"><h2>近期跟进</h2><span class="muted-text">按下次跟进日期与阶段推进</span></div>
            <div class="opportunity-follow-list">
              <article v-for="row in filteredOpportunities.slice(0, 5)" :key="'follow-' + row.code">
                <div><strong>{{ row.title }}</strong><span>{{ row.customer }} · {{ row.nextAction || '未填写下一步动作' }}</span></div><el-tag>{{ row.nextDate || '待定' }}</el-tag>
              </article>
            </div>
          </section>
          <section class="panel">
            <el-table :data="filteredOpportunities" stripe>
              <el-table-column prop="code" label="商机编号" width="140" />
              <el-table-column prop="customer" label="客户名称" min-width="170" show-overflow-tooltip />
              <el-table-column prop="title" label="商机名称" min-width="220" show-overflow-tooltip />
              <el-table-column prop="type" label="业务类型" width="100" />
              <el-table-column prop="stage" label="阶段" width="120"><template #default="{row}"><el-tag>{{ row.stage }}</el-tag></template></el-table-column>
              <el-table-column prop="amount" label="预计金额" width="120" align="right"><template #default="{row}">{{ money(row.amount) }}</template></el-table-column>
              <el-table-column prop="probability" label="赢率" width="90"><template #default="{row}">{{ row.probability }}%</template></el-table-column>
              <el-table-column prop="owner" label="负责人" width="100" />
              <el-table-column prop="nextDate" label="下次跟进" width="120" />
              <el-table-column label="操作" width="390" fixed="right"><template #default="{row}"><el-button text @click="openOpportunity(row)">编辑</el-button><el-button text @click="downloadOpportunityAttachments(row)">附件下载</el-button><el-button v-if="!row.convertedContractId" text @click="convertOpportunityToContract(row)">转合同</el-button><el-button v-if="!row.archived" text @click="convertOpportunity(row)">归档并转项目</el-button><el-button v-else text @click="projectType=row.type; active='projects'">查看项目</el-button><el-button text type="danger" @click="deleteOpportunity(row)">删除</el-button></template></el-table-column>
            </el-table>
          </section>
        </section>

        <section v-if="active==='contracts'" class="mobile-single-page contracts-page">
          <div class="screen-title mobile-only mobile-root-heading">
            <div><h1>合同回款</h1><p>重点合同、回款状态与即将到期事项</p></div>
            <el-button type="primary" @click="openContract()">新增</el-button>
          </div>
          <div class="metric-grid mobile-contract-summary">
            <div class="metric"><label>合同总数</label><b>{{ contractSummary.total || 0 }}</b></div>
            <div class="metric"><label>合同金额</label><b>{{ money(contractSummary.contractTotal) }}</b></div>
            <div class="metric"><label>采购金额</label><b>{{ money(contractSummary.purchaseTotal) }}</b></div>
            <div class="metric"><label>已回款金额</label><b>{{ money(contractSummary.paymentTotal) }}</b></div>
            <div class="metric warn"><label>未回款金额</label><b>{{ money(contractSummary.unpaidTotal) }}</b></div>
            <div class="metric warn"><label>60天内到期</label><b>{{ contractSummary.expiringSoon || 0 }}</b></div>
          </div>
          <div class="toolbar">
            <el-input v-model="keyword" placeholder="搜索合同编号、合同名称、客户、委托公司、关联业务" clearable @keyup.enter="loadContracts" />
            <el-button @click="loadContracts">搜索</el-button>
            <el-button type="primary" @click="openContract()">新增合同</el-button>
          </div>
          <div class="mobile-filter-chips mobile-only">
            <button :class="{active: mobileContractFilter==='all'}" @click="mobileContractFilter='all'">全部</button>
            <button :class="{active: mobileContractFilter==='unpaid'}" @click="mobileContractFilter='unpaid'">待回款</button>
            <button :class="{active: mobileContractFilter==='paid'}" @click="mobileContractFilter='paid'">已结清</button>
          </div>
          <div class="mobile-card-list mobile-contract-list mobile-only">
            <article v-for="row in filteredMobileContracts" :key="row.id" @click="openContract(row)">
              <header><strong>{{ row.contract_name }}</strong><el-tag size="small" :type="Number(row.unpaid_amount || 0) > 0 ? 'warning' : 'success'">{{ Number(row.unpaid_amount || 0) > 0 ? '待回款' : '已结清' }}</el-tag></header>
              <p>{{ row.customer_name || row.client_company || '未填写客户' }} · {{ row.expiry_date || '未设置到期日' }}</p>
              <div class="mobile-money"><span>合同 {{ money(row.contract_amount) }}</span><span>已回 {{ money(row.payment_amount) }}</span></div>
              <div class="mobile-contract-foot"><b>待回款 {{ money(row.unpaid_amount) }}</b><span>查看详情 <el-icon><ArrowRight /></el-icon></span></div>
            </article>
            <div v-if="!filteredMobileContracts.length" class="mobile-empty">当前筛选条件下暂无合同</div>
          </div>
          <el-table class="desktop-data-table" :data="contracts" stripe>
            <el-table-column prop="contract_no" label="合同编号" width="120" />
            <el-table-column prop="contract_name" label="合同名称" min-width="200" show-overflow-tooltip />
            <el-table-column prop="contract_type" label="合同类型" width="110" />
            <el-table-column prop="customer_name" label="客户名称" min-width="150" show-overflow-tooltip />
            <el-table-column prop="client_company" label="委托公司" min-width="150" show-overflow-tooltip />
            <el-table-column prop="contract_amount" label="合同金额" width="115" align="right"><template #default="{row}">{{ money(row.contract_amount) }}</template></el-table-column>
            <el-table-column prop="payment_amount" label="已回款" width="115" align="right"><template #default="{row}">{{ money(row.payment_amount) }}</template></el-table-column>
            <el-table-column prop="unpaid_amount" label="未回款" width="115" align="right"><template #default="{row}">{{ money(row.unpaid_amount) }}</template></el-table-column>
            <el-table-column prop="invoice_status" label="开票状态" width="110"><template #default="{row}"><el-tag :type="row.invoice_status==='已开票' ? 'success' : row.invoice_status==='部分开票' ? 'warning' : 'info'" round>{{ row.invoice_status }}</el-tag></template></el-table-column>
            <el-table-column prop="contract_status" label="合同状态" width="110"><template #default="{row}"><el-tag round>{{ row.contract_status }}</el-tag></template></el-table-column>
            <el-table-column prop="expiry_date" label="到期日期" width="115" />
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{row}">
                <el-button text @click="openContract(row)">编辑</el-button>
                <el-button text type="danger" @click="deleteContract(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='operationTracking'" class="report-management operation-tracking-page">
          <div class="screen-title">
            <div>
              <h1>运营事务跟踪</h1>
              <p>围绕运营周报/月报、工作日报、工作周报、公司下周计划和报告归档进行统一跟踪</p>
            </div>
            <div class="report-title-actions">
              <el-button @click="exportGeneratedReport('word')">导出 Word</el-button>
              <el-button @click="exportGeneratedReport('pdf')">导出 PDF</el-button>
            </div>
          </div>
          <div class="report-tabs page-tabs">
            <button :class="{active:reportCenterTab==='operation'}" @click="reportCenterTab='operation'">运营周报/月报</button>
            <button :class="{active:reportCenterTab==='work'}" @click="reportCenterTab='work'">工作周报</button>
            <button :class="{active:reportCenterTab==='plan'}" @click="reportCenterTab='plan'">下周计划</button>
          </div>

          <section v-if="reportCenterTab==='operation'" class="report-module">
            <section class="panel report-generator-panel">
              <div class="report-module-head">
                <div>
                  <h2>运营周报/月报</h2>
                  <p>仅运营主管和系统管理员可生成，数据来源为项目台账、运营大屏、专题跟踪、合同管理。</p>
                </div>
                <div class="report-action-row">
                  <div class="segmented"><button :class="{active:operationReportKind==='weekly'}" @click="operationReportKind='weekly'">周报</button><button :class="{active:operationReportKind==='monthly'}" @click="operationReportKind='monthly'">月报</button></div>
                  <el-button type="primary" :disabled="!canManageOperationReports" @click="generateOperationReport">AI生成运营报告</el-button>
                </div>
              </div>
              <div v-if="!canManageOperationReports" class="report-permission-note">当前账号仅可查看，运营报告生成权限限定为运营主管和系统管理员。</div>
              <div class="report-stat-grid">
                <article v-for="item in operationStats" :key="item.label" :class="item.tone">
                  <label>{{ item.label }}</label>
                  <b>{{ item.value }}</b>
                  <span>{{ item.hint }}</span>
                </article>
              </div>
              <div class="report-source-grid">
                <article v-for="item in reportDataSources" :key="item.module">
                  <strong>{{ item.module }}</strong>
                  <span>{{ item.content }}</span>
                  <el-tag size="small" type="success">{{ item.status }}</el-tag>
                </article>
              </div>
            </section>
            <section class="panel report-chart-panel">
              <div class="panel-title-row"><h2>图表统计</h2><span class="muted-text">所有数字均来自当前系统数据，空数据不虚构</span></div>
              <div class="report-chart-grid">
                <article>
                  <h3>运营商专利跟进</h3>
                  <div v-for="row in operatorPatentCarrierRows" :key="row.name" class="report-bar-row"><span>{{ row.name }}</span><i><em :style="{width: barWidth(row.count, operatorPatentCarrierRows, 'count')}"></em></i><b>{{ row.count }}</b></div>
                </article>
              </div>
            </section>
            <section v-if="aiReportDraftVisible" class="panel report-draft-panel">
              <div class="panel-title-row"><div><h2>{{ operationReportTitle }}</h2><span class="muted-text">AI基于业务模块关键数据生成，可人工编辑后保存和导出</span></div><div><el-button @click="saveGeneratedReport('草稿')">保存草稿</el-button><el-button @click="previewGeneratedReport">预览</el-button><el-button type="success" @click="saveGeneratedReport('已提交')">提交</el-button></div></div>
              <div class="draft-section-grid"><article v-for="section in operationReportSections" :key="section.title"><header><strong>{{ section.title }}</strong></header><p contenteditable="true">{{ section.content }}</p></article></div>
            </section>
          </section>

          <section v-if="reportCenterTab==='work'" class="report-module">
            <section class="panel report-generator-panel">
              <div class="report-module-head">
                <div><h2>工作周报</h2><p>{{ workWeekLabel }}，按周一至周日记录每日工作，AI仅根据日报表格生成图文工作周报。</p></div>
                <div class="report-action-row work-week-actions">
                  <el-button @click="changeWorkWeek(-1)">上一周</el-button>
                  <el-button @click="resetWorkWeek">本周</el-button>
                  <el-button @click="changeWorkWeek(1)">下一周</el-button>
                  <el-button @click="saveWorkDailyRows">保存日报</el-button>
                  <el-button type="primary" @click="generateWorkReport">AI生成工作周报</el-button>
                </div>
              </div>
              <div class="daily-work-grid">
                <article v-for="day in weekDays" :key="day" :class="{ 'is-today': workDayMetas[day].isToday }">
                  <header>
                    <div class="daily-work-title" :class="{ 'is-today': workDayMetas[day].isToday }">
                      <strong>{{ workDayMetas[day].title }}</strong>
                      <em v-if="workDayMetas[day].isToday">今天</em>
                      <span>{{ workDayMetas[day].city }} · {{ workDayMetas[day].weather }}<template v-if="workDayMetas[day].temperature"> · {{ workDayMetas[day].temperature }}</template></span>
                    </div>
                    <el-button text @click="addWorkDailyRow(day)">新增一行</el-button>
                  </header>
                  <el-table :data="workDailyRows[day]" size="small" border>
                    <el-table-column prop="no" label="序号" width="60" />
                    <el-table-column label="项目" min-width="130"><template #default="{row}"><el-input v-model="row.project" /></template></el-table-column>
                    <el-table-column label="完成内容" min-width="220"><template #default="{row}"><el-input v-model="row.content" /></template></el-table-column>
                    <el-table-column label="计划完成时间" width="150"><template #default="{row}"><el-date-picker v-model="row.due" value-format="YYYY-MM-DD" /></template></el-table-column>
                    <el-table-column label="操作" width="70"><template #default="scope"><el-button text type="danger" @click="removeWorkDailyRow(day, scope.$index)">删除</el-button></template></el-table-column>
                  </el-table>
                </article>
              </div>
            </section>
            <section v-if="workReportVisible" class="panel report-draft-panel">
              <div class="panel-title-row"><div><h2>{{ activeGeneratedTitle() }}</h2><span class="muted-text">由每日工作日报汇总生成</span></div><div><el-button @click="saveGeneratedReport('草稿')">保存草稿</el-button><el-button @click="previewGeneratedReport">预览</el-button><el-button type="success" @click="saveGeneratedReport('已提交')">提交</el-button></div></div>
              <div class="draft-section-grid"><article v-for="section in workReportSections" :key="section.title"><header><strong>{{ section.title }}</strong></header><p contenteditable="true">{{ section.content }}</p></article></div>
            </section>
          </section>

          <section v-if="reportCenterTab==='plan'" class="report-module">
            <section class="panel report-generator-panel">
              <div class="report-module-head"><div><h2>公司下周计划</h2><p>公司级统一计划，由运营主管或系统管理员维护，AI根据计划表生成图文计划报告。</p></div><div class="report-action-row"><el-button @click="addNextWeekPlanRow">新增一行</el-button><el-button :disabled="!canManageOperationReports" @click="saveNextWeekPlanRows">保存计划</el-button><el-button type="primary" :disabled="!canManageOperationReports" @click="generateNextWeekPlan">AI生成下周计划</el-button></div></div>
              <el-table :data="nextWeekPlanRows" border>
                <el-table-column prop="no" label="序号" width="70" />
                <el-table-column label="项目" min-width="150"><template #default="{row}"><el-input v-model="row.project" :disabled="!canManageOperationReports" /></template></el-table-column>
                <el-table-column label="计划任务" min-width="230"><template #default="{row}"><el-input v-model="row.task" :disabled="!canManageOperationReports" /></template></el-table-column>
                <el-table-column label="预期结束时间" width="160"><template #default="{row}"><el-date-picker v-model="row.due" value-format="YYYY-MM-DD" :disabled="!canManageOperationReports" /></template></el-table-column>
                <el-table-column label="项目描述" min-width="260"><template #default="{row}"><el-input v-model="row.description" :disabled="!canManageOperationReports" /></template></el-table-column>
                <el-table-column label="操作" width="80"><template #default="scope"><el-button text type="danger" :disabled="!canManageOperationReports" @click="removeNextWeekPlanRow(scope.$index)">删除</el-button></template></el-table-column>
              </el-table>
            </section>
            <section v-if="nextWeekPlanVisible" class="panel report-draft-panel">
              <div class="panel-title-row"><div><h2>{{ activeGeneratedTitle() }}</h2><span class="muted-text">由公司计划表汇总生成</span></div><div><el-button @click="saveGeneratedReport('草稿')">保存草稿</el-button><el-button @click="previewGeneratedReport">预览</el-button><el-button type="success" @click="saveGeneratedReport('已提交')">提交</el-button></div></div>
              <div class="draft-section-grid"><article v-for="section in nextWeekPlanSections" :key="section.title"><header><strong>{{ section.title }}</strong></header><p contenteditable="true">{{ section.content }}</p></article></div>
            </section>
          </section>

          <section class="panel">
            <div class="panel-title-row"><h2>报告留存</h2><span class="muted-text">仅展示新报告中心保存后的记录，旧周报/月报业务入口已废弃</span></div>
            <el-table :data="reportArchiveRows" stripe>
              <el-table-column prop="title" label="报告名称" min-width="260" />
              <el-table-column prop="type" label="报告类型" width="120" />
              <el-table-column prop="period" label="统计周期" width="180" />
              <el-table-column prop="owner" label="提交人" width="110" />
              <el-table-column prop="updated" label="更新时间" width="180" />
              <el-table-column prop="status" label="状态" width="110"><template #default="{row}"><el-tag :type="row.status==='已提交' ? 'success' : row.status==='草稿' ? 'warning' : 'info'">{{ row.status }}</el-tag></template></el-table-column>
            <el-table-column label="操作" width="280"><template #default="{row}"><el-button text @click="viewReport(row)">查看</el-button><el-button text @click="editReport(row)">编辑</el-button><el-button text @click="exportSavedReport(row)">导出Word</el-button><el-button v-if="isSystemAdmin" text type="danger" @click="deleteReport(row)">删除</el-button></template></el-table-column>
            </el-table>
          </section>
        </section>

        <section v-if="['knowledgeHome','knowledgePaper','knowledgeCert','knowledgeTech','knowledgePatent','knowledgeTemplate'].includes(active)" class="knowledge-management">
          <div class="screen-title"><div><h1>{{ active==='knowledgeHome' ? '知识库' : knowledgeCategory }}</h1><p>知识文件分类沉淀，支持上传、预览、下载与业务复用</p></div><el-button type="primary" @click="openKnowledgeUpload"><el-icon><Upload /></el-icon>上传文件</el-button></div>
          <div class="toolbar knowledge-toolbar"><el-input v-model="knowledgeKeyword" placeholder="搜索文件名称或知识分类" clearable /><el-button>查询</el-button></div>
          <section class="panel">
            <el-table :data="filteredKnowledgeFiles" stripe>
              <el-table-column prop="title" label="文件名称" min-width="300" />
              <el-table-column prop="category" label="所属知识库" width="170" />
              <el-table-column prop="type" label="格式" width="100" />
              <el-table-column prop="owner" label="维护团队" width="120" />
              <el-table-column prop="uploader" label="上传者" width="120" />
              <el-table-column prop="updated" label="更新时间" width="140" />
              <el-table-column label="操作" width="270"><template #default="{row}"><el-button text @click="previewKnowledge(row)">预览</el-button><el-button text @click="downloadKnowledge(row)">下载</el-button><el-button text @click="ElMessage.success('已引用为业务模板')">引用模板</el-button><el-button v-if="canDeleteKnowledge(row)" text type="danger" @click="deleteKnowledge(row)">删除</el-button></template></el-table-column>
            </el-table>
          </section>
        </section>

        <section v-if="active==='files'">
          <div class="toolbar">
            <el-upload :http-request="uploadFile" :data="{projectId: projects[0]?.id}" :show-file-list="false">
              <el-button type="primary">上传材料</el-button>
            </el-upload>
          </div>
          <el-table :data="files" stripe>
            <el-table-column prop="project_name" label="所属项目" />
            <el-table-column prop="file_name" label="文件名" />
            <el-table-column prop="file_type" label="类型" width="160" />
            <el-table-column prop="file_size" label="大小" width="110" />
            <el-table-column prop="uploaded_at" label="上传时间" width="180" />
          </el-table>
        </section>

        <section v-if="active==='systemUsers'">
          <div class="screen-title"><div><h1>用户管理</h1><p>账号、角色、状态和密码管理</p></div><el-button type="primary" @click="openUser()">新增用户</el-button></div>
          <div class="toolbar"><el-input v-model="keyword" placeholder="搜索用户名、姓名、手机" clearable @keyup.enter="loadSystemUsers" /><el-button @click="loadSystemUsers">搜索</el-button></div>
          <el-table :data="systemUsers" stripe>
            <el-table-column prop="username" label="用户名" width="130" />
            <el-table-column prop="real_name" label="姓名" width="130" />
            <el-table-column prop="phone" label="手机" width="130" />
            <el-table-column prop="email" label="邮箱" min-width="180" />
            <el-table-column prop="role_name" label="角色" width="130" />
            <el-table-column prop="status" label="状态" width="100" />
            <el-table-column prop="updated_at" label="更新时间" width="180" />
            <el-table-column label="操作" width="230" fixed="right">
              <template #default="{row}">
                <el-button text @click="openUser(row)">编辑</el-button>
                <el-button text @click="resetUserPassword(row)">重置密码</el-button>
                <el-button text type="danger" @click="disableUser(row)">禁用</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='systemRoles'">
          <div class="screen-title"><div><h1>角色管理</h1><p>配置角色和权限范围</p></div><el-button type="primary" @click="openRole()">新增角色</el-button></div>
          <el-table :data="systemRoles" stripe>
            <el-table-column prop="role_code" label="角色编码" width="140" />
            <el-table-column prop="role_name" label="角色名称" width="160" />
            <el-table-column prop="role_desc" label="说明" />
            <el-table-column prop="status" label="状态" width="100" />
            <el-table-column label="操作" width="190" fixed="right">
              <template #default="{row}">
                <el-button text @click="openRole(row)">编辑</el-button>
                <el-button text @click="editRolePermissions(row)">分配权限</el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>

        <section v-if="active==='systemPermissions'">
          <div class="screen-title"><div><h1>权限管理</h1><p>菜单、按钮和接口权限清单</p></div></div>
          <el-table :data="systemPermissions" stripe>
            <el-table-column prop="perm_code" label="权限编码" width="190" />
            <el-table-column prop="perm_name" label="权限名称" width="160" />
            <el-table-column prop="perm_type" label="类型" width="100" />
            <el-table-column prop="parent_code" label="上级权限" width="180" />
            <el-table-column prop="path_pattern" label="接口范围" show-overflow-tooltip />
            <el-table-column prop="status" label="状态" width="100" />
          </el-table>
        </section>

        <section v-if="active==='systemLoginLogs'">
          <div class="screen-title"><div><h1>登录日志</h1><p>记录账号登录时间、IP、位置、设备和状态</p></div></div>
          <div class="toolbar"><el-input v-model="keyword" placeholder="搜索账号、姓名或IP" clearable @keyup.enter="loadSystemLoginLogs" /><el-button @click="loadSystemLoginLogs">搜索</el-button></div>
          <el-table :data="systemLoginLogs" stripe>
            <el-table-column prop="username" label="账号" width="130" />
            <el-table-column prop="real_name" label="姓名" width="120" />
            <el-table-column prop="role_code" label="角色" width="110" />
            <el-table-column prop="login_ip" label="登录IP" width="150" />
            <el-table-column prop="login_location" label="登录位置" min-width="180" show-overflow-tooltip />
            <el-table-column prop="device_type" label="设备" width="100" />
            <el-table-column prop="browser" label="浏览器" width="140" />
            <el-table-column prop="login_status" label="状态" width="100"><template #default="{row}"><el-tag :type="row.login_status==='成功' ? 'success' : 'danger'">{{ row.login_status }}</el-tag></template></el-table-column>
            <el-table-column prop="fail_reason" label="失败原因" min-width="160" show-overflow-tooltip />
            <el-table-column prop="login_time" label="登录时间" width="180" />
          </el-table>
        </section>

        <section v-if="active==='costs'">
          <div class="toolbar"><el-button type="primary" @click="costDialog=true">新增费用</el-button></div>
          <el-table :data="costs" stripe>
            <el-table-column prop="project_name" label="所属项目" />
            <el-table-column prop="cost_type" label="费用类型" width="100" />
            <el-table-column prop="amount" label="金额" width="120" />
            <el-table-column prop="payment_status" label="付款状态" width="120" />
            <el-table-column prop="invoice_status" label="开票状态" width="120" />
            <el-table-column prop="remark" label="备注" />
          </el-table>
        </section>
        <section v-if="active==='mobileTasks'" class="mobile-work-page">
          <div class="screen-title"><div><h1>智能待办</h1><p>自动采集项目台账、合同、回款、材料和周期填报风险</p></div><el-button type="primary" @click="taskDialog=true">新建</el-button></div>
          <section class="task-center desktop-only">
            <div class="task-kpi-row">
              <article v-for="item in activeIntelligentTodoStats" :key="'page-' + item.name" :class="item.level"><strong>{{ item.count }}</strong><span>{{ item.name }}</span></article>
            </div>
            <section class="panel task-ai-summary">
              <div><strong>AI分析摘要</strong><span>本周期新增7项待办，其中回款异常2项、交付临期3项。建议优先处理年审逾期、已交付未回款和补正材料临期事项。</span></div>
              <div class="task-filter-bar"><button class="active">全部</button><button>逾期</button><button>回款异常</button><button>资料缺失</button><button>周期填报</button></div>
            </section>
            <div class="panel-title-row task-section-title"><h2>待处理事项</h2><span class="muted-text">待处理事项会同步展示在运营大屏</span></div>
            <section class="task-board">
              <article v-for="row in activeIntelligentTodos" :key="'page-task-' + row.title" class="task-card">
                <header><div><strong>{{ row.title }}</strong><span>{{ row.project }}</span></div><el-tag size="small" :type="row.priority==='高' ? 'danger' : 'warning'">{{ row.priority }}</el-tag></header>
                <div class="task-meta"><span>{{ row.source }}</span><span>{{ row.due }}</span><span>负责人：系统识别</span></div>
                <p><b>原因：</b>{{ row.reason }}</p>
                <p><b>建议：</b>{{ row.action }}</p>
                <footer><el-button @click="openTaskLedger(row)">查看台账</el-button><el-button @click="openTaskAiReply(row)">AI建议回复</el-button><el-button type="primary" @click="openTaskHandle(row)">处理过程</el-button><el-button @click="archiveTodo(row)">归档</el-button></footer>
              </article>
              <div v-if="!activeIntelligentTodos.length" class="empty-state">暂无待处理事项</div>
            </section>
            <div class="panel-title-row task-section-title"><h2>已处理待归档</h2><span class="muted-text">确认无需继续展示后可归档</span></div>
            <section class="task-board handled-task-board">
              <article v-for="row in handledIntelligentTodos" :key="'handled-task-' + row.title" class="task-card handled">
                <header><div><strong>{{ row.title }}</strong><span>{{ row.project }}</span></div><el-tag size="small" type="success">已处理</el-tag></header>
                <div class="task-meta"><span>{{ row.source }}</span><span>{{ row.due }}</span></div>
                <div v-if="todoProcessRows(row).length" class="task-process-log"><strong>最近处理</strong><span>{{ todoProcessRows(row)[0].handledAt }} · {{ todoProcessRows(row)[0].result }}</span><p>{{ todoProcessRows(row)[0].remark }}</p></div>
                <p><b>建议：</b>{{ row.action }}</p>
                <footer><el-button @click="openTaskHandle(row)">处理过程</el-button><el-button type="primary" @click="archiveTodo(row)">归档</el-button><el-button @click="restoreTodo(row)">恢复待处理</el-button></footer>
              </article>
              <div v-if="!handledIntelligentTodos.length" class="empty-state">暂无已处理待归档事项</div>
            </section>
            <div class="panel-title-row task-section-title archive-title"><h2>已归档事项</h2><span class="muted-text">已归档事项不再在运营大屏展示</span></div>
            <section class="task-board archived-task-board">
              <article v-for="row in archivedIntelligentTodos" :key="'archived-task-' + row.title" class="task-card archived">
                <header><div><strong>{{ row.title }}</strong><span>{{ row.project }}</span></div><el-tag size="small" type="info">已归档</el-tag></header>
                <div class="task-meta"><span>{{ row.source }}</span><span>{{ row.due }}</span></div>
                <div v-if="todoProcessRows(row).length" class="task-process-log"><strong>归档前处理</strong><span>{{ todoProcessRows(row)[0].handledAt }} · {{ todoProcessRows(row)[0].result }}</span><p>{{ todoProcessRows(row)[0].remark }}</p></div>
                <p><b>原因：</b>{{ row.reason }}</p>
                <footer><el-button @click="restoreTodo(row)">恢复待处理</el-button></footer>
              </article>
              <div v-if="!archivedIntelligentTodos.length" class="empty-state">暂无已归档事项</div>
            </section>
          </section>
          <div class="mobile-card-list mobile-only">
            <article v-for="row in mobileTasks" :key="'task-' + row.id">
              <header><strong>{{ row.task_name }}</strong><el-tag size="small" :type="row.priority==='高' ? 'danger' : 'warning'">{{ row.priority }}</el-tag></header>
              <p>{{ row.project_name || '通用事项' }} · {{ row.assignee_name || '未指定处理人' }}</p>
              <div class="mobile-task-foot"><span>截止 {{ row.due_date || '未设置' }}</span><el-button text type="primary" @click.stop="openTaskHandle(row)">处理过程</el-button><el-button text @click.stop="archiveTodo(row)">归档</el-button></div>
            </article>
            <div v-if="!mobileTasks.length" class="mobile-empty">暂无待处理任务</div>
            <article v-for="row in handledMobileTasks" :key="'handled-mobile-' + row.id">
              <header><strong>{{ row.task_name }}</strong><el-tag size="small" type="success">已处理</el-tag></header>
              <p>{{ row.project_name || '通用事项' }} · {{ row.assignee_name || '未指定处理人' }}</p>
              <div class="mobile-task-foot"><span>待归档</span><el-button text @click.stop="openTaskHandle(row)">处理过程</el-button><el-button text type="primary" @click.stop="archiveTodo(row)">归档</el-button><el-button text @click.stop="restoreTodo(row)">恢复</el-button></div>
            </article>
            <div class="mobile-archive-title">已归档事项</div>
            <article v-for="row in archivedMobileTasks" :key="'archive-mobile-' + row.id" class="archived">
              <header><strong>{{ row.task_name }}</strong><el-tag size="small" type="info">已归档</el-tag></header>
              <p>{{ row.project_name || '通用事项' }} · {{ row.assignee_name || '未指定处理人' }}</p>
              <div class="mobile-task-foot"><span>不再展示在运营大屏</span><el-button text @click.stop="restoreTodo(row)">恢复</el-button></div>
            </article>
          </div>
        </section>
        <section v-if="active==='mobileAi' && canUseAi" class="mobile-ai-page">
          <section class="mobile-ai-insights mobile-only">
            <div class="mobile-panel-head"><strong>今日洞察</strong></div>
            <div class="insight-grid">
              <button type="button" @click="sendAiQuestion('查看未回款')"><span>待回款</span><b>{{ unpaidProjects.length }}<small>项</small></b></button>
              <button type="button" @click="sendAiQuestion('认证年审提醒')"><span>年审临期</span><b>{{ mobileReviewAlerts.length }}<small>项</small></b></button>
              <button type="button" @click="openMobilePage('mobileTasks')"><span>逾期任务</span><b>{{ mobileTasks.length }}<small>项</small></b></button>
            </div>
          </section>
          <section class="mobile-ai-chat mobile-only">
            <div class="mobile-panel-head"><strong>快捷提问</strong></div>
            <div class="ai-suggestions">
              <el-button v-for="item in aiSuggestions" :key="item" size="small" round @click="sendAiQuestion(item)">{{ item }}</el-button>
            </div>
            <div class="ai-messages">
              <div v-for="(msg,index) in aiMessages" :key="index" class="ai-message-row" :class="msg.role"><span v-if="msg.role==='assistant'" class="assistant-mark">AI</span><div class="ai-message" :class="msg.role">{{ msg.text }}</div></div>
            </div>
            <div class="ai-input-row">
              <el-input v-model="aiQuestion" placeholder="请输入问题" @keyup.enter="sendAiQuestion()" />
              <el-button type="primary" :loading="aiSending" @click="sendAiQuestion()"><el-icon><Promotion /></el-icon></el-button>
            </div>
          </section>
        </section>
        <section v-if="active==='mobileProfile'" class="mobile-profile-page">
          <div class="mobile-profile-hero">
            <div class="profile-avatar"><img :src="appLogo" alt="亿动优创" /></div>
            <div><h1>{{ user?.real_name || user?.username || '用户' }}</h1><p>亿动优创 · 科技有限公司</p></div>
            <el-icon><ArrowRight /></el-icon>
          </div>
          <div class="mobile-profile-shortcuts">
            <button type="button"><el-icon><User /></el-icon><span>个人信息</span></button>
            <button type="button"><el-icon><UserFilled /></el-icon><span>团队管理</span></button>
            <button type="button" @click="openMobilePage('mobileTasks')"><el-icon><Bell /></el-icon><span>消息中心</span></button>
            <button type="button"><el-icon><Star /></el-icon><span>收藏</span></button>
          </div>
          <div class="mobile-profile-actions">
            <button type="button" @click="enableNotifications"><el-icon><Bell /></el-icon><span>{{ notificationsEnabled ? '通知设置（已开启）' : '通知设置' }}</span><el-icon><ArrowRight /></el-icon></button>
            <button type="button" @click="biometricEnabled ? disableBiometricLogin() : enableBiometricLogin()"><el-icon><Pointer /></el-icon><span>指纹登录{{ biometricEnabled ? '（已开启）' : '' }}</span><el-icon><ArrowRight /></el-icon></button>
            <button type="button" @click="openMobilePage('appDownloads')"><el-icon><Download /></el-icon><span>APP下载</span><el-icon><ArrowRight /></el-icon></button>
            <button type="button" @click="changePasswordVisible = true"><el-icon><Lock /></el-icon><span>修改密码</span><el-icon><ArrowRight /></el-icon></button>
            <button type="button"><el-icon><InfoFilled /></el-icon><span>版本信息</span><el-icon><ArrowRight /></el-icon></button>
          </div>
          <div class="mobile-version-panel"><div><strong>V2.2</strong><em>最新版本</em><small>Build 28 · 发布日期：2026-05-29</small></div><a :href="appDownloadUrl(appVersions[0].file)" download><el-icon><Download /></el-icon></a></div>
          <button class="mobile-profile-logout" type="button" @click="logout"><el-icon><SwitchButton /></el-icon>退出登录</button>
        </section>
        <section v-if="active==='appDownloads'" class="app-download-page">
          <div class="screen-title">
            <div><h1>APP下载</h1><p>运营管理平台 Android 安装包与历史版本</p></div>
          </div>
          <div class="download-version-list">
            <article v-for="item in appVersions" :key="item.file" class="download-version">
              <img :src="appLogo" alt="亿动优创" />
              <div class="download-meta">
                <div class="download-title"><strong>运营管理平台 {{ item.version }}</strong><el-tag v-if="item.latest" type="success">最新版本</el-tag></div>
                <p>{{ item.name }} · 发布日期 {{ item.date }} · Android 6.0 及以上</p>
                <div class="download-features"><span v-for="feature in item.features" :key="feature">{{ feature }}</span></div>
              </div>
              <a class="download-link" :href="appDownloadUrl(item.file)" download><el-icon><Download /></el-icon>下载 APK</a>
            </article>
          </div>
        </section>
        <div v-if="active==='dashboard' && assistantVisible && canUseAi" class="ai-assistant desktop-ai-assistant">
          <transition name="ai-pop">
            <section v-if="aiOpen" class="ai-panel">
              <div class="ai-panel-head">
                <div><strong>AI运营助手</strong><span>项目、回款、年审、专利、报表与知识库</span></div>
                <el-button text @click="aiOpen=false">收起</el-button>
              </div>
              <div class="ai-messages">
                <div v-for="(msg,index) in aiMessages" :key="index" class="ai-message" :class="msg.role">
                  {{ msg.text }}
                </div>
              </div>
              <div class="ai-suggestions">
                <el-button v-for="item in aiSuggestions" :key="item" size="small" round @click="sendAiQuestion(item)">{{ item }}</el-button>
              </div>
              <div class="ai-input-row">
                <el-input v-model="aiQuestion" placeholder="例如：统计本月未回款项目" @keyup.enter="sendAiQuestion()" />
                <el-button type="primary" :loading="aiSending" @click="sendAiQuestion()">提问</el-button>
              </div>
            </section>
          </transition>
          <section v-if="!aiOpen" class="ai-idle-bubble">
            <button class="ai-hide" type="button" title="隐藏助手" @click="assistantVisible=false">×</button>
            <strong>AI助手</strong>
            <span>问我经营数据 / 检索知识库</span>
          </section>
          <button class="ai-avatar ai-bear-avatar" @click="aiOpen=!aiOpen" title="AI运营助手">
            <span class="ai-owl-orbit"><img :src="aiAssistantIcon" alt="AI助手" /></span>
            <span class="ai-badge">问</span>
          </button>
        </div>
        <button v-else-if="active==='dashboard' && canUseAi" class="ai-reopen desktop-ai-assistant" type="button" title="显示AI助手" @click="assistantVisible=true"><el-icon><ChatDotRound /></el-icon></button>
      </el-main>
      <nav class="mobile-bottom-nav mobile-only">
        <button :class="{active: active==='dashboard'}" @click="openMobilePage('dashboard')"><el-icon><DataBoard /></el-icon><span>工作台</span></button>
        <button :class="{active: active==='projects'}" @click="openMobilePage('projects')"><el-icon><FolderOpened /></el-icon><span>业务</span></button>
        <button :class="{active: active==='contracts'}" @click="openMobilePage('contracts')"><el-icon><Tickets /></el-icon><span>合同</span></button>
        <button v-if="canUseAi" :class="{active: active==='mobileAi'}" @click="openMobilePage('mobileAi')"><el-icon><ChatDotRound /></el-icon><span>AI</span></button>
        <button :class="{active: active==='mobileProfile'}" @click="openMobilePage('mobileProfile')"><el-icon><User /></el-icon><span>我的</span></button>
      </nav>
  <el-dialog v-model="reportViewDialog" title="报告查看" width="760px">
    <div v-if="selectedReport" class="report-viewer">
      <h2>{{ selectedReport.title }}</h2>
      <p>{{ selectedReport.type }} · {{ selectedReport.period }} · {{ selectedReport.owner }} · {{ selectedReport.status }}</p>
      <pre>{{ selectedReport.content }}</pre>
    </div>
    <template #footer><el-button @click="reportViewDialog=false">关闭</el-button><el-button type="primary" @click="reportViewDialog=false; editReport(selectedReport)">编辑</el-button></template>
  </el-dialog>
  <el-dialog v-model="reportEditDialog" title="编辑报告" width="820px">
    <el-form :model="reportEditForm" label-width="92px" class="report-edit-form">
      <el-form-item label="报告名称"><el-input v-model="reportEditForm.title" /></el-form-item>
      <el-form-item label="报告类型"><el-select v-model="reportEditForm.type" disabled><el-option label="运营周报" value="运营周报"/><el-option label="运营月报" value="运营月报"/><el-option label="工作周报" value="工作周报"/><el-option label="下周计划" value="下周计划"/></el-select></el-form-item>
      <el-form-item label="统计周期"><el-input v-model="reportEditForm.period" /></el-form-item>
      <el-form-item label="提交人"><el-input v-model="reportEditForm.owner" /></el-form-item>
      <el-form-item label="状态"><el-select v-model="reportEditForm.status"><el-option label="草稿" value="草稿"/><el-option label="待完善" value="待完善"/><el-option label="已提交" value="已提交"/></el-select></el-form-item>
      <el-form-item label="报告内容" class="report-content-field"><el-input v-model="reportEditForm.content" type="textarea" :rows="12" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="reportEditDialog=false">取消</el-button><el-button type="primary" @click="saveReportEdit">保存修改</el-button></template>
  </el-dialog>
  <el-dialog v-model="knowledgeUploadDialog" title="上传知识文件" width="720px">
    <el-form :model="knowledgeUploadForm" label-width="92px" class="knowledge-upload-form">
      <el-form-item label="文件">
        <el-upload drag :auto-upload="false" :limit="1" :on-change="handleKnowledgeFileChange">
          <el-icon><Upload /></el-icon>
          <div class="el-upload__text">拖拽文件到这里，或点击选择文件</div>
          <template #tip><div class="el-upload__tip">支持 PDF、DOCX、XLSX、PPTX、图片等知识文件</div></template>
        </el-upload>
      </el-form-item>
      <el-form-item label="知识标题"><el-input v-model="knowledgeUploadForm.title" placeholder="默认使用文件名，可手工修改" /></el-form-item>
      <el-form-item label="所属知识库"><el-select v-model="knowledgeUploadForm.category"><el-option v-for="item in knowledgeCategories.filter(item => item !== '全部')" :key="item" :label="item" :value="item" /></el-select></el-form-item>
      <el-form-item label="维护人"><el-input v-model="knowledgeUploadForm.owner" /></el-form-item>
      <el-form-item label="摘要说明"><el-input v-model="knowledgeUploadForm.summary" type="textarea" :rows="4" placeholder="可填写适用场景、关键词、版本说明" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="knowledgeUploadDialog=false">取消</el-button><el-button type="primary" @click="saveKnowledgeUpload">上传入库</el-button></template>
  </el-dialog>
  <el-dialog v-model="knowledgePreviewDialog" title="知识文件预览" width="720px">
    <div v-if="selectedKnowledgeFile" class="knowledge-preview">
      <h2>{{ selectedKnowledgeFile.title }}</h2>
      <p>{{ selectedKnowledgeFile.category }} · {{ selectedKnowledgeFile.type }} · {{ selectedKnowledgeFile.updated }} · 上传者：{{ selectedKnowledgeFile.uploader || selectedKnowledgeFile.owner }}</p>
      <div class="knowledge-preview-box">
        <strong>{{ selectedKnowledgeFile.type }} 文件预览</strong>
        <span>{{ selectedKnowledgeFile.summary || '正式版将接入在线预览服务；当前原型展示文件基础信息，并支持下载。' }}</span>
      </div>
    </div>
    <template #footer><el-button @click="knowledgePreviewDialog=false">关闭</el-button><el-button type="primary" @click="downloadKnowledge(selectedKnowledgeFile)">下载</el-button></template>
  </el-dialog>
  <el-dialog v-model="announcementDialog" title="运营事务通知" width="760px">
    <el-form :model="announcementForm" label-width="90px" class="project-form">
      <el-form-item label="通知标题" class="full"><el-input v-model="announcementForm.title" placeholder="请输入通知标题" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="发布范围"><el-input v-model="announcementForm.scope" placeholder="例如：全员、认证组、商务组" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="发布人"><el-input v-model="announcementForm.publisher" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="发布日期"><el-date-picker v-model="announcementForm.publishDate" value-format="YYYY-MM-DD" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="有效期至"><el-date-picker v-model="announcementForm.expireDate" value-format="YYYY-MM-DD" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="状态"><el-select v-model="announcementForm.status" :disabled="!canManageAnnouncements"><el-option label="草稿" value="草稿" /><el-option label="已发布" value="已发布" /></el-select></el-form-item>
      <el-form-item label="置顶"><el-switch v-model="announcementForm.pinned" :disabled="!canManageAnnouncements" /></el-form-item>
      <el-form-item label="通知内容" class="full"><el-input v-model="announcementForm.summary" type="textarea" :rows="5" placeholder="填写运营事务通知正文或摘要，运营大屏展示摘要信息" :disabled="!canManageAnnouncements" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="announcementDialog=false">{{ canManageAnnouncements ? '取消' : '关闭' }}</el-button><el-button v-if="canManageAnnouncements" type="primary" @click="saveAnnouncement">{{ announcementForm.status === '已发布' ? '发布通知' : '保存草稿' }}</el-button></template>
  </el-dialog>

  <el-dialog v-model="crmCustomerDialog" :title="crmCustomerPool==='public' ? '公海客户' : '私域客户'" width="860px">
    <el-form :model="crmCustomerForm" label-width="104px" class="project-form">
      <el-form-item label="客户名称"><el-input v-model="crmCustomerForm.customerName" /></el-form-item>
      <el-form-item label="信用代码"><el-input v-model="crmCustomerForm.creditCode" /></el-form-item>
      <el-form-item label="联系人"><el-input v-model="crmCustomerForm.contactName" /></el-form-item>
      <el-form-item label="联系电话"><el-input v-model="crmCustomerForm.contactPhone" /></el-form-item>
      <el-form-item label="微信"><el-input v-model="crmCustomerForm.wechat" /></el-form-item>
      <el-form-item label="地区"><el-input v-model="crmCustomerForm.region" /></el-form-item>
      <el-form-item label="行业"><el-input v-model="crmCustomerForm.industry" /></el-form-item>
      <el-form-item label="来源"><el-input v-model="crmCustomerForm.source" /></el-form-item>
      <el-form-item label="意向业务"><el-select v-model="crmCustomerForm.serviceInterest"><el-option label="认证" value="认证" /><el-option label="软著" value="软著" /><el-option label="专利" value="专利" /><el-option label="论文" value="论文" /><el-option label="商标" value="商标" /><el-option label="组合服务" value="组合服务" /></el-select></el-form-item>
      <el-form-item label="客户等级"><el-select v-model="crmCustomerForm.customerLevel"><el-option label="A" value="A" /><el-option label="B" value="B" /><el-option label="C" value="C" /><el-option label="高意向" value="高意向" /><el-option label="重点" value="重点" /></el-select></el-form-item>
      <el-form-item label="客户状态"><el-select v-model="crmCustomerForm.status"><el-option label="新客户" value="新客户" /><el-option label="已接通" value="已接通" /><el-option label="有需求" value="有需求" /><el-option label="已报价" value="已报价" /><el-option label="待回访" value="待回访" /><el-option label="无效" value="无效" /></el-select></el-form-item>
      <el-form-item label="成交状态"><el-select v-model="crmCustomerForm.dealStatus"><el-option label="未成交" value="未成交" /><el-option label="已成交" value="已成交" /></el-select></el-form-item>
      <el-form-item label="下次跟进"><el-date-picker v-model="crmCustomerForm.nextFollowDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="保护截止"><el-date-picker v-model="crmCustomerForm.protectedUntil" value-format="YYYY-MM-DD" clearable /></el-form-item>
      <el-form-item label="保护原因"><el-input v-model="crmCustomerForm.protectedReason" /></el-form-item>
      <el-form-item label="客户标签" class="full"><el-input v-model="crmCustomerForm.tags" placeholder="例如：ISO27001、高企、软著、发明专利、高意向" /></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="crmCustomerForm.remark" type="textarea" :rows="4" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="crmCustomerDialog=false">取消</el-button><el-button type="primary" @click="saveCrmCustomer">保存到数据库</el-button></template>
  </el-dialog>

  <el-dialog v-model="crmImportDialog" title="导入公海客户" width="1180px" top="5vh">
    <div class="crm-import-toolbar">
      <el-button @click="downloadCrmImportTemplate">下载导入模板</el-button>
      <el-upload :http-request="previewCrmImport" accept=".xlsx,.xls" :show-file-list="false" :disabled="crmImportLoading">
        <el-button type="primary" :loading="crmImportLoading">选择Excel并校验</el-button>
      </el-upload>
      <span class="muted-text">上传后先写入数据库导入批次，确认同步后进入公海客户池。</span>
    </div>

    <div v-if="crmImportBatch" class="crm-import-result">
      <div class="metric-grid crm-import-metrics">
        <div class="metric"><label>总行数</label><b>{{ crmImportBatch.totalCount || 0 }}</b></div>
        <div class="metric"><label>可新增</label><b>{{ crmImportBatch.validCount || 0 }}</b></div>
        <div class="metric warn"><label>公海重复</label><b>{{ crmImportBatch.duplicateCount || 0 }}</b></div>
        <div class="metric danger"><label>错误/私域冲突</label><b>{{ crmImportBatch.errorCount || 0 }}</b></div>
      </div>
      <div class="toolbar project-toolbar crm-import-confirm">
        <strong>{{ crmImportBatch.fileName }} · {{ crmImportBatch.batchNo }}</strong>
        <div v-if="crmImportBatch.status==='PREVIEW'">
          <el-select v-model="crmImportStrategy" style="width:190px">
            <el-option label="跳过公海重复客户" value="SKIP" />
            <el-option label="更新公海重复客户" value="UPDATE" />
            <el-option label="合并非空字段" value="MERGE" />
          </el-select>
          <el-button type="primary" :loading="crmImportLoading" @click="confirmCrmImport">确认同步到公海</el-button>
        </div>
        <el-tag v-else type="success">已同步数据库</el-tag>
      </div>
      <el-table :data="crmImportBatch.rows || []" stripe height="360">
        <el-table-column prop="rowNo" label="行号" width="70" />
        <el-table-column prop="customerName" label="客户名称" min-width="180" show-overflow-tooltip />
        <el-table-column prop="contactName" label="联系人" width="100" />
        <el-table-column prop="contactPhone" label="联系电话" width="140" />
        <el-table-column prop="serviceInterest" label="意向业务" width="100" />
        <el-table-column prop="source" label="客户来源" width="120" />
        <el-table-column prop="sourcePrivateOwner" label="原私域负责人" width="120" />
        <el-table-column label="校验结果" width="130">
          <template #default="{row}">
            <el-tag v-if="row.validationStatus==='VALID'" type="success">可导入</el-tag>
            <el-tag v-else-if="row.validationStatus==='DUPLICATE'" type="warning">公海重复</el-tag>
            <el-tag v-else-if="row.validationStatus==='PRIVATE_DUPLICATE'" type="danger">私域冲突</el-tag>
            <el-tag v-else type="danger">数据错误</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="errorMessage" label="说明" min-width="230" show-overflow-tooltip />
      </el-table>
    </div>

    <div class="crm-import-history">
      <h3>最近导入批次</h3>
      <el-table :data="crmImportBatches" size="small" height="190">
        <el-table-column prop="fileName" label="文件" min-width="180" show-overflow-tooltip />
        <el-table-column prop="createdByName" label="导入人" width="100" />
        <el-table-column prop="createdAt" label="上传时间" width="150" />
        <el-table-column prop="totalCount" label="总数" width="70" />
        <el-table-column prop="successCount" label="成功" width="70" />
        <el-table-column prop="status" label="状态" width="100"><template #default="{row}"><el-tag :type="row.status==='CONFIRMED' ? 'success' : 'warning'">{{ row.status==='CONFIRMED' ? '已同步' : '待确认' }}</el-tag></template></el-table-column>
        <el-table-column label="操作" width="90"><template #default="{row}"><el-button text @click="viewCrmImportBatch(row)">查看</el-button></template></el-table-column>
      </el-table>
    </div>
    <template #footer><el-button @click="crmImportDialog=false">关闭</el-button></template>
  </el-dialog>

  <el-dialog v-model="crmReleaseDialog" title="释放到公海客户池" width="520px">
    <el-form :model="crmReleaseForm" label-width="92px">
      <el-form-item label="客户"><strong>{{ crmReleaseTarget?.customerName }}</strong></el-form-item>
      <el-form-item label="释放原因"><el-select v-model="crmReleaseForm.reason"><el-option label="暂无需求" value="暂无需求" /><el-option label="多次未接通" value="多次未接通" /><el-option label="客户暂缓" value="客户暂缓" /><el-option label="价格不合适" value="价格不合适" /><el-option label="重复客户" value="重复客户" /><el-option label="其他" value="其他" /></el-select></el-form-item>
      <el-form-item label="补充说明"><el-input v-model="crmReleaseForm.remark" type="textarea" :rows="4" /></el-form-item>
      <div class="muted-text">释放后将进入公海客户池，并保留来源私域人用于后续成交业绩结算。</div>
    </el-form>
    <template #footer><el-button @click="crmReleaseDialog=false">取消</el-button><el-button type="primary" @click="releaseCrmCustomer()">确认释放</el-button></template>
  </el-dialog>

  <el-dialog v-model="opportunityDialog" title="商机信息" width="900px">
    <el-form :model="opportunityForm" label-width="96px" class="opportunity-form">
      <el-form-item label="商机编号"><el-input v-model="opportunityForm.code" /></el-form-item>
      <el-form-item label="客户名称"><el-input v-model="opportunityForm.customer" /></el-form-item>
      <el-form-item label="联系人"><el-input v-model="opportunityForm.contact" /></el-form-item>
      <el-form-item label="联系电话"><el-input v-model="opportunityForm.phone" /></el-form-item>
      <el-form-item label="业务类型"><el-select v-model="opportunityForm.type"><el-option v-for="type in projectTypes" :key="type" :label="type" :value="type" /></el-select></el-form-item>
      <el-form-item label="商机名称"><el-input v-model="opportunityForm.title" /></el-form-item>
      <el-form-item label="来源"><el-input v-model="opportunityForm.source" /></el-form-item>
      <el-form-item label="阶段"><el-select v-model="opportunityForm.stage"><el-option v-for="stage in opportunityStages" :key="stage" :label="stage" :value="stage" /></el-select></el-form-item>
      <el-form-item label="预计金额"><el-input-number v-model="opportunityForm.amount" :min="0" :step="1000" /></el-form-item>
      <el-form-item label="赢率"><el-slider v-model="opportunityForm.probability" :min="0" :max="100" /></el-form-item>
      <el-form-item label="负责人"><el-input v-model="opportunityForm.owner" /></el-form-item>
      <el-form-item label="下次跟进"><el-date-picker v-model="opportunityForm.nextDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="下一步动作" class="form-wide"><el-input v-model="opportunityForm.nextAction" /></el-form-item>
      <el-form-item label="跟进记录" class="form-wide"><el-input v-model="opportunityForm.lastFollow" type="textarea" :rows="4" /></el-form-item>
      <el-form-item label="商机附件" class="form-wide">
        <div class="opportunity-attachment-box">
          <input type="file" multiple @change="handleOpportunityAttachmentChange" />
          <div class="muted-text">可上传方案报价单、需求沟通记录单、会议纪要、合同草案、客户需求资料等售前业务附件</div>
          <div v-if="opportunityForm.attachments && opportunityForm.attachments.length" class="opportunity-attachment-list">
            <article v-for="(file,index) in opportunityForm.attachments" :key="file.name + index"><span>{{ file.category || '商机附件' }}</span><strong>{{ file.name }}</strong><small>{{ file.size ? Math.ceil(file.size / 1024) + 'KB' : '已归档' }}</small><el-button text type="danger" @click="removeOpportunityAttachment(index)">移除</el-button></article>
          </div>
        </div>
      </el-form-item>
    </el-form>
    <template #footer><el-button @click="opportunityDialog=false">取消</el-button><el-button type="primary" @click="saveOpportunity">保存商机</el-button></template>
  </el-dialog>
  <el-dialog v-model="taskDialog" title="新建智能待办" width="860px" class="task-dialog">
    <el-form :model="taskForm" label-width="104px" class="task-form">
      <section class="task-dialog-section">
        <h3>基础信息</h3>
        <div class="task-form-grid">
          <el-form-item label="事项名称"><el-input v-model="taskForm.taskName" placeholder="例如：软件开发服务合同待回款" /></el-form-item>
          <el-form-item label="待办类型"><el-select v-model="taskForm.taskType"><el-option label="交付临期" value="交付临期"/><el-option label="回款异常" value="回款异常"/><el-option label="资料缺失" value="资料缺失"/><el-option label="周期填报" value="周期填报"/><el-option label="自定义" value="自定义"/></el-select></el-form-item>
          <el-form-item label="优先级"><el-select v-model="taskForm.priority"><el-option label="高" value="高"/><el-option label="中" value="中"/><el-option label="低" value="低"/></el-select></el-form-item>
          <el-form-item label="截止日期"><el-date-picker v-model="taskForm.dueDate" type="date" value-format="YYYY-MM-DD" /></el-form-item>
          <el-form-item label="负责人"><el-input v-model="taskForm.assigneeName" placeholder="默认可由系统识别" /></el-form-item>
          <el-form-item label="所属项目"><el-select v-model="taskForm.projectId" placeholder="从项目台账选择" clearable><el-option v-for="item in projectOptions" :key="item.value" :label="item.label" :value="item.value" /></el-select></el-form-item>
        </div>
      </section>
      <section class="task-dialog-section">
        <h3>关联信息</h3>
        <div class="task-form-grid">
          <el-form-item label="来源模块"><el-select v-model="taskForm.sourceModule"><el-option label="项目台账" value="项目台账"/><el-option label="合同管理" value="合同管理"/><el-option label="论文跟踪" value="论文跟踪"/><el-option label="软著跟踪" value="软著跟踪"/><el-option label="认证跟踪" value="认证跟踪"/><el-option label="专利跟踪" value="专利跟踪"/><el-option label="商标跟踪" value="商标跟踪"/><el-option label="其他项目" value="其他项目"/></el-select></el-form-item>
          <el-form-item label="关联编号"><el-input v-model="taskForm.relatedNo" placeholder="合同号、项目编号或专题编号" /></el-form-item>
          <el-form-item label="客户名称"><el-input v-model="taskForm.customerName" placeholder="客户/委托单位" /></el-form-item>
          <el-form-item label="下次提醒"><el-date-picker v-model="taskForm.nextReminderDate" type="date" value-format="YYYY-MM-DD" /></el-form-item>
        </div>
      </section>
      <section class="task-dialog-section">
        <h3>处理规则</h3>
        <div class="task-rule-row">
          <el-switch v-model="taskForm.autoFillLedger" active-text="处理结果自动回填项目台账" />
          <el-switch v-model="taskForm.syncRelatedModule" active-text="同步到关联跟踪模块" />
          <el-button @click="taskForm.description='AI已根据项目台账识别：请关注预计完成时间、回款状态、资料完整性与最新进展。'">AI识别风险</el-button>
          <el-button @click="taskForm.description='建议：先核对项目台账关键字段，补齐处理说明，并同步更新对应跟踪模块。'">AI生成建议</el-button>
        </div>
        <el-form-item label="事项说明" class="task-wide-field"><el-input v-model="taskForm.description" type="textarea" :rows="4" placeholder="记录原因、需要跟进的字段、预期处理结果，可由AI辅助生成" /></el-form-item>
      </section>
    </el-form>
    <template #footer><el-button @click="taskDialog=false">取消</el-button><el-button type="primary" @click="saveTask">保存待办</el-button></template>
  </el-dialog>
  <el-drawer v-model="taskLedgerDrawer" title="关联项目台账" size="520px">
    <div v-if="selectedTodo" class="task-ledger-detail">
      <h3>{{ selectedTodo.title }}</h3>
      <p>{{ selectedTodo.company }}</p>
      <dl>
        <dt>项目编号</dt><dd>XM-2026-026</dd><dt>来源模块</dt><dd>{{ selectedTodo.source }}</dd><dt>合同金额</dt><dd>286,000.00</dd><dt>已回款</dt><dd>120,000.00</dd><dt>未回款</dt><dd>166,000.00</dd><dt>预计完成</dt><dd>{{ selectedTodo.date }}</dd><dt>当前阶段</dt><dd>{{ selectedTodo.reason }}</dd><dt>建议动作</dt><dd>{{ selectedTodo.action }}</dd>
      </dl>
      <div class="task-ledger-actions"><el-button type="primary">跳转项目台账</el-button><el-button>查看关联模块</el-button></div>
    </div>
  </el-drawer>
  <el-dialog v-model="taskAiDialog" title="AI建议回复" width="720px">
    <div v-if="selectedTodo" class="task-ai-box">
      <div class="task-handle-summary"><strong>{{ selectedTodo.title }}</strong><span>{{ selectedTodo.reason }}</span></div>
      <el-input v-model="taskAiForm.reply" type="textarea" :rows="6" />
      <div class="task-fill-fields"><span>同步字段</span><el-checkbox-group v-model="taskAiForm.fillFields"><el-checkbox label="回款说明"/><el-checkbox label="预计回款时间"/><el-checkbox label="当前阶段"/><el-checkbox label="最新进展"/><el-checkbox label="材料状态"/></el-checkbox-group></div>
    </div>
    <template #footer><el-button @click="taskAiForm.reply='已核实项目状态，将补齐处理说明并同步更新项目台账。'">生成简洁版本</el-button><el-button @click="navigator.clipboard?.writeText(taskAiForm.reply); ElMessage.success('已复制建议回复')">复制回复</el-button><el-button type="primary" @click="confirmTaskPrototype('AI建议已模拟回填项目台账')">确认并回填</el-button></template>
  </el-dialog>
  <el-dialog v-model="taskHandleDialog" title="处理并回填" width="760px">
    <el-form :model="taskHandleForm" label-width="112px" v-if="selectedTodo">
      <div class="task-handle-summary"><strong>{{ selectedTodo.title || selectedTodo.task_name }}</strong><span>{{ selectedTodo.project || selectedTodo.project_name || selectedTodo.company || '通用事项' }} · {{ selectedTodo.source || selectedTodo.source_module || '智能待办' }}</span></div>
      <el-form-item label="处理结果"><el-select v-model="taskHandleForm.result"><el-option label="已处理" value="已处理"/><el-option label="继续跟进" value="继续跟进"/><el-option label="转他人处理" value="转他人处理"/></el-select></el-form-item>
      <el-form-item label="回填说明"><el-input v-model="taskHandleForm.remark" type="textarea" :rows="4" /></el-form-item>
      <el-form-item label="下次提醒"><el-date-picker v-model="taskHandleForm.nextReminderDate" type="date" value-format="YYYY-MM-DD" clearable /></el-form-item>
      <div class="task-rule-row"><el-switch v-model="taskHandleForm.finishTask" active-text="完成当前待办" /><el-switch v-model="taskHandleForm.fillLedger" active-text="回填项目台账" /><el-switch v-model="taskHandleForm.syncModule" active-text="同步关联模块" /></div>
      <div class="task-backfill-preview"><strong>将更新字段</strong><span>最新进展、风险说明、预计完成时间、回款说明、处理日志</span></div>
      <div v-if="todoProcessRows(selectedTodo).length" class="task-process-history">
        <strong>历史处理过程</strong>
        <article v-for="(item,index) in todoProcessRows(selectedTodo)" :key="'process-' + index">
          <span>{{ item.handledAt }} · {{ item.result }}</span>
          <p>{{ item.remark || '未填写处理说明' }}</p>
        </article>
      </div>
    </el-form>
    <template #footer><el-button @click="taskHandleDialog=false">取消</el-button><el-button type="primary" @click="confirmTaskHandle">确认处理</el-button></template>
  </el-dialog>  <el-dialog v-model="periodDialog" title="选择统计周期" width="460px">
    <div class="period-dialog-body">
      <el-radio-group v-model="dashboardPeriodDraft.mode" class="period-picker">
        <el-radio-button label="year">按年</el-radio-button>
        <el-radio-button label="quarter">按季度</el-radio-button>
        <el-radio-button label="month">按月</el-radio-button>
        <el-radio-button label="all">全部</el-radio-button>
      </el-radio-group>
      <div v-if="dashboardPeriodDraft.mode !== 'all'" class="period-form-grid">
        <label>年份</label>
        <el-select v-model="dashboardPeriodDraft.year" class="period-select">
          <el-option v-for="year in dashboardYears" :key="year" :label="year + '年'" :value="year" />
        </el-select>
        <template v-if="dashboardPeriodDraft.mode === 'quarter'">
          <label>季度</label>
          <el-select v-model="dashboardPeriodDraft.quarter" class="period-select">
            <el-option v-for="quarter in quarterOptions" :key="quarter" :label="'第' + quarter + '季度'" :value="quarter" />
          </el-select>
        </template>
        <template v-if="dashboardPeriodDraft.mode === 'month'">
          <label>月份</label>
          <el-select v-model="dashboardPeriodDraft.month" class="period-select">
            <el-option v-for="month in monthOptions" :key="month" :label="month + '月'" :value="month" />
          </el-select>
        </template>
      </div>
    </div>
    <template #footer>
      <el-button @click="periodDialog=false">取消</el-button>
      <el-button type="primary" @click="confirmDashboardPeriod">确定</el-button>
    </template>
  </el-dialog>
    </el-container>
  </el-container>

  <el-dialog v-model="projectDialog" title="项目信息" width="860px">
    <el-form :model="projectForm" label-width="100px" class="project-form">
      <el-form-item label="序号"><el-input v-model="projectForm.excelSeq" /></el-form-item>
      <el-form-item label="项目类型"><el-select v-model="projectForm.projectType"><el-option v-for="type in projectTypes" :key="type" :label="type" :value="type" /></el-select></el-form-item>
      <el-form-item label="客户名称"><el-input v-model="projectForm.customerName" /></el-form-item>
      <el-form-item label="项目名称"><el-input v-model="projectForm.projectName" /></el-form-item>
      <el-form-item label="商机时间"><el-date-picker v-model="projectForm.businessTime" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="落单时间"><el-date-picker v-model="projectForm.orderTime" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="项目金额"><el-input-number v-model="projectForm.projectAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="采购单位"><el-input v-model="projectForm.purchaseUnit" /></el-form-item>
      <el-form-item label="采购额"><el-input-number v-model="projectForm.purchaseAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="净销售额"><el-input-number v-model="projectForm.netSalesAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="回款时间"><el-date-picker v-model="projectForm.paymentTime" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="回款金额"><el-input-number v-model="projectForm.paymentAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="未回款金额"><el-input-number v-model="projectForm.unpaidAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="项目进度"><el-input v-model="projectForm.currentStage" /></el-form-item>
      <el-form-item label="负责人"><el-input v-model="projectForm.ownerName" /></el-form-item>
      <el-form-item label="状态"><el-select v-model="projectForm.status"><el-option label="进行中" value="进行中" /><el-option label="待提交" value="待提交" /><el-option label="补正中" value="补正中" /><el-option label="已完成" value="已完成" /><el-option label="暂停" value="暂停" /></el-select></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="projectForm.remark" type="textarea" /></el-form-item>
      <div class="form-section full">资料上传</div>
      <el-form-item label="项目资料" class="full">
        <div class="archive-panel">
          <div class="archive-actions">
            <template v-if="projectForm.projectType==='软著'">
              <el-upload :http-request="uploadProjectApply" :show-file-list="false"><el-button>上传申请表</el-button></el-upload>
              <el-upload :http-request="uploadProjectSource" :show-file-list="false"><el-button>上传源代码</el-button></el-upload>
              <el-upload :http-request="uploadProjectManual" :show-file-list="false"><el-button>上传操作说明书</el-button></el-upload>
            </template>
            <template v-else-if="projectForm.projectType==='专利'">
              <el-upload :http-request="uploadProjectDisclosure" :show-file-list="false"><el-button>上传交底书</el-button></el-upload>
              <el-upload :http-request="uploadProjectSearch" :show-file-list="false"><el-button>上传检索报告</el-button></el-upload>
            </template>
            <template v-else-if="projectForm.projectType==='其他'">
              <el-upload :http-request="uploadProjectDelivery" :show-file-list="false"><el-button>上传交付资料</el-button></el-upload>
              <el-upload :http-request="uploadProjectAcceptance" :show-file-list="false"><el-button>上传验收资料</el-button></el-upload>
            </template>
            <el-upload :http-request="uploadProjectOther" :show-file-list="false"><el-button>上传其他资料</el-button></el-upload>
          </div>
          <div class="mobile-file-list mobile-only">
            <article v-for="row in projectFiles" :key="row.id"><div><strong>{{ row.file_category }}</strong><span>{{ row.file_name }}</span></div><el-button text @click="openFileUrl(row.file_url)">下载</el-button></article>
            <div v-if="!projectFiles.length" class="mobile-empty">保存后可上传资料</div>
          </div>
          <el-table class="dialog-file-table" :data="projectFiles" size="small" empty-text="保存后可上传资料">
            <el-table-column prop="file_category" label="资料类型" width="120" />
            <el-table-column prop="file_name" label="文件名" min-width="240" />
            <el-table-column label="操作" width="140">
              <template #default="{row}">
                <el-button text @click="openFileUrl(row.file_url)">下载</el-button>
                <el-button text type="danger" @click="deleteProjectFile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-form-item>
    </el-form>
    <template #footer><el-button @click="projectDialog=false">取消</el-button><el-button type="primary" @click="saveProject">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="certDialog" title="体系认证信息" width="860px">
    <el-form :model="certForm" label-width="110px" class="project-form">
      <el-form-item label="受认证公司"><el-input v-model="certForm.certifiedCompany" /></el-form-item>
      <el-form-item label="认证机构"><el-input v-model="certForm.certificationBody" /></el-form-item>
      <el-form-item label="认证科目" class="full">
        <div class="cert-subject-picker">
          <el-checkbox-group v-model="certForm.certificationSubjects">
            <el-checkbox v-for="item in certificationSubjectOptions" :key="item" :label="item">{{ item }}</el-checkbox>
          </el-checkbox-group>
          <el-input v-if="certForm.certificationSubjects.includes('其他')" v-model="certForm.otherCertificationSubject" placeholder="请输入其他认证科目" />
        </div>
      </el-form-item>
      <el-form-item label="认证标准"><el-input v-model="certForm.certificationStandard" /></el-form-item>
      <div class="form-section full">客户信息</div>
      <el-form-item label="客户方联系人"><el-input v-model="certForm.customerContact" /></el-form-item>
      <el-form-item label="联系方式"><el-input v-model="certForm.customerPhone" /></el-form-item>
      <div class="form-section full">证书与年审</div>
      <el-form-item label="证书编号"><el-input v-model="certForm.certificateNo" /></el-form-item>
      <el-form-item label="初审时间"><el-date-picker v-model="certForm.initialAuditDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="发证日期"><el-date-picker v-model="certForm.issueDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="证书有效期"><el-date-picker v-model="certForm.expiryDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="下次年审"><el-date-picker v-model="certForm.nextReviewDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="认证状态"><el-select v-model="certForm.status"><el-option label="意向" value="意向" /><el-option label="资料准备" value="资料准备" /><el-option label="审核安排中" value="审核安排中" /><el-option label="整改中" value="整改中" /><el-option label="已发证" value="已发证" /><el-option label="年审待安排" value="年审待安排" /><el-option label="年审完成" value="年审完成" /></el-select></el-form-item>
      <el-form-item label="负责人"><el-input v-model="certForm.ownerName" /></el-form-item>
      <div class="form-section full">金额信息</div>
      <el-form-item label="认证价格"><el-input-number v-model="certForm.certPrice" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="采购价格"><el-input-number v-model="certForm.purchasePrice" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="净销售额"><el-input-number v-model="certForm.netSalesAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="年审安排" class="full"><el-input v-model="certForm.annualReviewPlan" type="textarea" /></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="certForm.remark" type="textarea" /></el-form-item>
      <div class="form-section full">资料上传</div>
      <el-form-item label="认证资料" class="full">
        <div class="archive-panel">
          <div class="archive-actions">
            <el-upload :http-request="uploadCertOrder" :show-file-list="false"><el-button>上传合同/订单</el-button></el-upload>
            <el-upload :http-request="uploadCertApply" :show-file-list="false"><el-button>上传申请资料</el-button></el-upload>
            <el-upload :http-request="uploadCertPlan" :show-file-list="false"><el-button>上传审核计划</el-button></el-upload>
            <el-upload :http-request="uploadCertCertificate" :show-file-list="false"><el-button>上传证书</el-button></el-upload>
            <el-upload :http-request="uploadCertReview" :show-file-list="false"><el-button>上传年审资料</el-button></el-upload>
            <el-upload :http-request="uploadCertRectification" :show-file-list="false"><el-button>上传整改资料</el-button></el-upload>
            <el-upload :http-request="uploadCertOther" :show-file-list="false"><el-button>上传其他资料</el-button></el-upload>
          </div>
          <div class="mobile-file-list mobile-only">
            <article v-for="row in certFiles" :key="row.id"><div><strong>{{ row.file_category }}</strong><span>{{ row.file_name }}</span></div><el-button text @click="openFileUrl(row.file_url)">下载</el-button></article>
            <div v-if="!certFiles.length" class="mobile-empty">保存后可上传资料</div>
          </div>
          <el-table class="dialog-file-table" :data="certFiles" size="small" empty-text="保存后可上传资料">
            <el-table-column prop="file_category" label="资料类型" width="120" />
            <el-table-column prop="file_name" label="文件名" min-width="240" />
            <el-table-column label="操作" width="140">
              <template #default="{row}">
                <el-button text @click="openFileUrl(row.file_url)">下载</el-button>
                <el-button text type="danger" @click="deleteCertFile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-form-item>
    </el-form>
    <template #footer><el-button @click="certDialog=false">取消</el-button><el-button type="primary" @click="saveCert">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="operatorPatentDialog" title="运营商专利信息" width="920px">
    <el-form :model="operatorPatentForm" label-width="130px" class="project-form">
      <div class="form-section full">基础信息</div>
      <el-form-item label="编号"><el-input v-model="operatorPatentForm.patentNo" placeholder="保存后自动生成 DZL-0001" disabled /></el-form-item>
      <el-form-item label="运营商客户"><el-input v-model="operatorPatentForm.operatorCustomer" /></el-form-item>
      <el-form-item label="委托公司"><el-input v-model="operatorPatentForm.belongCompany" /></el-form-item>
      <el-form-item label="委托公司联系人"><el-input v-model="operatorPatentForm.clientCompanyContact" /></el-form-item>
      <el-form-item label="专利名称"><el-input v-model="operatorPatentForm.patentName" /></el-form-item>
      <el-form-item label="专利类型"><el-select v-model="operatorPatentForm.patentType"><el-option label="发明专利" value="发明专利" /><el-option label="实用新型" value="实用新型" /><el-option label="外观设计" value="外观设计" /><el-option label="技术交底书" value="技术交底书" /></el-select></el-form-item>
      <el-form-item label="客户对接人"><el-input v-model="operatorPatentForm.customerContact" /></el-form-item>
      <el-form-item label="专利摘要" class="full"><el-input v-model="operatorPatentForm.patentSummary" type="textarea" :rows="3" /></el-form-item>
      <div class="form-section full">金额信息</div>
      <el-form-item label="订单金额"><el-input-number v-model="operatorPatentForm.orderAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="采购金额"><el-input-number v-model="operatorPatentForm.purchaseAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="回款金额"><el-input-number v-model="operatorPatentForm.paymentAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="未回款金额"><el-input :model-value="money(Math.max(Number(operatorPatentForm.orderAmount || 0) - Number(operatorPatentForm.paymentAmount || 0), 0))" disabled /></el-form-item>
      <div class="form-section full">流程状态</div>
      <el-form-item label="当前进度"><el-select v-model="operatorPatentForm.currentProgress"><el-option label="待交底" value="待交底" /><el-option label="检索中" value="检索中" /><el-option label="撰写中" value="撰写中" /><el-option label="待提交" value="待提交" /><el-option label="已授权" value="已授权" /></el-select></el-form-item>
      <el-form-item label="交底状态"><el-select v-model="operatorPatentForm.disclosureStatus"><el-option label="未提供" value="未提供" /><el-option label="已通知" value="已通知" /><el-option label="需补充" value="需补充" /><el-option label="已提供" value="已提供" /></el-select></el-form-item>
      <el-form-item label="检索状态"><el-select v-model="operatorPatentForm.searchReportStatus"><el-option label="未检索" value="未检索" /><el-option label="检索中" value="检索中" /><el-option label="需复核" value="需复核" /><el-option label="已完成" value="已完成" /></el-select></el-form-item>
      <div class="form-section full">档案资料</div>
      <el-form-item label="档案信息" class="full">
        <div class="archive-panel">
          <div class="archive-actions">
            <el-upload :http-request="uploadDisclosureFile" :show-file-list="false"><el-button>上传交底书</el-button></el-upload>
            <el-upload :http-request="uploadSearchReportFile" :show-file-list="false"><el-button>上传检索报告</el-button></el-upload>
            <el-upload :http-request="uploadOtherPatentFile" :show-file-list="false"><el-button>上传其他资料</el-button></el-upload>
          </div>
          <div class="mobile-file-list mobile-only">
            <article v-for="row in operatorPatentFiles" :key="row.id"><div><strong>{{ row.file_category }}</strong><span>{{ row.file_name }}</span></div><el-button text @click="openFileUrl(row.file_url)">下载</el-button></article>
            <div v-if="!operatorPatentFiles.length" class="mobile-empty">保存后可上传档案资料</div>
          </div>
          <el-table class="dialog-file-table" :data="operatorPatentFiles" size="small" empty-text="保存后可上传档案资料">
            <el-table-column prop="file_category" label="资料类型" width="110" />
            <el-table-column prop="file_name" label="文件名" min-width="220" />
            <el-table-column label="操作" width="140">
              <template #default="{row}">
                <el-button text @click="openFileUrl(row.file_url)">下载</el-button>
                <el-button text type="danger" @click="deleteOperatorPatentFile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="operatorPatentForm.remark" type="textarea" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="operatorPatentDialog=false">取消</el-button><el-button type="primary" @click="saveOperatorPatent">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="contractDialog" title="合同信息" width="960px">
    <el-form :model="contractForm" label-width="130px" class="project-form">
      <div class="form-section full">基础信息</div>
      <el-form-item label="合同编号"><el-input v-model="contractForm.contractNo" placeholder="保存后自动生成 HT-0001" disabled /></el-form-item>
      <el-form-item label="合同名称"><el-input v-model="contractForm.contractName" /></el-form-item>
      <el-form-item label="合同类型"><el-select v-model="contractForm.contractType"><el-option label="软著" value="软著" /><el-option label="论文" value="论文" /><el-option label="专利" value="专利" /><el-option label="体系认证" value="体系认证" /><el-option label="运营商专利" value="运营商专利" /><el-option label="其他项目" value="其他项目" /></el-select></el-form-item>
      <el-form-item label="客户名称"><el-input v-model="contractForm.customerName" /></el-form-item>
      <el-form-item label="委托公司"><el-input v-model="contractForm.clientCompany" /></el-form-item>
      <el-form-item label="联系人"><el-input v-model="contractForm.contactName" /></el-form-item>
      <el-form-item label="联系电话"><el-input v-model="contractForm.contactPhone" /></el-form-item>
      <el-form-item label="关联业务类型"><el-input v-model="contractForm.relatedBizType" placeholder="如：软著、专利、体系认证" /></el-form-item>
      <el-form-item label="关联业务编号"><el-input v-model="contractForm.relatedBizNo" /></el-form-item>
      <el-form-item label="关联业务名称"><el-input v-model="contractForm.relatedBizName" /></el-form-item>

      <div class="form-section full">金额信息</div>
      <el-form-item label="合同金额"><el-input-number v-model="contractForm.contractAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="采购金额"><el-input-number v-model="contractForm.purchaseAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="已回款金额"><el-input-number v-model="contractForm.paymentAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="未回款金额"><el-input :model-value="money(Math.max(Number(contractForm.contractAmount || 0) - Number(contractForm.paymentAmount || 0), 0))" disabled /></el-form-item>
      <el-form-item label="已开票金额"><el-input-number v-model="contractForm.invoiceAmount" :min="0" :precision="2" /></el-form-item>
      <el-form-item label="未开票金额"><el-input :model-value="money(Math.max(Number(contractForm.contractAmount || 0) - Number(contractForm.invoiceAmount || 0), 0))" disabled /></el-form-item>

      <div class="form-section full">流程状态</div>
      <el-form-item label="合同状态"><el-select v-model="contractForm.contractStatus"><el-option label="草拟中" value="草拟中" /><el-option label="已签署" value="已签署" /><el-option label="履行中" value="履行中" /><el-option label="已完成" value="已完成" /><el-option label="已终止" value="已终止" /></el-select></el-form-item>
      <el-form-item label="签约日期"><el-date-picker v-model="contractForm.signDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="生效日期"><el-date-picker v-model="contractForm.effectiveDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="到期日期"><el-date-picker v-model="contractForm.expiryDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="下次回款日期"><el-date-picker v-model="contractForm.nextPaymentDate" value-format="YYYY-MM-DD" /></el-form-item>

      <div class="form-section full">档案资料</div>
      <el-form-item label="合同档案" class="full">
        <div class="archive-panel">
          <div class="archive-actions">
            <el-upload :http-request="uploadContractScan" :show-file-list="false"><el-button>上传合同扫描件</el-button></el-upload>
            <el-upload :http-request="uploadContractOrder" :show-file-list="false"><el-button>上传订单报价单</el-button></el-upload>
            <el-upload :http-request="uploadContractInvoice" :show-file-list="false"><el-button>上传发票资料</el-button></el-upload>
            <el-upload :http-request="uploadContractPayment" :show-file-list="false"><el-button>上传回款凭证</el-button></el-upload>
            <el-upload :http-request="uploadContractAcceptance" :show-file-list="false"><el-button>上传验收材料</el-button></el-upload>
            <el-upload :http-request="uploadContractOther" :show-file-list="false"><el-button>上传其他资料</el-button></el-upload>
          </div>
          <div class="mobile-file-list mobile-only">
            <article v-for="row in contractFiles" :key="row.id"><div><strong>{{ row.file_category }}</strong><span>{{ row.file_name }}</span></div><el-button text @click="openFileUrl(row.file_url)">下载</el-button></article>
            <div v-if="!contractFiles.length" class="mobile-empty">保存后可上传合同档案</div>
          </div>
          <el-table class="dialog-file-table" :data="contractFiles" size="small" empty-text="保存后可上传合同档案">
            <el-table-column prop="file_category" label="资料类型" width="120" />
            <el-table-column prop="file_name" label="文件名" min-width="240" />
            <el-table-column label="操作" width="140">
              <template #default="{row}">
                <el-button text @click="openFileUrl(row.file_url)">下载</el-button>
                <el-button text type="danger" @click="deleteContractFile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-form-item>

      <div class="form-section full">备注风险</div>
      <el-form-item label="风险提示" class="full"><el-input v-model="contractForm.riskNote" type="textarea" :rows="2" /></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="contractForm.remark" type="textarea" :rows="2" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="contractDialog=false">取消</el-button><el-button type="primary" @click="saveContract">{{ contractForm.id ? '保存并更新回款' : '保存合同' }}</el-button></template>
  </el-dialog>

  <el-dialog v-model="paperDialog" title="论文跟踪" width="860px">
    <el-form :model="paperForm" label-width="100px" class="project-form">
      <el-form-item label="客户名称"><el-input v-model="paperForm.customerName" /></el-form-item>
      <el-form-item label="论文题目"><el-input v-model="paperForm.paperTitle" /></el-form-item>
      <el-form-item label="商机时间"><el-date-picker v-model="paperForm.businessTime" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="落单时间"><el-date-picker v-model="paperForm.orderTime" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="作者信息"><el-input v-model="paperForm.authorInfo" /></el-form-item>
      <el-form-item label="期刊名称"><el-input v-model="paperForm.journalName" /></el-form-item>
      <el-form-item label="期刊级别"><el-select v-model="paperForm.journalLevel"><el-option label="EI" value="EI" /><el-option label="知网" value="知网" /><el-option label="万方" value="万方" /><el-option label="维普" value="维普" /><el-option label="龙源" value="龙源" /><el-option label="其他" value="其他" /></el-select></el-form-item>
      <el-form-item label="录用状态"><el-select v-model="paperForm.acceptanceStatus"><el-option label="未收到" value="未收到" /><el-option label="已收到" value="已收到" /><el-option label="已上传" value="已上传" /><el-option label="需补充" value="需补充" /></el-select></el-form-item>
      <el-form-item label="刊载时间"><el-date-picker v-model="paperForm.publishDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="检索状态"><el-select v-model="paperForm.indexedStatus"><el-option label="未检索" value="未检索" /><el-option label="检索中" value="检索中" /><el-option label="已检索" value="已检索" /><el-option label="无需检索" value="无需检索" /></el-select></el-form-item>
      <el-form-item label="当前进度"><el-select v-model="paperForm.currentProgress"><el-option label="选题中" value="选题中" /><el-option label="撰写中" value="撰写中" /><el-option label="初稿完成" value="初稿完成" /><el-option label="投稿中" value="投稿中" /><el-option label="审稿中" value="审稿中" /><el-option label="已录用" value="已录用" /><el-option label="已刊载" value="已刊载" /><el-option label="已检索" value="已检索" /><el-option label="已完成" value="已完成" /></el-select></el-form-item>
      <el-form-item label="负责人"><el-input v-model="paperForm.ownerName" /></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="paperForm.remark" type="textarea" /></el-form-item>
      <div class="form-section full">资料上传</div>
      <el-form-item label="论文资料" class="full">
        <div class="archive-panel">
          <div class="archive-actions">
            <el-upload :http-request="uploadPaperDraft" :show-file-list="false"><el-button>上传论文稿件</el-button></el-upload>
            <el-upload :http-request="uploadPaperAcceptance" :show-file-list="false"><el-button>上传录用通知</el-button></el-upload>
            <el-upload :http-request="uploadPaperPublication" :show-file-list="false"><el-button>上传版面证明</el-button></el-upload>
            <el-upload :http-request="uploadPaperIndex" :show-file-list="false"><el-button>上传检索证明</el-button></el-upload>
            <el-upload :http-request="uploadPaperOther" :show-file-list="false"><el-button>上传其他资料</el-button></el-upload>
          </div>
          <div class="mobile-file-list mobile-only">
            <article v-for="row in paperFiles" :key="row.id"><div><strong>{{ row.file_category }}</strong><span>{{ row.file_name }}</span></div><el-button text @click="openFileUrl(row.file_url)">下载</el-button></article>
            <div v-if="!paperFiles.length" class="mobile-empty">保存后可上传资料</div>
          </div>
          <el-table class="dialog-file-table" :data="paperFiles" size="small" empty-text="保存后可上传资料">
            <el-table-column prop="file_category" label="资料类型" width="120" />
            <el-table-column prop="file_name" label="文件名" min-width="240" />
            <el-table-column label="操作" width="140">
              <template #default="{row}">
                <el-button text @click="openFileUrl(row.file_url)">下载</el-button>
                <el-button text type="danger" @click="deletePaperFile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-form-item>
    </el-form>
    <template #footer><el-button @click="paperDialog=false">取消</el-button><el-button type="primary" @click="savePaper">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="trademarkDialog" title="商标跟踪" width="900px">
    <el-form :model="trademarkForm" label-width="104px" class="project-form">
      <div class="form-section full">基础信息</div>
      <el-form-item label="客户名称"><el-input v-model="trademarkForm.customerName" /></el-form-item>
      <el-form-item label="归属公司"><el-input v-model="trademarkForm.belongCompany" /></el-form-item>
      <el-form-item label="商标名称"><el-input v-model="trademarkForm.trademarkName" /></el-form-item>
      <el-form-item label="商标类别"><el-input v-model="trademarkForm.trademarkClass" placeholder="例如：第9类、第35类" /></el-form-item>
      <el-form-item label="商标类型"><el-select v-model="trademarkForm.trademarkType"><el-option label="文字" value="文字" /><el-option label="图形" value="图形" /><el-option label="组合" value="组合" /><el-option label="其他" value="其他" /></el-select></el-form-item>
      <el-form-item label="申请主体"><el-input v-model="trademarkForm.applicantName" /></el-form-item>
      <el-form-item label="代理机构"><el-input v-model="trademarkForm.agencyName" /></el-form-item>
      <el-form-item label="客户联系人"><el-input v-model="trademarkForm.customerContact" /></el-form-item>
      <el-form-item label="联系方式"><el-input v-model="trademarkForm.customerPhone" /></el-form-item>

      <div class="form-section full">费用与进度</div>
      <el-form-item label="商标报价"><el-input-number v-model="trademarkForm.orderAmount" :min="0" :step="1000" /></el-form-item>
      <el-form-item label="采购成本"><el-input-number v-model="trademarkForm.purchaseAmount" :min="0" :step="1000" /></el-form-item>
      <el-form-item label="回款金额"><el-input-number v-model="trademarkForm.paymentAmount" :min="0" :step="1000" /></el-form-item>
      <el-form-item label="申请号"><el-input v-model="trademarkForm.applicationNo" /></el-form-item>
      <el-form-item label="注册号"><el-input v-model="trademarkForm.registrationNo" /></el-form-item>
      <el-form-item label="提交日期"><el-date-picker v-model="trademarkForm.submitDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="受理日期"><el-date-picker v-model="trademarkForm.acceptanceDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="完成日期"><el-date-picker v-model="trademarkForm.finishDate" value-format="YYYY-MM-DD" /></el-form-item>
      <el-form-item label="当前进度"><el-select v-model="trademarkForm.currentProgress"><el-option label="需求确认" value="需求确认" /><el-option label="资料收集" value="资料收集" /><el-option label="代理确认" value="代理确认" /><el-option label="提交申请" value="提交申请" /><el-option label="受理中" value="受理中" /><el-option label="注册证下发" value="注册证下发" /><el-option label="已完成" value="已完成" /><el-option label="已归档" value="已归档" /><el-option label="待补资料" value="待补资料" /><el-option label="驳回/异常" value="驳回/异常" /></el-select></el-form-item>
      <el-form-item label="项目状态"><el-select v-model="trademarkForm.status"><el-option label="进行中" value="进行中" /><el-option label="待补资料" value="待补资料" /><el-option label="已完成" value="已完成" /><el-option label="暂停" value="暂停" /><el-option label="终止" value="终止" /></el-select></el-form-item>
      <el-form-item label="归档状态"><el-select v-model="trademarkForm.archiveStatus"><el-option label="未上传" value="未上传" /><el-option label="部分上传" value="部分上传" /><el-option label="已归档" value="已归档" /></el-select></el-form-item>
      <el-form-item label="负责人"><el-input v-model="trademarkForm.ownerName" /></el-form-item>
      <el-form-item label="备注" class="full"><el-input v-model="trademarkForm.remark" type="textarea" :rows="3" /></el-form-item>

      <div class="form-section full">资料上传</div>
      <el-form-item label="商标资料" class="full">
        <div class="archive-panel">
          <div class="archive-actions">
            <el-upload :http-request="uploadTrademarkEntrust" :show-file-list="false"><el-button>上传委托资料</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkLicense" :show-file-list="false"><el-button>上传营业执照</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkPattern" :show-file-list="false"><el-button>上传商标图样</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkReceipt" :show-file-list="false"><el-button>上传申请回执</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkAcceptance" :show-file-list="false"><el-button>上传受理通知</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkCertificate" :show-file-list="false"><el-button>上传证书/完成文件</el-button></el-upload>
            <el-upload :http-request="uploadTrademarkOther" :show-file-list="false"><el-button>上传其他资料</el-button></el-upload>
          </div>
          <el-table class="dialog-file-table" :data="trademarkFiles" size="small" empty-text="保存后可上传商标资料">
            <el-table-column prop="file_category" label="资料类型" width="130" />
            <el-table-column prop="file_name" label="文件名" min-width="240" />
            <el-table-column label="操作" width="140">
              <template #default="{row}">
                <el-button text @click="openFileUrl(row.file_url)">下载</el-button>
                <el-button text type="danger" @click="deleteTrademarkFile(row)">删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-form-item>
    </el-form>
    <template #footer><el-button @click="trademarkDialog=false">取消</el-button><el-button type="primary" @click="saveTrademark">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="userDialog" title="用户信息" width="720px">
    <el-form :model="userForm" label-width="90px" class="project-form">
      <el-form-item label="用户名"><el-input v-model="userForm.username" :disabled="!!userForm.id" /></el-form-item>
      <el-form-item label="初始密码"><el-input v-model="userForm.password" :disabled="!!userForm.id" /></el-form-item>
      <el-form-item label="姓名"><el-input v-model="userForm.realName" /></el-form-item>
      <el-form-item label="手机"><el-input v-model="userForm.phone" /></el-form-item>
      <el-form-item label="邮箱"><el-input v-model="userForm.email" /></el-form-item>
      <el-form-item label="角色"><el-select v-model="userForm.roleCode"><el-option v-for="role in systemRoles" :key="role.role_code" :label="role.role_name" :value="role.role_code" /></el-select></el-form-item>
      <el-form-item label="状态"><el-select v-model="userForm.status"><el-option label="启用" value="enabled" /><el-option label="禁用" value="disabled" /></el-select></el-form-item>
    </el-form>
    <template #footer><el-button @click="userDialog=false">取消</el-button><el-button type="primary" @click="saveUser">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="changePasswordVisible" title="修改密码" width="400px">
    <el-form :model="changePasswordForm" label-width="80px">
      <el-form-item label="原密码"><el-input v-model="changePasswordForm.oldPassword" type="password" show-password /></el-form-item>
      <el-form-item label="新密码"><el-input v-model="changePasswordForm.newPassword" type="password" show-password /></el-form-item>
      <el-form-item label="确认密码"><el-input v-model="changePasswordForm.confirmPassword" type="password" show-password /></el-form-item>
    </el-form>
    <template #footer><el-button @click="changePasswordVisible = false">取消</el-button><el-button type="primary" @click="changeMyPassword">确认修改</el-button></template>
  </el-dialog>

  <el-dialog v-model="roleDialog" title="角色信息" width="680px">
    <el-form :model="roleForm" label-width="90px" class="project-form">
      <el-form-item label="角色编码"><el-input v-model="roleForm.roleCode" :disabled="!!roleForm.id" /></el-form-item>
      <el-form-item label="角色名称"><el-input v-model="roleForm.roleName" /></el-form-item>
      <el-form-item label="状态"><el-select v-model="roleForm.status"><el-option label="启用" value="enabled" /><el-option label="禁用" value="disabled" /></el-select></el-form-item>
      <el-form-item label="说明" class="full"><el-input v-model="roleForm.roleDesc" type="textarea" /></el-form-item>
    </el-form>
    <template #footer><el-button @click="roleDialog=false">取消</el-button><el-button type="primary" @click="saveRole">保存</el-button></template>
  </el-dialog>

  <el-dialog v-model="permissionDialog" :title="'分配权限 - ' + roleForm.roleName" width="760px">
    <el-checkbox-group v-model="selectedRolePermissions" class="permission-grid">
      <el-checkbox v-for="perm in systemPermissions" :key="perm.perm_code" :label="perm.perm_code">{{ perm.perm_name }}（{{ perm.perm_code }}）</el-checkbox>
    </el-checkbox-group>
    <template #footer><el-button @click="permissionDialog=false">取消</el-button><el-button type="primary" @click="saveRolePermissions">保存</el-button></template>
  </el-dialog>
  `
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

function parseTodoProcess(value) {
  if (Array.isArray(value)) return value
  try {
    const rows = JSON.parse(value || '[]')
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

function defaultAnnouncement() {
  return { title: '', scope: '全员', publisher: '运营部', publishDate: new Date().toISOString().slice(0, 10), expireDate: '', status: '草稿', pinned: false, summary: '' }
}

function defaultOpportunity() {
  return { id: '', code: '', crmCustomerId: '', sourceCustomerPool: '', convertedProjectId: '', convertedContractId: '', customer: '', contact: '', phone: '', type: '认证', title: '', source: '官网咨询', stage: '线索', amount: 0, probability: 30, owner: '商务部', nextAction: '', nextDate: '', lastFollow: '', createdAt: new Date().toISOString().slice(0, 10), archived: false, attachments: [] }
}

function defaultCrmCustomer() {
  return { id: '', customerName: '', creditCode: '', contactName: '', contactPhone: '', wechat: '', region: '', industry: '', source: '电销开发', serviceInterest: '认证', tags: '', customerLevel: 'B', status: '新客户', dealStatus: '未成交', poolType: 'private', protectedUntil: '', protectedReason: '', nextFollowDate: '', remark: '' }
}

function fromCrmCustomer(row) {
  return {
    id: row.id,
    customerName: row.customerName || row.customer_name || '',
    creditCode: row.creditCode || row.credit_code || '',
    contactName: row.contactName || row.contact_name || '',
    contactPhone: row.contactPhone || row.contact_phone || '',
    wechat: row.wechat || '',
    region: row.region || '',
    industry: row.industry || '',
    source: row.source || '',
    serviceInterest: row.serviceInterest || row.service_interest || '',
    tags: row.tags || '',
    customerLevel: row.customerLevel || row.customer_level || 'B',
    status: row.status || '新客户',
    dealStatus: row.dealStatus || row.deal_status || '未成交',
    poolType: row.poolType || row.pool_type || 'public',
    ownerId: row.ownerId || row.owner_id || '',
    ownerName: row.ownerName || row.owner_name || '',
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

function fromOpportunity(row) {
  return {
    id: row.id,
    code: row.code,
    customer: row.customer,
    contact: row.contact,
    phone: row.phone,
    type: row.type || '其他',
    title: row.title,
    source: row.source || '',
    stage: row.stage || '线索',
    crmCustomerId: row.crmCustomerId || row.crm_customer_id || '',
    sourceCustomerPool: row.sourceCustomerPool || row.source_customer_pool || '',
    convertedProjectId: row.convertedProjectId || row.converted_project_id || '',
    convertedContractId: row.convertedContractId || row.converted_contract_id || '',
    amount: row.amount || 0,
    probability: row.probability || 0,
    owner: row.owner || row.owner_name || '',
    nextAction: row.nextAction || row.next_action || '',
    nextDate: row.nextDate || row.next_date || '',
    lastFollow: row.lastFollow || row.last_follow || '',
    createdAt: row.createdAt || row.business_date || row.created_at || '',
    archived: row.archived === true || row.archived === 1,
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
app.use(ElementPlus)
app.mount('#app')










