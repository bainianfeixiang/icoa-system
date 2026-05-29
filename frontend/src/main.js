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
  'operatorPatent:view', 'contracts:view', 'files:view', 'costs:view', 'system:view'
]
function isDemoToken(value = localStorage.getItem('icoa_token')) {
  return String(value || '').startsWith('demo-token')
}
const projectTypes = ['论文', '软著', '认证', '专利', '其他']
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
    const projectFiles = ref([])
    const paperFiles = ref([])
    const certFiles = ref([])
    const stagingFiles = ref([])
    const syncLogs = ref([])
    const showSyncLogs = ref(false)
    const costs = ref([])
    const files = ref([])
    const systemUsers = ref([])
    const systemRoles = ref([])
    const systemPermissions = ref([])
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
    const reportEditForm = reactive({ title: '', type: '周报', period: '', owner: '', status: '草稿', content: '' })
    const reports = ref([
      { title: '2026年第22周运营周报', type: '周报', period: '05-25 至 05-31', owner: '张经理', status: '待完善', updated: '2026-05-27 21:36', content: '本周运营数据已生成初稿，待补充重点事项。' },
      { title: '2026年5月运营月报', type: '月报', period: '2026年05月', owner: '张经理', status: '草稿', updated: '2026-05-27 18:20', content: '5月经营分析草稿，包含项目进展、回款风险与下月计划。' },
      { title: '2026年第21周运营周报', type: '周报', period: '05-18 至 05-24', owner: '张经理', status: '已提交', updated: '2026-05-25 09:16', content: '第21周运营情况已提交，可继续查看和编辑。' }
    ])
    const filteredReports = computed(() => reports.value.filter(item => item.type === reportMode.value))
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
      { title: 'ISO27001年审逾期3天', project: '江苏华信信息技术有限公司', source: '认证跟踪', reason: '证书年审计划日期已过，项目状态仍为年审待安排。', action: '更新年审安排或填写客户延期原因', priority: '高', due: '逾期3天' },
      { title: '软件开发服务合同待回款', project: '宁夏乾一科技有限公司', source: '合同管理', reason: '项目已交付，合同金额尚有36.8万元未回款。', action: '填写回款说明并同步项目台账', priority: '中', due: '05-30' },
      { title: '专利补正材料待提交', project: '杭州云创智能科技有限公司', source: '专题跟踪', reason: '补正截止日期临近，交底书附件仍未补齐。', action: '上传补正材料并更新专利进度', priority: '中', due: '06-02' }
    ]
    const reportDraftSections = [
      { title: '一、本周期经营概览', content: '本周期项目台账共128项，合同金额128.60万元，采购额42.60万元，净销售额86.00万元，已回款92.40万元，未回款36.80万元。' },
      { title: '二、项目进展情况', content: '论文、软著、认证、专利、其他项目整体推进平稳，其中认证年审和专利补正存在临期事项，需要优先跟进。' },
      { title: '三、回款与风险事项', content: '本周期回款跟随大屏筛选周期统计。当前重点风险为已交付未回款项目和年审逾期项目，建议本周优先处理2项回款异常。' },
      { title: '四、下周期工作计划', content: '完成逾期年审安排、推进合同回款确认、补齐专利材料，并将本周待办处理结果同步回填项目台账。' }
    ]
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
    const costForm = reactive({ projectId: '', costType: '官费', amount: 0, paymentStatus: '未付款', invoiceStatus: '未开票' })
    const userForm = reactive({ id: '', username: '', password: '', realName: '', phone: '', email: '', roleCode: 'viewer', status: 'enabled' })
    const changePasswordForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
    const changePasswordVisible = ref(false)
    const roleForm = reactive({ id: '', roleCode: '', roleName: '', roleDesc: '', status: 'enabled' })
    const projectOptions = computed(() => projects.value.map(p => ({ label: p.project_name, value: p.id })))
    const mobileTasks = computed(() => tasks.value.filter(task => task.status !== '已完成'))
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
      contracts: '合同回款',
      paperTrack: '论文跟踪',
      mobileTasks: '待办提醒',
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
    const filteredSummaryCards = computed(() => {
      const type = summaryFilters.projectType
      return (dashboard.value.projectSummaryCards || []).filter(item => !type || item.name === type)
    })
    const desktopSummaryCards = computed(() => filteredSummaryCards.value.length ? filteredSummaryCards.value : [
      { name: '论文', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
      { name: '软著', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
      { name: '认证', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
      { name: '专利', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
      { name: '其他', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 }
    ])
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
      const maxCount = Math.max(...desktopSummaryCards.value.map(item => Number(item.projectCount || 0)), 0)
      return Math.max(20, Math.ceil(maxCount / 10) * 10)
    })
    const categoryChartScale = computed(() => {
      const max = categoryChartMax.value
      return [max, Math.round(max * 0.75), Math.round(max * 0.5), Math.round(max * 0.25), 0]
    })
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
        token.value = `demo-token-${Date.now()}`
        user.value = { username: loginForm.username.trim(), real_name: '原型预览', role_code: 'demo' }
        permissions.value = demoPermissions
        localStorage.setItem('icoa_token', token.value)
        localStorage.setItem('icoa_user', JSON.stringify(user.value))
        localStorage.setItem('icoa_permissions', JSON.stringify(permissions.value))
        ElMessage.warning('后端数据库未连接，已进入首页原型预览模式')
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

    async function saveReportDraft() {
      const now = new Date().toLocaleString('zh-CN', { hour12: false })
      if (!isDemoToken(token.value)) {
        const res = await api.post('/reports', { title: currentReportTitle(), type: reportMode.value, period: dashboardPeriodText.value, scope: reportScope.value, status: '草稿', content: reportDraftContent() })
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
        const res = await api.post('/reports', { title: currentReportTitle(), type: reportMode.value, period: dashboardPeriodText.value, scope: reportScope.value, status: '已提交', content: reportDraftContent() })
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
          const res = await api.put(`/reports/${selectedReport.value.id}`, reportEditForm)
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
        ElMessage.warning('仅系统管理员可以删除周报/月报')
        return
      }
      if (!isDemoToken(token.value) && row.id) {
        const res = await api.delete(`/reports/${row.id}`)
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
      taskHandleForm.remark = row.action
      taskHandleDialog.value = true
    }

    function confirmTaskPrototype(message) {
      ElMessage.success(message)
      taskAiDialog.value = false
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
      if (index === 'contracts') loadContracts()
      if (index === 'paperTrack') loadPapers()
      if (index === 'mobileTasks') loadTasks()
      if (index.startsWith('knowledge')) {
        const map = { knowledgeHome: '全部', knowledgePaper: '论文知识库', knowledgeCert: '认证知识库', knowledgeTech: '前沿技术知识库', knowledgePatent: '专利案例库', knowledgeTemplate: '制度模板库' }
        knowledgeCategory.value = map[index] || '全部'
      }
      if (index === 'systemUsers') loadSystemUsers()
      if (index === 'systemRoles') loadSystemRoles()
      if (index === 'systemPermissions') loadSystemPermissions()
    }

    async function refreshAll() {
      if (isDemoToken(token.value)) return
      await Promise.allSettled([loadDashboard(), loadProjects(), loadTasks(), loadCertifications(), loadOperatorPatents(), loadContracts(), loadPapers(), loadExcelStaging(), loadReports(), loadKnowledgeFiles()])
      await scheduleRiskNotifications()
    }

    async function loadReports() {
      if (isDemoToken(token.value)) return
      const res = await api.get('/reports')
      if (res.data.code === 200) reports.value = res.data.data
    }

    async function loadKnowledgeFiles() {
      if (isDemoToken(token.value)) return
      const res = await api.get('/knowledge')
      if (res.data.code === 200) knowledgeFiles.value = res.data.data
    }

    async function loadDashboard() {
      if (isDemoToken(token.value)) return
      dashboard.value = (await api.get('/dashboard/summary', { params: dashboardPeriodParams(dashboardPeriod.value) })).data.data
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
      tasks.value = (await api.get('/tasks')).data.data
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

    function downloadProjectReport() {
      const params = new URLSearchParams()
      if (keyword.value) params.set('keyword', keyword.value)
      if (projectType.value) params.set('projectType', projectType.value)
      Object.entries(dashboardPeriodParams(dashboardPeriod.value)).forEach(([key, value]) => {
        params.set(key, value)
      })
      params.set('token', token.value)
      window.open(`${apiBase}/projects/export?${params.toString()}`, '_blank')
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

    function downloadStagingFile(row) {
      window.open(`${apiBase}/excel-staging/download/${row.id}?token=${encodeURIComponent(token.value)}`, '_blank')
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
        const syncRes = await api.post('/excel-staging/sync-latest')
        lastExcelName.value = file.name
        localStorage.setItem('icoa_last_excel_name', file.name)
        ElMessage.success(`已上传并同步：${uploadRes.data.data.fileName}，新增 ${syncRes.data.data.inserted || 0}，更新 ${syncRes.data.data.updated || 0}，跳过 ${syncRes.data.data.skipped || 0}`)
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
        ElMessage.success('原型已保存：待办已加入智能待办中心')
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

    function openFileUrl(url) {
      if (url) window.open(/^https?:\/\//.test(url) ? url : `${appOrigin}${url}`, '_blank')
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
      const dialogs = [permissionDialog, roleDialog, userDialog, paperDialog, contractDialog, operatorPatentDialog, certDialog, projectDialog, taskDialog, periodDialog, costDialog]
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
        if (mobileTasks.value.length) notifications.push({ id: 3, title: '待办提醒', body: `您有 ${mobileTasks.value.length} 项待处理任务`, schedule: { at: new Date(Date.now() + 11000) } })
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
        navigator.serviceWorker.register('/icoa/sw.js').catch(() => {})
      }
    })

    return { token, user, permissions, can, canUseAi, active, appLogo, aiAssistantIcon, appVersions, appDownloadUrl, showMobileGuide, guidePage, finishGuide, nextGuide, biometricEnabled, biometricAvailable, biometricLogin, enableBiometricLogin, disableBiometricLogin, mobilePageTitle, mobileCanBack, mobileSlideDirection, mobileTrendBars, mobileContractFilter, filteredMobileContracts, notificationsEnabled, mobileTasks, desktopTodoRows, mobileReviewAlerts, unpaidProjects, dashboardPeriod, dashboardPeriodDraft, dashboardYears, quarterOptions, monthOptions, dashboardPeriodText, periodDialog, summaryFilters, activeSummaryType, overviewDrilldownType, overviewDrilldownTitle, overviewSubjectRows, overviewDetailRows, categoryChartMax, categoryChartScale, filteredSummaryCards, desktopSummaryCards, desktopPatentRows, filteredDrilldownRows, aiOpen, assistantVisible, aiQuestion, aiSending, aiMessages, aiSuggestions, reportMode, aiReportDraftVisible, reportScope, intelligentTodoStats, intelligentTodos, reportDraftSections, reports, filteredReports, reportViewDialog, reportEditDialog, selectedReport, reportEditForm, knowledgeKeyword, knowledgeCategories, knowledgeCategory, knowledgeFiles, filteredKnowledgeFiles, knowledgeUploadDialog, knowledgePreviewDialog, selectedKnowledgeFile, knowledgeUploadFile, knowledgeUploadForm, isSystemAdmin, projectType, projectTypes, certificationSubjectOptions, splitCertificationSubjects, loading, loginForm, loginTimeText, dashboard, projects, projectSummary, tasks, certifications, operatorPatents, operatorPatentSummary, operatorPatentFiles, contracts, contractSummary, contractFiles, papers, paperSummary, projectFiles, paperFiles, certFiles, stagingFiles, syncLogs, showSyncLogs, costs, files, systemUsers, systemRoles, systemPermissions, selectedRolePermissions, keyword, lastExcelName, projectDialog, taskDialog, taskLedgerDrawer, taskAiDialog, taskHandleDialog, selectedTodo, certDialog, operatorPatentDialog, contractDialog, paperDialog, costDialog, userDialog, roleDialog, permissionDialog, projectForm, taskForm, taskAiForm, taskHandleForm, certForm, operatorPatentForm, contractForm, paperForm, costForm, userForm, roleForm, projectOptions, login, logout, selectMenu, openMobilePage, goMobileBack, onMobileTouchStart, onMobileTouchMove, onMobileTouchEnd, enableNotifications, shareOverview, callPhone, refreshAll, loadProjects, loadCertifications, loadOperatorPatents, loadContracts, loadPapers, loadExcelStaging, loadSystemUsers, loadSystemRoles, loadSystemPermissions, openPeriodDialog, confirmDashboardPeriod, sendAiQuestion, generateAiReportDraft, saveReportDraft, submitReport, viewReport, editReport, saveReportEdit, deleteReport, previewCurrentReport, openKnowledgeUpload, handleKnowledgeFileChange, saveKnowledgeUpload, previewKnowledge, downloadKnowledge, canDeleteKnowledge, deleteKnowledge, changeDashboardPeriod, syncLatestExcel, syncExcelFile, downloadProjectReport, downloadStagingFile, uploadStagingExcel, uploadAndSyncStagingExcel, chooseLocalExcelAndSync, syncLastLocalExcel, money, progressTagType, selectSummaryType, clearSummaryType, openOverviewDrilldown, toggleSummaryType, drilldownRows, barWidth, reviewTagType, reviewClass, daysLeftText, openProject, saveProject, deleteProject, saveTask, finishTask, openTaskLedger, openTaskAiReply, openTaskHandle, confirmTaskPrototype, openCert, saveCert, deleteCert, openOperatorPatent, saveOperatorPatent, deleteOperatorPatent, loadOperatorPatentFiles, uploadOperatorPatentFile, uploadDisclosureFile, uploadSearchReportFile, uploadOtherPatentFile, deleteOperatorPatentFile, openContract, saveContract, deleteContract, loadContractFiles, uploadContractScan, uploadContractOrder, uploadContractInvoice, uploadContractPayment, uploadContractAcceptance, uploadContractOther, deleteContractFile, loadBusinessFiles, uploadProjectApply, uploadProjectSource, uploadProjectManual, uploadProjectDisclosure, uploadProjectSearch, uploadProjectDelivery, uploadProjectAcceptance, uploadProjectOther, deleteProjectFile, uploadPaperDraft, uploadPaperAcceptance, uploadPaperPublication, uploadPaperIndex, uploadPaperOther, deletePaperFile, uploadCertOrder, uploadCertApply, uploadCertPlan, uploadCertCertificate, uploadCertReview, uploadCertRectification, uploadCertOther, deleteCertFile, openFileUrl, openPaper, savePaper, deletePaper, saveCost, uploadFile, importExcel, openUser, saveUser, disableUser, resetUserPassword, openRole, saveRole, editRolePermissions, saveRolePermissions }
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
        <button class="mobile-notice" type="button" title="待办提醒" @click="openMobilePage('mobileTasks')"><el-icon><Bell /></el-icon><em v-if="mobileTasks.length">{{ mobileTasks.length }}</em></button>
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
        <el-sub-menu index="projectTrack">
          <template #title><el-icon><FolderOpened /></el-icon>项目跟踪</template>
          <el-menu-item v-if="can('projects:view')" index="projects">项目台账</el-menu-item>
          <el-menu-item v-if="can('projects:view')" index="softTrack">软著跟踪</el-menu-item>
          <el-menu-item v-if="can('paper:view')" index="paperTrack">论文跟踪</el-menu-item>
          <el-menu-item v-if="can('projects:view')" index="patentTrack">专利跟踪</el-menu-item>
          <el-menu-item v-if="can('cert:view')" index="certifications">认证跟踪</el-menu-item>
          <el-menu-item v-if="can('projects:view')" index="otherTrack">其他项目跟踪</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="topicTrack">
          <template #title><el-icon><Document /></el-icon>专题跟踪</template>
          <el-menu-item v-if="can('operatorPatent:view')" index="operatorPatents">运营商专利专题</el-menu-item>
        </el-sub-menu>
        <el-sub-menu index="operationTrack">
          <template #title><el-icon><Tickets /></el-icon>运营事务</template>
          <el-menu-item index="mobileTasks">任务待办</el-menu-item>
          <el-menu-item v-if="can('contracts:view')" index="contracts">合同管理</el-menu-item>
          <el-menu-item index="reports">周报/月报管理</el-menu-item>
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
        <div class="user-chip">
          <div class="user-avatar">{{ (user?.real_name || user?.username || '管').slice(0, 1) }}</div>
          <div>
            <strong>{{ user?.real_name || user?.username }}</strong>
            <span>{{ user?.role_code || 'admin' }}</span>
          </div>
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
          <div class="dashboard-main-grid desktop-only" :class="{'has-summary-drill': activeSummaryType}">
          <section class="panel dashboard-section">
            <div class="panel-title-row">
              <h2>论文、软著、认证、专利、其他项目实时汇总</h2>
              <span class="muted-text">分类标签与卡片实时联动</span>
            </div>
            <div class="summary-filter-tags">
              <el-tag :effect="activeSummaryType === '' ? 'dark' : 'plain'" class="summary-filter-tag" @click="clearSummaryType">全部</el-tag>
              <el-tag v-for="type in projectTypes" :key="type" :effect="activeSummaryType === type ? 'dark' : 'plain'" class="summary-filter-tag" @click="selectSummaryType(type)">{{ type }}</el-tag>
            </div>
            <div class="summary-cards">
              <div v-for="item in desktopSummaryCards" :key="item.name" class="summary-drill-card" :class="{active: activeSummaryType===item.name}" @click="toggleSummaryType(item.name)">
                <div class="summary-card-title"><strong>{{ item.name }}</strong><el-tag size="small">{{ item.projectCount || 0 }}项</el-tag></div>
                <div class="summary-card-money"><label>项目金额</label><b>{{ money(item.projectAmount) }}</b></div>
                <div class="summary-mini-grid">
                  <span>净销售额 {{ money(item.netSalesAmount) }}</span>
                  <span>回款 {{ money(item.paymentAmount) }}</span>
                  <span>未回款{{ money(item.unpaidAmount) }}</span>
                  <span>进行中{{ item.runningCount || 0 }}</span>
                </div>
              </div>
            </div>
            <div class="desktop-category-chart desktop-only" aria-label="项目数柱状图">
              <div class="chart-scale"><span v-for="tick in categoryChartScale" :key="'chart-tick-' + tick">{{ tick }}</span></div>
              <div class="category-columns">
                <div v-for="item in desktopSummaryCards" :key="'column-' + item.name" :style="{'--bar-height': (Number(item.projectCount || 0) > 0 ? Math.min(100, Math.max(6, Number(item.projectCount || 0) / categoryChartMax * 100)) : 0) + '%'}"><b>{{ item.projectCount || 0 }}</b><i :style="{height: 'var(--bar-height)'}"></i><span>{{ item.name }}</span></div>
              </div>
            </div>
            <el-collapse-transition>
              <div v-if="activeSummaryType" class="drilldown-panel">
                <div class="panel-title-row"><h2>{{ activeSummaryType }}项目明细</h2><el-button text @click="activeSummaryType=''">收起</el-button></div>
                <el-table :data="filteredDrilldownRows" stripe>
                  <el-table-column prop="excel_seq" label="序号" width="90" />
                  <el-table-column prop="customer_name" label="客户名称" width="150" show-overflow-tooltip />
                  <el-table-column prop="project_name" label="项目名称" show-overflow-tooltip />
                  <el-table-column prop="business_time" label="商机时间" width="115" />
                  <el-table-column prop="order_time" label="落单时间" width="115" />
                  <el-table-column prop="project_amount" label="项目金额" width="120" align="right"><template #default="{row}">{{ money(row.project_amount) }}</template></el-table-column>
                  <el-table-column prop="net_sales_amount" label="净销售额" width="120" align="right"><template #default="{row}">{{ money(row.net_sales_amount) }}</template></el-table-column>
                  <el-table-column prop="payment_amount" label="回款金额" width="120" align="right"><template #default="{row}">{{ money(row.payment_amount) }}</template></el-table-column>
                  <el-table-column prop="unpaid_amount" label="未回款" width="120" align="right"><template #default="{row}">{{ money(row.unpaid_amount) }}</template></el-table-column>
                  <el-table-column prop="current_stage" label="项目进度" width="120"><template #default="{row}"><el-tag :type="progressTagType(row.current_stage)" round>{{ row.current_stage || '未填写' }}</el-tag></template></el-table-column>
                  <el-table-column prop="owner_name" label="负责人" width="100" />
                </el-table>
                <div v-if="filteredDrilldownRows.length===0" class="empty-state">当前时间范围内暂无{{ activeSummaryType }}项目</div>
              </div>
            </el-collapse-transition>
          </section>
          <section class="panel todo-panel compact-todo-panel">
            <div class="panel-title-row"><div><h2>智能待办中心</h2><span class="muted-text">自动采集台账、合同、回款和材料风险</span></div><el-button text @click="openMobilePage('mobileTasks')">全部</el-button></div>
            <div class="todo-ai-note">
              <strong>AI分析摘要</strong>
              <span>本周期新增7项待办，其中回款异常2项、交付临期3项。建议优先处理年审逾期和已交付未回款事项。</span>
            </div>
            <div class="todo-risk-grid">
              <article v-for="item in intelligentTodoStats" :key="item.name" :class="item.level"><strong>{{ item.count }}</strong><span>{{ item.name }}</span></article>
            </div>
            <div class="smart-todo-list">
              <article v-for="row in intelligentTodos" :key="row.title">
                <header><strong>{{ row.title }}</strong><el-tag size="small" :type="row.priority==='高' ? 'danger' : 'warning'">{{ row.priority }}</el-tag></header>
                <p>{{ row.project }}</p>
                <div><span>{{ row.source }}</span><b>{{ row.due }}</b></div>
                <em>原因：{{ row.reason }}</em>
                <footer><small>建议：{{ row.action }}</small><button type="button">处理</button></footer>
              </article>
            </div>
            <button class="todo-answer-btn" type="button" @click="openMobilePage('mobileTasks')">进入待办中心并回填台账</button>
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
          <section class="panel knowledge-snapshot desktop-only">
            <div class="panel-title-row"><h2>知识库更新</h2><el-button text @click="selectMenu('knowledgeHome')">进入知识库</el-button></div>
            <div class="knowledge-strip"><article v-for="row in knowledgeFiles.slice(0, 3)" :key="'recent-' + row.title" class="knowledge-row"><el-tag size="small" effect="plain">{{ row.type }}</el-tag><div><strong>{{ row.title }}</strong><span>{{ row.category }} · {{ row.updated }}</span></div></article></div>
          </section>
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

        <section v-if="active==='reports'" class="report-management">
          <div class="screen-title"><div><h1>周报/月报管理</h1><p>选择周期后自动汇总运营数据，AI生成初稿，人工补充后提交留存</p></div><el-button type="primary" @click="generateAiReportDraft">AI生成{{ reportMode }}初稿</el-button></div>
          <section class="panel report-generator-panel">
            <div class="report-generator-form">
              <label>报告类型</label>
              <div class="segmented"><button :class="{active:reportMode==='周报'}" @click="reportMode='周报'">周报</button><button :class="{active:reportMode==='月报'}" @click="reportMode='月报'">月报</button></div>
              <label>数据范围</label>
              <el-select v-model="reportScope"><el-option label="全部项目" value="全部项目" /><el-option label="仅回款风险项目" value="仅回款风险项目" /><el-option label="仅交付临期项目" value="仅交付临期项目" /></el-select>
              <label>生成内容</label>
              <div class="report-include-tags"><span>项目进展</span><span>合同金额</span><span>采购额</span><span>回款风险</span><span>待办事项</span><span>专题进展</span></div>
            </div>
          </section>
          <div class="report-feature-grid">
            <article><el-icon><DataAnalysis /></el-icon><strong>数据自动带入</strong><span>项目总数、销售总额、采购额、净销售额、回款、未回款、逾期待办自动填入。</span></article>
            <article><el-icon><EditPen /></el-icon><strong>栏目化补充</strong><span>内置本期完成、重点进展、风险问题、下期计划、需协调事项五个编辑区。</span></article>
            <article><el-icon><Collection /></el-icon><strong>提交与复用</strong><span>保存草稿、提交、查看、编辑、导出；提交后无需审批，可继续维护内容。</span></article>
          </div>
          <div class="report-workflow">
            <span>选择周期</span><i></i><span>AI汇总数据</span><i></i><span>人工补充</span><i></i><span>预览导出</span><i></i><span>提交留存</span>
          </div>
          <section v-if="aiReportDraftVisible" class="panel report-draft-panel">
            <div class="panel-title-row"><div><h2>{{ reportMode }}AI初稿</h2><span class="muted-text">{{ dashboardPeriodText }} · {{ reportScope }} · 无审批，提交后仍可查看和编辑</span></div><div><el-button @click="saveReportDraft">保存草稿</el-button><el-button @click="previewCurrentReport">预览</el-button><el-button type="success" @click="submitReport">提交</el-button><el-button type="primary">导出Word</el-button></div></div>
            <div class="draft-section-grid">
              <article v-for="section in reportDraftSections" :key="section.title">
                <header><strong>{{ section.title }}</strong><button type="button">单段重生成</button></header>
                <p contenteditable="true">{{ section.content }}</p>
              </article>
            </div>
          </section>
          <section class="panel">
            <div class="report-tabs page-tabs"><button :class="{active:reportMode==='周报'}" @click="reportMode='周报'">周报</button><button :class="{active:reportMode==='月报'}" @click="reportMode='月报'">月报</button></div>
            <el-table :data="filteredReports" stripe>
              <el-table-column prop="title" label="报告名称" min-width="260" />
              <el-table-column prop="period" label="统计周期" width="180" />
              <el-table-column prop="owner" label="提交人" width="110" />
              <el-table-column prop="updated" label="更新时间" width="180" />
              <el-table-column prop="status" label="状态" width="110"><template #default="{row}"><el-tag :type="row.status==='已提交' ? 'success' : row.status==='草稿' ? 'warning' : 'info'">{{ row.status }}</el-tag></template></el-table-column>
              <el-table-column label="操作" width="220"><template #default="{row}"><el-button text @click="viewReport(row)">查看</el-button><el-button text @click="editReport(row)">编辑</el-button><el-button v-if="isSystemAdmin" text type="danger" @click="deleteReport(row)">删除</el-button></template></el-table-column>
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
          <div class="screen-title"><div><h1>智能待办中心</h1><p>自动采集项目台账、合同、回款、材料和周期填报风险</p></div><el-button type="primary" @click="taskDialog=true">新建</el-button></div>
          <section class="task-center desktop-only">
            <div class="task-kpi-row">
              <article v-for="item in intelligentTodoStats" :key="'page-' + item.name" :class="item.level"><strong>{{ item.count }}</strong><span>{{ item.name }}</span></article>
            </div>
            <section class="panel task-ai-summary">
              <div><strong>AI分析摘要</strong><span>本周期新增7项待办，其中回款异常2项、交付临期3项。建议优先处理年审逾期、已交付未回款和补正材料临期事项。</span></div>
              <div class="task-filter-bar"><button class="active">全部</button><button>逾期</button><button>回款异常</button><button>资料缺失</button><button>周期填报</button></div>
            </section>
            <section class="task-board">
              <article v-for="row in intelligentTodos" :key="'page-task-' + row.title" class="task-card">
                <header><div><strong>{{ row.title }}</strong><span>{{ row.project }}</span></div><el-tag size="small" :type="row.priority==='高' ? 'danger' : 'warning'">{{ row.priority }}</el-tag></header>
                <div class="task-meta"><span>{{ row.source }}</span><span>{{ row.due }}</span><span>负责人：系统识别</span></div>
                <p><b>原因：</b>{{ row.reason }}</p>
                <p><b>建议：</b>{{ row.action }}</p>
                <footer><el-button @click="openTaskLedger(row)">查看台账</el-button><el-button @click="openTaskAiReply(row)">AI建议回复</el-button><el-button type="primary" @click="openTaskHandle(row)">处理并回填</el-button></footer>
              </article>
            </section>
          </section>
          <div class="mobile-card-list mobile-only">
            <article v-for="row in mobileTasks" :key="'task-' + row.id">
              <header><strong>{{ row.task_name }}</strong><el-tag size="small" :type="row.priority==='高' ? 'danger' : 'warning'">{{ row.priority }}</el-tag></header>
              <p>{{ row.project_name || '通用事项' }} · {{ row.assignee_name || '未指定处理人' }}</p>
              <div class="mobile-task-foot"><span>截止 {{ row.due_date || '未设置' }}</span><el-button text type="primary" @click.stop="finishTask(row)">完成</el-button></div>
            </article>
            <div v-if="!mobileTasks.length" class="mobile-empty">暂无待处理任务</div>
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
  <el-dialog v-model="reportEditDialog" title="编辑周报/月报" width="820px">
    <el-form :model="reportEditForm" label-width="92px" class="report-edit-form">
      <el-form-item label="报告名称"><el-input v-model="reportEditForm.title" /></el-form-item>
      <el-form-item label="报告类型"><el-select v-model="reportEditForm.type"><el-option label="周报" value="周报"/><el-option label="月报" value="月报"/></el-select></el-form-item>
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
          <el-form-item label="来源模块"><el-select v-model="taskForm.sourceModule"><el-option label="项目台账" value="项目台账"/><el-option label="合同管理" value="合同管理"/><el-option label="论文跟踪" value="论文跟踪"/><el-option label="软著跟踪" value="软著跟踪"/><el-option label="认证跟踪" value="认证跟踪"/><el-option label="专利跟踪" value="专利跟踪"/><el-option label="其他项目" value="其他项目"/></el-select></el-form-item>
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
      <div class="task-handle-summary"><strong>{{ selectedTodo.title }}</strong><span>{{ selectedTodo.company }} · {{ selectedTodo.source }}</span></div>
      <el-form-item label="处理结果"><el-select v-model="taskHandleForm.result"><el-option label="已处理" value="已处理"/><el-option label="继续跟进" value="继续跟进"/><el-option label="转他人处理" value="转他人处理"/></el-select></el-form-item>
      <el-form-item label="回填说明"><el-input v-model="taskHandleForm.remark" type="textarea" :rows="4" /></el-form-item>
      <el-form-item label="下次提醒"><el-date-picker v-model="taskHandleForm.nextReminderDate" type="date" value-format="YYYY-MM-DD" clearable /></el-form-item>
      <div class="task-rule-row"><el-switch v-model="taskHandleForm.finishTask" active-text="完成当前待办" /><el-switch v-model="taskHandleForm.fillLedger" active-text="回填项目台账" /><el-switch v-model="taskHandleForm.syncModule" active-text="同步关联模块" /></div>
      <div class="task-backfill-preview"><strong>将更新字段</strong><span>最新进展、风险说明、预计完成时间、回款说明、处理日志</span></div>
    </el-form>
    <template #footer><el-button @click="taskHandleDialog=false">取消</el-button><el-button type="primary" @click="confirmTaskPrototype('处理结果已模拟回填项目台账，并同步关联模块')">确认处理</el-button></template>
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
  return { id: '', excelSeq: '', projectName: '', projectType: '软著', customerName: '', businessTime: '', orderTime: '', projectAmount: 0, purchaseUnit: '', purchaseAmount: 0, netSalesAmount: 0, paymentTime: '', paymentAmount: 0, unpaidAmount: 0, companyName: '', departmentName: '', ownerName: '', status: '进行中', currentStage: '', priority: '中', startDate: '', plannedFinishDate: '', actualFinishDate: '', latestProgress: '', riskNote: '', remark: '' }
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
  return { id: '', contractNo: '', contractName: '', contractType: '其他项目', customerName: '', clientCompany: '', contactName: '', contactPhone: '', relatedBizType: '', relatedBizNo: '', relatedBizName: '', contractAmount: 0, purchaseAmount: 0, paymentAmount: 0, invoiceAmount: 0, contractStatus: '草拟中', signDate: '', effectiveDate: '', expiryDate: '', nextPaymentDate: '', riskNote: '', remark: '' }
}

function fromContract(row) {
  return { id: row.id, contractNo: row.contract_no, contractName: row.contract_name, contractType: row.contract_type || '其他项目', customerName: row.customer_name, clientCompany: row.client_company, contactName: row.contact_name, contactPhone: row.contact_phone, relatedBizType: row.related_biz_type, relatedBizNo: row.related_biz_no, relatedBizName: row.related_biz_name, contractAmount: row.contract_amount || 0, purchaseAmount: row.purchase_amount || 0, paymentAmount: row.payment_amount || 0, invoiceAmount: row.invoice_amount || 0, contractStatus: row.contract_status || '草拟中', signDate: row.sign_date, effectiveDate: row.effective_date, expiryDate: row.expiry_date, nextPaymentDate: row.next_payment_date, riskNote: row.risk_note, remark: row.remark }
}

function defaultPaper() {
  return { id: '', customerName: '', businessTime: '', orderTime: '', paperTitle: '', authorInfo: '', journalName: '', journalLevel: '知网', acceptanceStatus: '未收到', publishDate: '', indexedStatus: '未检索', currentProgress: '撰写中', ownerName: '', remark: '' }
}

function fromPaper(row) {
  return { id: row.id, customerName: row.customer_name, businessTime: row.business_time, orderTime: row.order_time, paperTitle: row.paper_title, authorInfo: row.author_info, journalName: row.journal_name, journalLevel: row.journal_level, acceptanceStatus: row.acceptance_status, publishDate: row.publish_date, indexedStatus: row.indexed_status, currentProgress: row.current_progress, ownerName: row.owner_name, remark: row.remark }
}

function fromProject(row) {
  return {
    id: row.id,
    excelSeq: row.excel_seq,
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










