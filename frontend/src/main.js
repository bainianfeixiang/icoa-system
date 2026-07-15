import { createApp, ref, reactive, computed, onMounted } from 'vue'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { watch } from 'vue'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import * as Icons from '@element-plus/icons-vue'
import appTemplate from './app-template'
import './style.css'
import './administration.css'
import { api, appOrigin, assertApiOk } from './services/api'
import { AUTH_STORAGE_KEYS, clearAuthSession, isDemoToken, loadLocalObject, loadLocalRows, readStorageJson } from './utils/storage'
import { amountOf, amountPercent, barWidth, daysLeftText, formatBackupSize, money, progressTagType, reviewClass, reviewTagType } from './utils/uiFormat'
import { useKnowledge } from './composables/useKnowledge'
import { useAnnouncements } from './composables/useAnnouncements'
import { useAnnualReview } from './composables/useAnnualReview'
import { useDataBackup } from './composables/useDataBackup'
import { useSystemAdmin } from './composables/useSystemAdmin'
import { useOperationReportState } from './composables/useOperationReportState'
import { useOperationStats } from './composables/useOperationStats'
import { useOperationReportComputed } from './composables/useOperationReportComputed'
import { useOperationReportLoaders } from './composables/useOperationReportLoaders'
import { useOperationDailyLoaders } from './composables/useOperationDailyLoaders'
import { useProductServices } from './composables/useProductServices'
import { useCompanyInfo } from './composables/useCompanyInfo'
import { useQuotations } from './composables/useQuotations'
import { useCustomerProfiles } from './composables/useCustomerProfiles'
import { useAdministration } from './composables/useAdministration'
import { certificationSubjectOptions, joinCertificationSubjects, splitCertificationSubjects } from './domain/certification'
import { defaultCert, defaultContract, defaultCrmCommunicationRecord, defaultCrmCustomer, defaultOperatorPatent, defaultOpportunity, defaultPaper, defaultProject, defaultTrademark } from './domain/defaults'
import { fromCert, fromContract, fromCrmCustomer, fromOperatorPatent, fromOpportunity, fromPaper, fromProject, fromTrademark, nextOpportunityCode, parseOpportunityAttachments, parseOpportunityObject } from './domain/normalizers'
import { crmAreaOptions, findCrmRegionPathByAddress } from './utils/crmRegion'
import { appVersions, cnWeekdayToWorkDay, createDefaultSummaryCards, createReportDraftSections, crmCommunicationMethodOptions, crmCommunicationStatusOptions, crmMarkerColorOptions, crmOpportunityStageOptions, crmServiceInterestOptions, defaultAiSuggestions, defaultLocationText, mobileTrendBars, projectTypes, reportDataSources, useUnifiedProjectChart, workDailyFixedProjects, workWeekdayLabels, zhWeekdays } from './config/appConstants'
import { addDays, aiConversationHistory, aiPeriodPayload, cloneDashboardPeriod, currentMonth, currentQuarter, currentYear, dashboardPeriodLabel, dashboardPeriodParams, defaultDashboardPeriod, formatCnDate, formatIsoDate, workWeekRange, workWeekRangeByDate } from './utils/date'

let authExpiredNotified = false
if (typeof window !== 'undefined') {
  window.addEventListener('icoa:unauthorized', event => {
    if (authExpiredNotified) return
    authExpiredNotified = true
    clearAuthSession()
    ElMessage.error(event?.detail?.message || '\u767b\u5f55\u5df2\u5931\u6548\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55')
    setTimeout(() => window.location.reload(), 800)
  })
}

const brandVariant = import.meta.env.VITE_BRAND_VARIANT || 'rz'
const isIsoBrand = brandVariant === 'iso'
const appBrand = isIsoBrand ? '\u4ebf\u52a8\u4f18\u521b' : '\u535a\u96c5\u97f6\u534e'
const appBrandAlt = isIsoBrand ? '\u4ebf\u52a8\u4f18\u521b' : '\u535a\u96c5\u97f6\u534e'
const appCompany = isIsoBrand ? '\u897f\u5b89\u4ebf\u52a8\u4f18\u521b\u4f01\u4e1a\u7ba1\u7406\u54a8\u8be2\u6709\u9650\u516c\u53f8' : '\u9655\u897f\u535a\u96c5\u97f6\u534e\u4f01\u4e1a\u7ba1\u7406\u54a8\u8be2\u6709\u9650\u516c\u53f8'
const appWebsite = isIsoBrand ? 'www.9001iso.cn' : 'www.9001rz.cn'
const appPlatformTitle = isIsoBrand ? '\u4ebf\u52a8\u4f18\u521b\u30fbAI \u667a\u6167\u8425\u9500\u7ba1\u7406\u5e73\u53f0' : '\u535a\u96c5\u97f6\u534e\u30fbAI \u667a\u6167\u8425\u9500\u7ba1\u7406\u5e73\u53f0'
const appPlatformEn = isIsoBrand ? 'Yidong Youchuang\u30fbAI Intelligent Marketing Management Platform' : 'Boya Shaohua\u30fbAI Intelligent Marketing Management Platform'
const appLogoFile = isIsoBrand ? 'yidong-youchuang-logo.png?v=20260613-iso-yidong' : 'boya-shaohua-logo.png?v=20260613-rz-boya'
const appLogo = `${import.meta.env.BASE_URL}assets/${appLogoFile}`
const loginSupportQr = `${import.meta.env.BASE_URL}assets/login-support-qr.png`
const aiAssistantIcon = `${import.meta.env.BASE_URL}assets/ai-assistant-owl.png`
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
    const aiSuggestions = [...defaultAiSuggestions]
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
        weather: `${dashboardWeather.value.city} 路 ${dashboardWeather.value.text}`
      }
    })
    const dashboard = ref({})
    async function downloadBlob(url, fallbackFilename) {
      try {
        const response = await api.get(url, { responseType: 'blob' })
        const disposition = String(response.headers?.['content-disposition'] || '')
        const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
        const plain = disposition.match(/filename="?([^";]+)"?/i)?.[1]
        const filename = encoded ? decodeURIComponent(encoded) : (plain || fallbackFilename || 'download')
        const objectUrl = URL.createObjectURL(response.data)
        const link = document.createElement('a')
        link.href = objectUrl
        link.download = filename
        document.body.appendChild(link)
        link.click()
        link.remove()
        URL.revokeObjectURL(objectUrl)
      } catch (error) {
        ElMessage.error(error?.response?.data?.message || error?.message || '下载失败')
      }
    }
    const projects = ref([])
    const certifications = ref([])
    const {
      annualReviewSummary,
      annualReviewImporting,
      annualReviewRows,
      annualReviewTotal,
      annualReviewPage,
      annualReviewPageSize,
      annualReviewFilter,
      annualReviewKeyword,
      annualReviewBodyFilter,
      annualReviewBodyList,
      annualReviewSelected,
      annualReviewTable,
      annualReviewRemarkVisible,
      annualReviewRemarkRow,
      annualReviewRemarkText,
      annualReviewBatchModifyVisible,
      annualReviewBatchStatus,
      annualReviewBatchAction,
      annualReviewBatchRemark,
      annualReviewAuthVisible,
      annualReviewAuthForm,
      annualReviewAuthSubmitting,
      annualReviewAuthError,
      annualReviewPendingOp,
      annualReviewDeleteConfirmVisible,
      annualReviewDeleteConfirmChecked,
      annualReviewDedupLoading,
      annualReviewStats,
      annualReviewImportSummary,
      annualReviewFilterLabel,
      annualReviewPages,
      uploadAnnualReviewExcel,
      loadAnnualReviewData,
      dedupAnnualReview,
      downloadAnnualReview,
      applyAnnualReviewFilter,
      applyBodyFilter,
      onAnnualReviewSelect,
      cellBg,
      batchDeleteAnnualReviewRows,
      openBatchModify,
      saveBatchModify,
      submitAnnualReviewAuth,
      executeAnnualReviewBatchDelete,
      openAnnualReviewRemark,
      saveAnnualReviewRemark
    } = useAnnualReview({ api, token, isDemoToken, downloadBlob })
    const operatorPatents = ref([])
    const operatorPatentSummary = ref({})
    const operatorPatentFiles = ref([])
    const contracts = ref([])
    const contractSummary = ref({})
    const contractFiles = ref([])
    // Contract-ledger view state. Keep it derived from the existing contract API rows.
    const contractLedgerType = ref('certification')
    const contractLedgerFilter = ref('all')
    const isCertificationContract = row => /\u8ba4\u8bc1|ISO|\u4f53\u7cfb/i.test(String(row.contract_type || row.related_biz_type || row.related_biz_name || ''))
    const certContractRows = computed(() => contracts.value.filter(isCertificationContract))
    const otherContractRows = computed(() => contracts.value.filter(row => !isCertificationContract(row)))
    const selectedContractPrototype = ref(null)
    const contractPrototypeDrawer = ref(false)
    const contractArchiveAction = ref('follow')
    const contractTablePages = reactive({})
    const normalizedContractType = row => isCertificationContract(row) ? 'certification' : 'other'
    const contractArchiveMissing = row => {
      if (row.archive_status === '\u5df2\u5f52\u6863' || Number(row.file_count || row.fileCount || 0) > 0) return []
      return ['\u5408\u540c\u6863\u6848']
    }
    const contractArchivePercent = row => contractArchiveMissing(row).length ? 0 : 100
    const contractDueDate = row => row.next_payment_date || row.expiry_date || row.effective_date || ''
    const contractDueLabel = row => {
      const unpaid = Number(row?.unpaid_amount || 0)
      const dueDate = contractDueDate(row || {})
      if (unpaid <= 0) return '\u5df2\u7ed3\u6e05'
      if (!dueDate) return '\u672a\u8bbe\u56de\u6b3e\u65e5'
      const due = new Date(`${dueDate}T00:00:00`).getTime()
      if (Number.isNaN(due)) return '\u5f85\u56de\u6b3e'
      const days = Math.ceil((due - Date.now()) / (24 * 60 * 60 * 1000))
      if (days < 0) return '\u5df2\u903e\u671f'
      if (days <= 7) return '\u4e34\u8fd1\u56de\u6b3e'
      return '\u5f85\u56de\u6b3e'
    }
    const contractDueBadgeType = row => {
      const label = contractDueLabel(row)
      if (label === '\u5df2\u7ed3\u6e05') return 'success'
      if (label === '\u5df2\u903e\u671f') return 'danger'
      if (label === '\u4e34\u8fd1\u56de\u6b3e') return 'warning'
      return 'info'
    }
    const contractPaymentPlans = row => {
      const total = Number(row.contract_amount || 0)
      const paidTotal = Number(row.payment_amount || 0)
      const stages = isCertificationContract(row)
        ? ['\u521d\u5ba1\u56de\u6b3e', '\u76d1\u5ba11\u56de\u6b3e', '\u76d1\u5ba12\u56de\u6b3e']
        : ['\u9996\u4ed8\u6b3e', '\u9636\u6bb5\u6b3e', '\u5c3e\u6b3e']
      let paidLeft = paidTotal
      return stages.map((stage, index) => {
        const amount = index === stages.length - 1 ? total - total / stages.length * index : total / stages.length
        const paid = Math.min(Math.max(paidLeft, 0), amount)
        paidLeft -= paid
        return {
          stage,
          amount,
          paid,
          date: index === 0 ? contractDueDate(row) : '',
          status: paid >= amount && amount > 0 ? '\u5df2\u56de\u6b3e' : '\u5f85\u56de\u6b3e',
          tone: paid >= amount && amount > 0 ? 'done' : paid > 0 ? 'partial' : 'pending'
        }
      })
    }
    const contractPaymentPlanPercent = plan => {
      const amount = Number(plan?.amount || 0)
      if (amount <= 0) return 0
      return Math.min(100, Math.round(Number(plan?.paid || 0) / amount * 100))
    }
    const contractPaymentPlanStatus = plan => {
      const amount = Number(plan?.amount || 0)
      const paid = Number(plan?.paid || 0)
      if (amount > 0 && paid >= amount) return '\u5df2\u5230\u8d26'
      if (paid > 0) return '\u90e8\u5206\u5230\u8d26'
      return '\u5f85\u5230\u8d26'
    }
    const contractPaymentPlanTone = plan => {
      const amount = Number(plan?.amount || 0)
      const paid = Number(plan?.paid || 0)
      if (amount > 0 && paid >= amount) return 'done'
      const due = plan?.date ? new Date(`${plan.date}T00:00:00`).getTime() : NaN
      if (Number.isNaN(due)) return paid > 0 ? 'due' : 'pending'
      if (paid < amount && due < Date.now()) return 'risk'
      if (paid < amount && due <= Date.now() + 7 * 24 * 60 * 60 * 1000) return 'due'
      return paid > 0 ? 'due' : 'pending'
    }
    const decorateContractLedgerRow = row => ({
      ...row,
      contract_category: normalizedContractType(row) === 'other' ? 'other' : 'certification',
      unpaid_amount: Number(row.unpaid_amount ?? Math.max(Number(row.contract_amount || 0) - Number(row.payment_amount || 0), 0)),
      archiveMissing: contractArchiveMissing(row),
      archiveProgress: contractArchivePercent(row),
      archiveFiles: contractArchiveMissing(row).length ? [] : ['\u5408\u540c\u6863\u6848'],
      alerts: [
        ...(isContractAlert(row) ? [{ type: contractDueLabel(row), message: row.risk_note || '\u8bf7\u5173\u6ce8\u56de\u6b3e\u8282\u70b9\u548c\u8d44\u6599\u5f52\u6863' }] : [])
      ],
      paymentPlans: contractPaymentPlans(row)
    })
    const activeContractLedgerRows = computed(() => contractLedgerType.value === 'other' ? otherContractRows.value : certContractRows.value)
    const isContractAlert = row => {
      const dueDate = contractDueDate(row)
      const due = dueDate ? new Date(`${dueDate}T00:00:00`).getTime() : NaN
      const sevenDays = Date.now() + 7 * 24 * 60 * 60 * 1000
      return Boolean(row.risk_note) || (Number(row.unpaid_amount || 0) > 0 && !Number.isNaN(due) && due <= sevenDays)
    }
    const filteredContractLedgerRows = computed(() => activeContractLedgerRows.value.filter(row => {
      const unpaid = Number(row.unpaid_amount || 0)
      if (contractLedgerFilter.value === 'unpaid') return unpaid > 0
      if (contractLedgerFilter.value === 'alert') return isContractAlert(row)
      if (contractLedgerFilter.value === 'archive') return contractArchiveMissing(row).length > 0
      if (contractLedgerFilter.value === 'paid' || contractLedgerFilter.value === 'done') return unpaid <= 0
      return true
    }))
    const contractLedgerRows = computed(() => filteredContractLedgerRows.value.map(decorateContractLedgerRow))
    const activeContractPrototype = computed(() => selectedContractPrototype.value || contractLedgerRows.value[0] || null)
    const contractLedgerSummary = computed(() => {
      const rows = activeContractLedgerRows.value
      return {
        total: rows.length,
        unpaidTotal: rows.reduce((sum, row) => sum + Number(row.unpaid_amount || 0), 0),
        paidTotal: rows.reduce((sum, row) => sum + Number(row.payment_amount || 0), 0),
        alerts: rows.filter(isContractAlert).length,
        urgent: rows.filter(row => {
          const dueDate = contractDueDate(row)
          const due = dueDate ? new Date(`${dueDate}T00:00:00`).getTime() : NaN
          return Number(row.unpaid_amount || 0) > 0 && !Number.isNaN(due) && due < Date.now()
        }).length,
        archiveTodo: rows.filter(row => contractArchiveMissing(row).length).length
      }
    })
    const certStageSummary = computed(() => ['\u521d\u5ba1\u56de\u6b3e', '\u76d1\u5ba11\u56de\u6b3e', '\u76d1\u5ba12\u56de\u6b3e'].map((label, index) => {
      const plans = certContractRows.value.map(row => contractPaymentPlans(row)[index])
      return {
        key: index,
        label,
        unpaid: plans.reduce((sum, plan) => sum + Math.max(plan.amount - plan.paid, 0), 0),
        paid: plans.reduce((sum, plan) => sum + plan.paid, 0),
        expected: plans.reduce((sum, plan) => sum + plan.amount, 0),
        tone: ['blue', 'amber', 'cyan'][index]
      }
    }))
    const contractLedgerMoneySummary = computed(() => ({
      total: contractLedgerSummary.value.total,
      unpaidTotal: contractLedgerSummary.value.unpaidTotal,
      paymentTotal: contractLedgerSummary.value.paidTotal,
      alertCount: contractLedgerSummary.value.alerts,
      urgentCount: contractLedgerSummary.value.urgent,
      archivePending: contractLedgerSummary.value.archiveTodo
    }))
    const contractLedgerNodeSummary = computed(() => {
      const rows = activeContractLedgerRows.value
      const labels = contractLedgerType.value === 'other'
        ? ['\u9996\u4ed8\u6b3e', '\u9636\u6bb5\u6b3e', '\u5c3e\u6b3e']
        : ['\u521d\u5ba1\u56de\u6b3e', '\u76d1\u5ba11\u56de\u6b3e', '\u76d1\u5ba12\u56de\u6b3e']
      return labels.map((label, index) => {
        const plans = rows.map(row => contractPaymentPlans(row)[index])
        const expected = plans.reduce((sum, plan) => sum + Number(plan?.amount || 0), 0)
        const paid = plans.reduce((sum, plan) => sum + Number(plan?.paid || 0), 0)
        return {
          key: ['first', 'second', 'third'][index],
          label,
          expected,
          paid,
          unpaid: Math.max(expected - paid, 0),
          percent: expected > 0 ? Math.min(100, Math.round(paid / expected * 100)) : 0
        }
      })
    })
    const contractLedgerTypeTabs = computed(() => [
      { key: 'certification', label: '\u8ba4\u8bc1\u5408\u540c', desc: '\u521d\u5ba1\u56de\u6b3e / \u76d1\u5ba11\u56de\u6b3e / \u76d1\u5ba12\u56de\u6b3e', count: certContractRows.value.length },
      { key: 'other', label: '\u5176\u4ed6\u5408\u540c', desc: '\u9996\u4ed8\u6b3e / \u9636\u6bb5\u6b3e / \u5c3e\u6b3e', count: otherContractRows.value.length }
    ])
    const countByContractFilter = key => activeContractLedgerRows.value.filter(row => {
      const unpaid = Number(row.unpaid_amount || 0)
      if (key === 'unpaid') return unpaid > 0
      if (key === 'alert') return isContractAlert(row)
      if (key === 'archive') return contractArchiveMissing(row).length > 0
      if (key === 'paid') return unpaid <= 0
      return true
    }).length
    const contractLedgerFilterTabs = computed(() => [
      { key: 'all', label: '\u5168\u90e8', count: countByContractFilter('all') },
      { key: 'unpaid', label: '\u5f85\u56de\u6b3e', count: countByContractFilter('unpaid') },
      { key: 'alert', label: '\u6709\u9884\u8b66', count: countByContractFilter('alert') },
      { key: 'archive', label: '\u5f85\u5f52\u6863', count: countByContractFilter('archive') },
      { key: 'paid', label: '\u5df2\u7ed3\u6e05', count: countByContractFilter('paid') }
    ])
    const contractLedgerTodoRows = computed(() => {
      const row = activeContractPrototype.value
      if (!row) return []
      const todos = []
      if (isContractAlert(row)) todos.push({ level: contractDueLabel(row) === '\u5df2\u903e\u671f' ? '\u7d27\u6025' : '\u91cd\u8981', title: contractDueLabel(row), content: row.risk_note || '\u8bf7\u8ddf\u8fdb\u56de\u6b3e\u8282\u70b9' })
      const missing = contractArchiveMissing(row)
      if (missing.length) todos.push({ level: '\u91cd\u8981', title: '\u8d44\u6599\u5f85\u8865\u9f50', content: `\u7f3a\u5c11 ${missing.join('\u3001')}` })
      return todos
    })
    const contractPrototypeActions = computed(() => {
      const rows = contractLedgerRows.value.slice(0, 4)
      return rows.map((row, index) => ({
        id: row.id || index,
        date: row.updated_at || row.sign_date || row.next_payment_date || '',
        type: row.unpaid_amount > 0 ? '\u56de\u6b3e\u8ddf\u8fdb' : '\u5408\u540c\u95ed\u73af',
        contractName: row.contract_name || '',
        owner: row.owner_name || '\u672a\u5206\u914d',
        content: row.risk_note || '\u5408\u540c\u53f0\u8d26\u81ea\u52a8\u8bb0\u5f55'
      }))
    })
    const filteredMobileContracts = computed(() => {
      const rows = contracts.value.filter(row => {
        const unpaid = Number(row.unpaid_amount || 0)
        if (mobileContractFilter.value === 'unpaid') return unpaid > 0
        if (mobileContractFilter.value === 'alert') return isContractAlert(row)
        if (mobileContractFilter.value === 'archive') return contractArchiveMissing(row).length > 0
        if (mobileContractFilter.value === 'paid') return unpaid <= 0
        return true
      })
      return rows.map(decorateContractLedgerRow)
    })
    const contractPaymentPercent = row => {
      const amount = Number(row?.contract_amount || 0)
      if (amount <= 0) return 0
      return Math.min(100, Math.round(Number(row?.payment_amount || 0) / amount * 100))
    }
    const tablePage = key => contractTablePages[key] || (contractTablePages[key] = { page: 1, pageSize: 10 })
    const tableTotal = rows => Array.isArray(rows) ? rows.length : Number(rows?.length || 0)
    const pagedRows = (key, rows) => {
      const page = tablePage(key)
      const list = Array.isArray(rows) ? rows : []
      const start = (page.page - 1) * page.pageSize
      return list.slice(start, start + page.pageSize)
    }
    const setTablePage = (key, page) => { tablePage(key).page = page || 1 }
    const setTablePageSize = (key, pageSize) => {
      const page = tablePage(key)
      page.pageSize = pageSize || 10
      page.page = 1
    }
    const resetTablePage = key => { tablePage(key).page = 1 }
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
    // 鎵归噺鎿嶄綔 + 绠＄悊鍛橀獙璇?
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
    let operationDailyLoaders = null
    function loadReports() {
      return operationDailyLoaders?.loadReports()
    }
    // 鏁版嵁澶囦唤涓撳尯
    const {
      dataBackupList,
      dataBackupLoading,
      dataBackupKeyword,
      dataBackupDateRange,
      dataBackupReason,
      dataBackupExpandedRows,
      fullBackupList,
      fullBackupExpandedRows,
      dataBackupStats,
      restoreAuthVisible,
      restoreAuthForm,
      purgeAuthVisible,
      purgeConfirmVisible,
      purgeConfirmChecked,
      purgeTargetBatchId,
      dataViewVisible,
      viewingBackupData,
      loadDataBackup,
      loadFullBackups,
      createFullBackup,
      loadFullBackupLogs,
      downloadFullBackup,
      loadBackupDetail,
      viewBackupData,
      openRestoreAuth,
      submitRestore,
      openPurgeAuth,
      submitPurgeAuth,
      executePurge
    } = useDataBackup({ api, loadReports, authForm, authErrorMsg, authSubmitting })
    const keyword = ref('')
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
    const {
      productServiceKeyword,
      suppliers,
      productServiceItems,
      productServiceLoading,
      supplierDialog,
      productServiceDialog,
      supplierForm,
      productServiceForm,
      supplierSummary,
      productServiceSummary,
      canMaintainProductServices,
      loadProductServices,
      openSupplier,
      saveSupplier,
      deleteSupplier,
      openProductServiceItem,
      saveProductServiceItem,
      deleteProductServiceItem
    } = useProductServices({ api, isSystemAdmin, hasRole })
    const {
      systemUsers,
      systemRoles,
      systemPermissions,
      systemLoginLogs,
      selectedLoginLogIds,
      selectedRolePermissions,
      userDialog,
      roleDialog,
      permissionDialog,
      userForm,
      roleForm,
      loadSystemUsers,
      loadSystemRoles,
      loadSystemPermissions,
      loadSystemLoginLogs,
      onLoginLogSelectionChange,
      deleteLoginLog,
      batchDeleteLoginLogs,
      openUser,
      saveUser,
      toggleUserStatus,
      deleteUser,
      resetUserPassword,
      openRole,
      saveRole,
      editRolePermissions,
      saveRolePermissions
    } = useSystemAdmin({ api, keyword, token, isDemoToken, isSystemAdmin })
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
    const reportDraftSections = createReportDraftSections()
    const reportCenterTab = ref('weekly')
    const workReportVisible = ref(false)
    const draftEdits = reactive({})
    const weeklyOperationStatsData = ref(null)
    const monthlyOperationStatsData = ref(null)
    const staffWorkWeeklies = ref([])
    const workReportOwners = ref([])
    const {
      weekDays, workWeekOffset, workWeekWeather, workDailySaved, selectedWorkReportOwnerId,
      currentWorkWeek, workWeekLabel, workDayMetas, createWorkDailyRows, workDailyRows,
      salesDailyDate, salesDailyLoading, salesDailyData, salesDailyStatusFilter,
      salesDailyViewTab, selectedSalesDailyRow, salesDailyRows, salesDailySummaryCards,
      salesDailyContext, salesDailyAiVisible, salesDailyAiSummary, salesDailyReminderDialog,
      salesDailyReminderTarget, salesDailyReminderRemark, salesDailyReminderSending, callRate
    } = useOperationReportState()
    const unreadNotifications = ref([])
    const activeNotification = ref(null)
    const notificationDialog = ref(false)
    const {
      knowledgeKeyword,
      knowledgeCategories,
      knowledgeCategory,
      knowledgeFiles,
      filteredKnowledgeFiles,
      knowledgeUploadDialog,
      knowledgePreviewDialog,
      selectedKnowledgeFile,
      knowledgeUploadFile,
      knowledgeUploadForm,
      loadKnowledgeFiles,
      openKnowledgeUpload,
      handleKnowledgeFileChange,
      saveKnowledgeUpload,
      previewKnowledge,
      downloadKnowledge,
      canDeleteKnowledge,
      deleteKnowledge
    } = useKnowledge({ api, token, user, isSystemAdmin, isDemoToken })
    const canManageAnnouncements = computed(() => isSystemAdmin.value || hasRole('super_admin') || hasRole('business_admin') || hasRole('operation_manager'))
    const canManageGlobalPopups = computed(() => canManageAnnouncements.value)
    const canDownloadAnnualReview = computed(() => isSystemAdmin.value || hasRole('super_admin') || hasRole('operation_manager'))
    const {
      announcements,
      announcementDialog,
      announcementDetailDialog,
      announcementForm,
      selectedAnnouncement,
      publishedAnnouncements,
      dashboardAnnouncementRows,
      openAnnouncement,
      saveAnnouncement,
      deleteAnnouncement,
      viewAnnouncement,
      loadAnnouncements,
      globalPopups,
      globalPopupDialog,
      globalPopupReceiptDialog,
      globalPopupForm,
      selectedGlobalPopup,
      globalPopupReceipts,
      globalPopupTargets,
      loadGlobalPopups,
      loadGlobalPopupTargets,
      openGlobalPopup,
      saveGlobalPopup,
      publishGlobalPopup,
      stopGlobalPopup,
      deleteGlobalPopup,
      viewGlobalPopupReceipts
    } = useAnnouncements({ api, token, canManageAnnouncements, canManageGlobalPopups, isDemoToken })
    const opportunityKeyword = ref('')
    const opportunityStageFilter = ref('全部')
    const opportunityView = ref('win')
    const opportunityDialog = ref(false)
    const opportunityStages = ['跟进中', '成交', '丢单']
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
    const crmPrivateKpiFilter = ref('')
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
    const crmRegionOptions = crmAreaOptions
    const crmRegionCascaderProps = { value: 'label', label: 'label', children: 'children', checkStrictly: false }
    const crmCustomerMotiveOptions = ['投标', '验厂', '供应商准入', '平台入驻', '续期换证', '合规补齐', '决策链复杂', '观望培育']
    const crmPriceSensitivityOptions = ['高', '中', '低']
    const crmNeedClarityOptions = ['明确', '一般', '模糊']
    const crmTimeUrgencyOptions = ['紧急', '正常', '暂不急']
    const crmDecisionRoleOptions = ['企业负责人', '财务或行政负责人', '项目负责人']
    const crmDemandMotiveScores = { 投标: 30, 验厂: 28, 供应商准入: 28, 续期换证: 26, 平台入驻: 24, 合规补齐: 22, 决策链复杂: 16, 观望培育: 8 }
    const crmTimeUrgencyScores = { 紧急: 25, 正常: 15, 暂不急: 6 }
    const crmNeedClarityScores = { 明确: 20, 一般: 12, 模糊: 5 }
    const crmDecisionRoleScores = { 企业负责人: 15, 财务或行政负责人: 12, 项目负责人: 9 }
    const crmPriceSensitivityScores = { 低: 10, 中: 6, 高: 2 }
    const crmDemandScoreParts = computed(() => {
      const motives = Array.isArray(crmCustomerForm.customerMotive) ? crmCustomerForm.customerMotive : []
      const roles = Array.isArray(crmCustomerForm.decisionRoles) ? crmCustomerForm.decisionRoles : []
      return {
        motive: motives.reduce((score, item) => Math.max(score, crmDemandMotiveScores[item] || 0), 0),
        urgency: crmTimeUrgencyScores[crmCustomerForm.timeUrgency] || 0,
        clarity: crmNeedClarityScores[crmCustomerForm.needClarity] || 0,
        decision: roles.reduce((score, item) => Math.max(score, crmDecisionRoleScores[item] || 0), roles.length ? 0 : 3),
        price: crmPriceSensitivityScores[crmCustomerForm.priceSensitivity] || 0
      }
    })
    const crmDemandScore = computed(() => Object.values(crmDemandScoreParts.value).reduce((sum, score) => sum + score, 0))
    const crmDemandLevel = computed(() => crmDemandScore.value >= 85 ? 'A类重点客户' : crmDemandScore.value >= 70 ? 'B类高潜客户' : crmDemandScore.value >= 50 ? 'C类培育客户' : 'D类低优先级客户')
    const crmDemandStrategy = computed(() => crmDemandScore.value >= 85
      ? '建议当天报价，确认截止日期、预算接受区间和最终拍板人。'
      : crmDemandScore.value >= 70
        ? '建议重点跟进，优先解决价格、决策人或时间节点中的短板。'
        : crmDemandScore.value >= 50
          ? '建议持续培育，补充案例、办理方案和客户实际用途确认。'
          : '建议降低跟进频率，等待客户明确办理场景。')
    const crmDemandRadarRows = computed(() => [
      { key: 'motive', label: '需求匹配度', score: crmDemandScoreParts.value.motive, max: 30 },
      { key: 'urgency', label: '时间紧迫度', score: crmDemandScoreParts.value.urgency, max: 25 },
      { key: 'clarity', label: '需求明确度', score: crmDemandScoreParts.value.clarity, max: 20 },
      { key: 'decision', label: '决策人完备度', score: crmDemandScoreParts.value.decision, max: 15 },
      { key: 'price', label: '价格接受度', score: crmDemandScoreParts.value.price, max: 10 }
    ])
    function crmDemandRadarPoint(index, ratio = 1) {
      const count = crmDemandRadarRows.value.length || 5
      const angle = Math.PI * 2 * index / count - Math.PI / 2
      const radius = 58 * ratio
      return { x: 80 + Math.cos(angle) * radius, y: 80 + Math.sin(angle) * radius }
    }
    function crmDemandRadarRingPoints(ring) {
      return crmDemandRadarRows.value.map((_, index) => {
        const point = crmDemandRadarPoint(index, ring / 5)
        return `${point.x},${point.y}`
      }).join(' ')
    }
    function crmDemandRadarAxisPoint(index) { return crmDemandRadarPoint(index, 1) }
    function crmDemandRadarScorePoint(index, score, max) { return crmDemandRadarPoint(index, max ? score / max : 0) }
    const crmDemandRadarPoints = computed(() => crmDemandRadarRows.value.map((row, index) => {
      const point = crmDemandRadarScorePoint(index, row.score, row.max)
      return `${point.x},${point.y}`
    }).join(' '))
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
    // === 鍏捣姹犲寮虹瓫閫?===
    const crmPublicFilterServiceInterest = ref('')
    const crmPublicFilterCustomerLevel = ref('')
    const crmPublicFilterPublicDaysMin = ref('')
    const crmPublicFilterPublicDaysMax = ref('')
    const crmPublicFilterPrevOwner = ref('')
    const crmPublicViewMode = ref('list') // 'list' | 'card'
    const crmTodayClaimCount = ref(0)
    const crmDailyClaimMax = 50
    // === 鐡掑懏妞傛０鍕劅 ===
    const crmTimeoutWarnings = ref([])
    const crmTimeoutWarningVisible = ref(false)
    // === 鍒嗛厤 ===
    const crmAssignDialog = ref(false)
    const crmAssignTarget = ref(null)
    const crmAssignForm = reactive({ targetUserId: null, targetUserName: '', remark: '' })
    // === 瀹㈡埛鍒犻櫎锛堢鐞嗗憳楠岃瘉锛?===
    const crmDeleteDialog = ref(false)
    const crmDeleteTarget = ref(null)
    const crmDeleteAuthForm = reactive({ reason: '', username: '', password: '' })
    const crmDeleteError = ref('')
    const crmDeleteSubmitting = ref(false)
    const crmAssignUserOptions = ref([])
    // === 缁変礁鐓欑悰銉ュ帠鐎涙顔?===
    const crmPrivateFieldDialog = ref(false)
    const crmPrivateFieldTarget = ref(null)
    const crmPrivateFieldForm = reactive({ opportunityStage: '', estimatedAmount: '', expectedCloseDate: '', tags: '', lossReason: '', nextFollowDate: '' })
    const crmOpportunityStageOptions = ['初步沟通', '需求确认', '方案报价', '合同谈判', '赢单成交', '成交', '丢单']
    const crmImportDialog = ref(false)
    const crmImportLoading = ref(false)
    const crmImportBatch = ref(null)
    const crmImportBatches = ref([])
    const crmImportStrategy = ref('SKIP')
    // === 澶╄。浜戝叕娴锋睜 ===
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
    const crmPrivatePage = ref(1)
    const crmPrivatePageSize = ref(20)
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
      const toDate = value => {
        if (!value) return null
        const date = new Date(`${value}T00:00:00`)
        return Number.isNaN(date.getTime()) ? null : date
      }
      const inDays = days => {
        const target = new Date(today)
        target.setDate(target.getDate() + days)
        return target
      }
      const weekStart = Date.now() - 7 * 24 * 60 * 60 * 1000
      const allRows = privateCustomers.value.filter(row => {
        if (crmPrivateKpiFilter.value === 'high') return row.markerColor === 'high' || ['A', '\u91cd\u70b9', '\u9ad8\u610f\u5411'].includes(row.customerLevel) || String(row.tags || '').includes('\u9ad8\u610f\u5411')
        if (crmPrivateKpiFilter.value === 'new') return row.createdAt ? new Date(row.createdAt).getTime() >= weekStart : false
        if (crmPrivateKpiFilter.value === 'follow') return Boolean(row.nextFollowDate && row.nextFollowDate <= new Date().toISOString().slice(0, 10))
        if (crmPrivateKpiFilter.value === 'amount') return Number(row.estimatedAmount || row.latestOpportunity?.amount || 0) > 0
        return true
      })
      const pageSize = Number(crmPrivatePageSize.value || 20)
      const page = Math.max(1, Number(crmPrivatePage.value || 1))
      const maxPage = Math.max(1, Math.ceil(allRows.length / pageSize))
      if (page > maxPage) crmPrivatePage.value = maxPage
      const currentPage = Math.min(page, maxPage)
      const start = (currentPage - 1) * pageSize
      const rows = allRows.slice(start, start + pageSize)
      return {
        active: crmPrivateKpiFilter.value,
        select: value => {
          crmPrivateKpiFilter.value = value || 'all'
          crmPrivatePage.value = 1
        },
        rows,
        pageStart: allRows.length ? start + 1 : 0,
        pageEnd: Math.min(start + pageSize, allRows.length),
        total: privateCustomers.value.length,
        filteredTotal: allRows.length,
        highIntent: privateCustomers.value.filter(row => row.markerColor === 'high' || ['A', '\u91cd\u70b9', '\u9ad8\u610f\u5411'].includes(row.customerLevel)).length,
        quoteOrSign: privateCustomers.value.filter(row => ['\u5df2\u62a5\u4ef7', '\u5f85\u7b7e\u7ea6'].includes(row.communicationStatus)).length,
        releaseSoon: privateCustomers.value.filter(row => { const date = toDate(row.releaseAt); return date && date >= today && date <= inDays(7) }).length,
        overdue: privateCustomers.value.filter(row => { const date = toDate(row.releaseAt); return date && date < today }).length
      }
    })
    const crmPrivatePagedRows = computed(() => crmPrivateFilterStats.value.rows)
    const crmPrivateDisplayTotal = computed(() => crmPrivateFilterStats.value.filteredTotal)
    const crmPrivateFilterSummary = computed(() => {
      const parts = []
      if (crmPrivateCreatedRange.value?.length === 2) parts.push('\u5f55\u5165\u65f6\u95f4')
      if (crmPrivateMarkerColor.value) parts.push(crmMarkerColorOptions.find(item => item.value === crmPrivateMarkerColor.value)?.label || '\u610f\u5411\u6807\u8bb0')
      if (crmPrivateCommunicationStatus.value) parts.push(crmPrivateCommunicationStatus.value)
      if (crmPrivateReleaseRange.value?.length === 2) parts.push('\u8f6c\u516c\u6d77\u65f6\u95f4')
      if (crmPrivateReleaseDue.value) parts.push({ '3days': '3\u5929\u5185\u8f6c\u516c\u6d77', '7days': '7\u5929\u5185\u8f6c\u516c\u6d77', overdue: '\u5df2\u8d85\u671f' }[crmPrivateReleaseDue.value])
      return parts.filter(Boolean).join('\u3001') || '\u5168\u90e8\u79c1\u57df\u5ba2\u6237'
    })
    const crmTodayFollowRows = computed(() => privateCustomers.value.filter(row => row.nextFollowDate && row.nextFollowDate <= new Date().toISOString().slice(0, 10)).slice(0, 6))
    const crmHighIntentRows = computed(() => privateCustomers.value.filter(row => row.markerColor === 'high' || ['A', '\u91cd\u70b9', '\u9ad8\u610f\u5411'].includes(row.customerLevel) || String(row.tags || '').includes('\u9ad8\u610f\u5411')).slice(0, 6))
    const crmOverdueReleaseRows = computed(() => privateCustomers.value.filter(row => row.releaseAt && row.releaseAt < new Date().toISOString().slice(0, 10) && row.dealStatus !== '\u5df2\u6210\u4ea4' && row.status !== '\u5df2\u6210\u4ea4').slice(0, 6))
    const opportunityStats = computed(() => {
      const total = opportunities.value.length
      const activeRows = opportunities.value.filter(row => row.resultStatus === '跟进中' || row.resultStatus === '待成交')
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
        const matchesView = opportunityView.value === 'win' ? row.resultStatus === '成交' : opportunityView.value === 'lost' ? row.resultStatus === '丢单' : !row.archived
        return matchesKeyword && matchesStage && matchesView
      })
    })
    const waitingOpportunities = computed(() => opportunities.value.filter(row => row.resultStatus === '跟进中' || row.resultStatus === '待成交'))
    const dashboardOpportunityRows = computed(() => waitingOpportunities.value.slice(0, 5))
    const opportunityQuoteRows = computed(() => opportunities.value.filter(row => !row.archived && ['需求确认', '方案报价'].includes(row.stage)).slice(0, 6))
    const opportunityNegotiationRows = computed(() => opportunities.value.filter(row => !row.archived && row.stage === '合同谈判').slice(0, 6))
    const canManageOperationReports = computed(() => isSystemAdmin.value || hasRole('super_admin') || hasRole('operation_manager'))
    const canMaintainSalesDaily = computed(() => hasRole('operation_manager'))
    const canSendSalesDailyReminder = computed(() => canManageOperationReports.value)
    const canViewOperationReportTabs = computed(() => !isSalesConsultant.value || canManageOperationReports.value)
    const isManagedOperationReport = row => ['运营周报', '运营月报', '工作周报', '工作日报汇总'].includes(String(row?.type || ''))
    const canViewOperationReport = row => !isManagedOperationReport(row) || canManageOperationReports.value
    const canEditOperationReport = row => !isManagedOperationReport(row) || canManageOperationReports.value
    const canExportOperationReport = row => !isManagedOperationReport(row) || canManageOperationReports.value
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
    const { weeklyStats, monthlyStats } = useOperationStats({ weeklyOperationStatsData, monthlyOperationStatsData })
    const {
      opportunityStageReportRows,
      opportunityReportText,
      opportunityReportRows,
      operatorPatentCarrierRows,
      weeklyReportSections,
      monthlyReportSections,
      workReportSections
    } = useOperationReportComputed({ opportunities, operatorPatents, weeklyOperationStatsData, monthlyOperationStatsData, staffWorkWeeklies, weekDays, workDailyRows, workDayMetas, workWeekLabel, callRate })
    const projectDialog = ref(false)
    const certDialog = ref(false)
    const operatorPatentDialog = ref(false)
    const contractDialog = ref(false)
    const paperDialog = ref(false)
    const trademarkDialog = ref(false)
    const costDialog = ref(false)



    const projectForm = reactive(defaultProject())
    const certForm = reactive(defaultCert())
    const operatorPatentForm = reactive(defaultOperatorPatent())
    const contractForm = reactive(defaultContract())
    const paperForm = reactive(defaultPaper())
    const trademarkForm = reactive(defaultTrademark())
    const costForm = reactive({ projectId: '', costType: '官费', amount: 0, paymentStatus: '未付款', invoiceStatus: '未开票' })

    const changePasswordForm = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' })
    const changePasswordVisible = ref(false)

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
      quotations: '报价单管理',
      announcements: '信息发布',
      globalPopups: '运营事务管理',
      contracts: '合同回款',
      operationTracking: '周报日报',
      paperTrack: '论文跟踪',
      mobileAi: 'AI助手',
      mobileProfile: '我的',
      appDownloads: 'APP下载'
    })[active.value] || '工作台')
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
    const defaultSummaryCards = createDefaultSummaryCards()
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
        const countRatio = count / max.coun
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
          ElMessage.warning('登录成功，以下数据加载失败：' + failedModules.join('、'))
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
      if (isSystemAdmin.value || hasRole('super_admin')) return true
      if (hasRole('operation_manager') && ['contracts:view', 'contracts:write', 'companyInfo:view', 'companyInfo:write', 'companyInfo:sensitive', 'quotations:company', 'quotations:approve'].includes(code)) return true
      return permissions.value.includes(code)
    }
    const companyInfo = useCompanyInfo({ api, can, token, isDemoToken })
    const quotationModule = useQuotations({
      api, can, token, isDemoToken, opportunities, loadOpportunities
    })
    const customerProfilesModule = useCustomerProfiles({ api, privateCustomers, opportunities, loadCrmCustomers, loadOpportunities })
    const administrationModule = useAdministration({ api, isSystemAdmin, hasRole })

    function isRetiredPage(index) {
      return retiredPages.has(index)
    }

    function generateAiReportDraft() {
      aiReportDraftVisible.value = true
      ElMessage.success('已生成' + reportMode.value + '初稿，可继续人工补充')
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

    async function exportSavedReport(row) {
      if (!row?.id || isDemoToken(token.value)) {
        selectedReport.value = row
        exportGeneratedReport('word')
        return
      }
      await downloadBlob(`/operation-tracking/${row.id}/export/word`, `${row.title || '报告'}.docx`)
    }

    function onDraftEdit(title, event) {
      draftEdits[title] = event.target.textContent || ''
    }

    function generatedReportContent() {
      const sections = activeGeneratedSections()
      return sections.map(item => {
        const content = draftEdits[item.title] !== undefined ? draftEdits[item.title] : item.conten
        return `${item.title}\n${content}`
      }).join('\n\n')
    }

    const { loadWeeklyOperationStats, loadMonthlyOperationStats, loadStaffWorkWeeklies } = useOperationReportLoaders({ api, token, isDemoToken, dashboardPeriod, weeklyOperationStatsData, monthlyOperationStatsData, staffWorkWeeklies })

    async function generateWeeklyReport() {
      if (!canManageOperationReports.value) {
        ElMessage.warning('\u4ec5\u8fd0\u8425\u4e3b\u7ba1\u548c\u7cfb\u7edf\u7ba1\u7406\u5458\u53ef\u4ee5\u751f\u6210\u8fd0\u8425\u5468\u62a5')
        return
      }
      const stats = await loadWeeklyOperationStats()
      if (!stats && !isDemoToken(token.value)) return
      await loadStaffWorkWeeklies()
      aiReportDraftVisible.value = true
      reportCenterTab.value = 'weekly'
      Object.keys(draftEdits).forEach(k => delete draftEdits[k])
      ElMessage.success('\u5df2\u751f\u6210\u8fd0\u8425\u5468\u62a5\u7edf\u8ba1\u5feb\u7167')
    }

    async function generateMonthlyReport() {
      if (!canManageOperationReports.value) {
        ElMessage.warning('\u4ec5\u8fd0\u8425\u4e3b\u7ba1\u548c\u7cfb\u7edf\u7ba1\u7406\u5458\u53ef\u4ee5\u751f\u6210\u8fd0\u8425\u6708\u62a5')
        return
      }
      const stats = await loadMonthlyOperationStats()
      if (!stats && !isDemoToken(token.value)) return
      await loadStaffWorkWeeklies()
      aiReportDraftVisible.value = true
      reportCenterTab.value = 'monthly'
      Object.keys(draftEdits).forEach(k => delete draftEdits[k])
      ElMessage.success('\u5df2\u751f\u6210\u8fd0\u8425\u6708\u62a5\u7edf\u8ba1\u5feb\u7167')
    }

    async function generateWorkReport() {
      const rows = weekDays.flatMap(day => workDailyRows[day] || []).filter(row => row.target || row.actual || row.connected || row.content || row.remark)
      if (!rows.length) {
        ElMessage.warning('\u8bf7\u5148\u586b\u5199\u6bcf\u5929\u7684\u5de5\u4f5c\u65e5\u62a5')
        return
      }
      workReportVisible.value = true
      reportCenterTab.value = 'work'
      Object.keys(draftEdits).forEach(k => delete draftEdits[k])
      ElMessage.success('\u5df2\u6839\u636e\u672c\u5468\u65e5\u62a5\u751f\u6210\u5de5\u4f5c\u5468\u62a5')
    }    function resetWorkDailyDay(day) {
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
      selectedReport.value = { title: activeGeneratedTitle(), type: typeMap[reportCenterTab.value] || '运营周报', period: reportCenterTab.value === 'work' ? workWeekLabel.value : dashboardPeriodText.value, owner: user.value?.real_name || '系统管理员', status: '预览', updated: new Date().toLocaleString('zh-CN', { hour12: false }), content: generatedReportContent() }
      reportViewDialog.value = true
    }

    function previewGeneratedReport() {
      const typeMap = { weekly: '运营周报', monthly: '运营月报', work: '工作周报' }
      selectedReport.value = {
        title: activeGeneratedTitle(),
        type: typeMap[reportCenterTab.value] || '运营周报',
        period: reportCenterTab.value === 'work' ? workWeekLabel.value : dashboardPeriodText.value,
        owner: user.value?.real_name || '系统管理员',
        status: '预览',
        updated: new Date().toLocaleString('zh-CN', { hour12: false }),
        content: generatedReportContent()
      }
      reportViewDialog.value = true
    }

    function exportGeneratedReport(format) {
      const escapeHtml = value => String(value).replace(/[<>&]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[char]))
      const title = activeGeneratedTitle()
      const period = escapeHtml(dashboardPeriodText.value)
      const generatedAt = new Date().toLocaleString('zh-CN', { hour12: false })
      const body = activeGeneratedSections().map(item => {
        const editContent = draftEdits[item.title]
        return `<h2>${escapeHtml(item.title)}</h2><pre>${escapeHtml(editContent !== undefined ? editContent : item.content)}</pre>`
      }).join('')
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font-family:Microsoft YaHei,Arial,sans-serif;line-height:1.75;color:#1f2937;padding:32px}h1{font-size:24px}h2{font-size:18px;margin-top:24px}pre{white-space:pre-wrap;font-family:inherit}</style></head><body><h1>${escapeHtml(title)}</h1><p>统计周期：${period}　生成时间：${generatedAt}</p>${body}</body></html>`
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
    function previewCurrentReport() {
      selectedReport.value = { title: `${reportMode.value}\u9884\u89c8`, type: reportMode.value, period: dashboardPeriodText.value, owner: user.value?.real_name || '\u7cfb\u7edf\u7ba1\u7406\u5458', status: '\u9884\u89c8', updated: new Date().toLocaleString('zh-CN', { hour12: false }), content: reportDraftContent() }
      reportViewDialog.value = true
    }

    function persistLocalRows(key, rows) {
      localStorage.setItem(key, JSON.stringify(rows))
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

    function loadPrivateCustomersFromFirstPage() {
      crmPrivatePage.value = 1
      loadCrmCustomers('private')
    }

    function handleCrmPrivatePageChange(page) {
      crmPrivatePage.value = page
    }

    function handleCrmPrivatePageSizeChange(size) {
      crmPrivatePageSize.value = size
      crmPrivatePage.value = 1
    }

    function setCrmPrivateReleaseDue(value) {
      crmPrivateReleaseDue.value = crmPrivateReleaseDue.value === value ? '' : value
      loadPrivateCustomersFromFirstPage()
    }

    function resetCrmPrivateFilters() {
      crmCustomerKeyword.value = ''
      crmPrivateCreatedRange.value = []
      crmPrivateMarkerColor.value = ''
      crmPrivateCommunicationStatus.value = ''
      crmPrivateReleaseRange.value = []
      crmPrivateReleaseDue.value = ''
      loadPrivateCustomersFromFirstPage()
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
          communicationMethod: r.communicationMethod || '电话沟通',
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

    // === 澶╄。浜戝叕娴锋睜 ===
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
        await Promise.all([
          loadTyyCustomers(),
          loadCrmCustomers('private')
        ])
        ElMessage.success(`已认领到私域客户（今日已领 ${crmTyyTodayClaimCount.value}/${crmTyyDailyClaimMax}）`)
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
          communicationMethod: r.communicationMethod || '电话沟通',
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
      if (!customer?.id || !content) { ElMessage.warning('请先填写沟通内容'); return }
      try {
        assertApiOk(await api.post(`/crm/customers/${customer.id}/communication-records`, [{ communicationMethod: '电话', content }]))
        crmTyyCommunicationContent.value = ''
        await openTyyCustomerDetail(customer)
        ElMessage.success('沟通记录已保存')
      } catch (e) { ElMessage.warning(e?.response?.data?.message || e?.message || '保存失败') }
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
        // 宸叉湁瀹㈡埛妗ｆ锛氫粎杩愯惀涓荤/绠＄悊鍛樺彲缂栬緫锛屽叾浠栦汉鍙
        crmCustomerReadOnly.value = !!row.id && !canManageCrmCustomer.value
        Object.assign(crmCustomerForm, defaultCrmCustomer(), { ...row }, {
          customerMotive: Array.isArray(row.customerMotive) ? [...row.customerMotive] : [],
          decisionRoles: Array.isArray(row.decisionRoles) ? [...row.decisionRoles] : []
        })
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
      // 灏?serviceInterest 鏁扮粍杞负閫楀彿鍒嗛殧瀛楃涓诧紙API 鏍煎紡锛?
      if (crmCustomerPool.value === 'private' && !String(crmCustomerForm.industry || '').trim()) {
        ElMessage.warning('请填写行业')
        return
      }
      const serviceInterestStr = Array.isArray(crmCustomerForm.serviceInterest) ? crmCustomerForm.serviceInterest.join(',') : crmCustomerForm.serviceInterest
      // 浠?regionPath 鎻愬彇 region 瀛楃涓?
      const regionStr = crmCustomerForm.regionPath && crmCustomerForm.regionPath.length ? crmCustomerForm.regionPath.join('/') : crmCustomerForm.region
      if (!regionStr) {
        ElMessage.warning('请选择地区')
        return
      }
      if (!serviceInterestStr) {
        ElMessage.warning('请选择意向业务')
        return
      }
      const customerMotiveStr = Array.isArray(crmCustomerForm.customerMotive) ? crmCustomerForm.customerMotive.join(',') : String(crmCustomerForm.customerMotive || '')
      const decisionRolesStr = Array.isArray(crmCustomerForm.decisionRoles) ? crmCustomerForm.decisionRoles.join(',') : String(crmCustomerForm.decisionRoles || '')
      if (crmCustomerPool.value === 'private' && !customerMotiveStr) {
        ElMessage.warning('请选择客户实际需求')
        return
      }
      if (crmCustomerPool.value === 'private' && !decisionRolesStr) {
        ElMessage.warning('请选择决策人角色')
        return
      }
      const communicationRecords = (crmCommunicationRecords.value || []).filter(r => r.content && r.content.trim())
      const payload = {
        ...crmCustomerForm,
        serviceInterest: serviceInterestStr,
        customerMotive: customerMotiveStr,
        decisionRoles: decisionRolesStr,
        demandScore: crmDemandScore.value,
        demandLevel: crmDemandLevel.value,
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
        ElMessage.success('已释放回公海客户池')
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

    // === 绠＄悊鍛樺垎閰?===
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

    // ======================== 瀹㈡埛鍒犻櫎锛堢鐞嗗憳楠岃瘉 + 鏁版嵁澶囦唤锛?========================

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
        crmDeleteError.value = err?.response?.data?.message || err?.message || '删除失败'
      } finally {
        crmDeleteSubmitting.value = false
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
        ElMessage.success(`导入完成：成功${confirmRes.data.data.successCount}条，跳过${confirmRes.data.data.skippedCount}条`)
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
      opportunityForm.originExpanded = false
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
        ElMessage.error(error?.response?.data?.message || error?.message || '账号或密码错误')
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
        remark: `由商机${row.code} 归档转入：${row.nextAction || ''}`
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
        remark: `由成单商机${row.code} 转入合同草稿${row.archiveNote ? `；成单说明：${row.archiveNote}` : ''}`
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
        uploaded_at: file.uploaded_a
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
      if (index === 'customerProfiles') customerProfilesModule.loadCustomerProfiles()
      if (index === 'opportunities') {
        loadOpportunities()
      }
      if (index === 'quotations') quotationModule.loadQuotations()
      if (index === 'announcements') {
        if (!isDemoToken(token.value)) loadAnnouncements()
      }
      if (index === 'globalPopups') loadGlobalPopups()
      if (index === 'contracts') loadContracts()
      if (index === 'companyInfo') companyInfo.loadCompanyProfiles()
      if (index === 'productServices') loadProductServices()
      if (index === 'administration') administrationModule.loadAdministration()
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
        ['信息发布', loadAnnouncements],
        ['弹窗管理', loadGlobalPopups],
        ['商机管理', loadOpportunities],
        ['报价单管理', quotationModule.loadQuotations],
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

    operationDailyLoaders = useOperationDailyLoaders({ api, token, isDemoToken, user, reports, canManageOperationReports, selectedWorkReportOwnerId, workReportOwners, currentWorkWeek, weekDays, workDailyRows, workDailySaved, resetWorkDailyDay, salesDailyContext, salesDailyDate, salesDailyLoading, salesDailyData, selectedSalesDailyRow, canMaintainSalesDaily, workWeekWeather })
    const { loadWorkReportOwners, loadWorkDailyRows, loadSalesDailyDashboard, loadWorkWeekWeather } = operationDailyLoaders

    async function loadOperationTracking() {
      if (isDemoToken(token.value)) return
      await Promise.allSettled([loadReports(), loadWorkReportOwners(), loadWorkDailyRows(), loadWorkWeekWeather(), loadSalesDailyDashboard()])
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
        ElMessage.warning(res.data.message || '提醒发送失败')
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
        if (data.skippedRecent) tips.push(`${data.skippedRecent} 人30分钟内已提醒`)
        if (data.skippedSubmitted) tips.push(`${data.skippedSubmitted} 人已提交`)
        ElMessage.success(tips.join('；'))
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

    function weatherEmoji(text) {
      const value = String(text || '')
      if (value.includes('雷')) return '⛈️'
      if (value.includes('雪')) return '🌨️'
      if (value.includes('雨') || value.includes('Rain') || value.includes('Drizzle')) return '🌧️'
      if (value.includes('雾') || value.includes('Fog')) return '🌫️'
      if (value.includes('阴')) return '☁️'
      if (value.includes('晴') || value.includes('Clear')) return '☀️'
      return '☁️'
    }
    function normalizeWeatherTemp(value) {
      const text = String(value || '').replace(/°C/gi, '').trim()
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
        ElMessage.warning(res.data.message || '提醒发送失败')
        return false
      }
      if (day) workDailySaved[day] = true
      ElMessage.success(day ? (day + '日报已保存') : '工作日报已保存')
      return true
    }

    async function changeWorkReportOwner() {
      workReportVisible.value = false
      await loadWorkDailyRows()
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
        showExcelSyncError(error, '上传或同步失败')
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
        showExcelSyncError(error, '上传或同步失败')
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
        showExcelSyncError(error, '上传或同步失败')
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
        ElMessage.error(error?.response?.data?.message || error?.message || '删除失败')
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
        // 瀹夊叏鏍￠獙锛氫粎鍏佽鍚屾簮鎴栫浉瀵硅矾寰?URL锛岄槻姝㈠紑鏀鹃噸瀹氬悜鏀诲嚮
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

    function openContractByKind(kind) {
      const isCert = kind === 'cert' || kind === 'certification'
      openContract({
        contract_type: isCert ? '\u4f53\u7cfb\u8ba4\u8bc1' : '\u5176\u4ed6\u9879\u76ee',
        related_biz_type: isCert ? '\u8ba4\u8bc1' : ''
      })
    }

    function openContractByCategory(category) {
      openContractByKind(category === 'other' ? 'other' : 'certification')
    }

    function openContractPrototype(row) {
      selectedContractPrototype.value = decorateContractLedgerRow(row)
      contractArchiveAction.value = 'follow'
      contractPrototypeDrawer.value = true
    }

    function updateContractPaymentPlan(row) {
      selectedContractPrototype.value = decorateContractLedgerRow(row)
      ElMessage.info('\u56de\u6b3e\u8282\u70b9\u5df2\u5728\u5f53\u524d\u89c6\u56fe\u66f4\u65b0\uff0c\u5982\u9700\u4fdd\u5b58\u8bf7\u70b9\u51fb\u201c\u7f16\u8f91\u201d\u6253\u5f00\u5408\u540c\u8868\u5355')
    }

    function addContractFollow(row) {
      selectedContractPrototype.value = decorateContractLedgerRow(row)
      ElMessage.success('\u8bf7\u5728\u5408\u540c\u7f16\u8f91\u8868\u5355\u7684\u98ce\u9669\u5907\u6ce8\u6216\u5907\u6ce8\u4e2d\u843d\u5b9e\u8ddf\u8fdb\u8bb0\u5f55')
      openContract(row)
    }

    function markContractAlert(row) {
      selectedContractPrototype.value = decorateContractLedgerRow(row)
      ElMessage.info('\u5df2\u5b9a\u4f4d\u5230\u9884\u8b66\u5408\u540c\uff0c\u8bf7\u901a\u8fc7\u5408\u540c\u7f16\u8f91\u66f4\u65b0\u98ce\u9669\u5907\u6ce8')
      openContract(row)
    }

    const markContractAlertHandled = markContractAlert

    function completeContractArchive(row) {
      selectedContractPrototype.value = decorateContractLedgerRow(row)
      ElMessage.info('\u8bf7\u5728\u5408\u540c\u7f16\u8f91\u7a97\u53e3\u4e0a\u4f20\u6216\u8865\u9f50\u5408\u540c\u6863\u6848')
      openContract(row)
    }

    async function openContract(row) {
      Object.assign(contractForm, defaultContract(), row ? fromContract(row) : {})
      await companyInfo.ensureCompanyInfo()
      await companyInfo.loadContractTemplateOptions(contractForm.companyId)
      contractFiles.value = []
      contractDialog.value = true
      if (contractForm.id) await loadContractFiles(contractForm.id)
    }

    function contractTotalAmount() {
      return Number(contractForm.initialCertificationFee || 0) + Number(contractForm.annualSupervisionFee || 0) + Number(contractForm.enterpriseMaterialFee || 0) + Number(contractForm.otherFeeAmount || 0)
    }

    function contractPaidAmount() {
      return (contractForm.initialPaid ? Number(contractForm.initialPaymentAmount || 0) : 0)
        + (contractForm.annualPaid ? Number(contractForm.annualPaymentAmount || 0) : 0)
        + (contractForm.materialPaid ? Number(contractForm.materialPaymentAmount || 0) : 0)
        + (contractForm.otherPaid ? Number(contractForm.otherPaymentAmount || 0) : 0)
    }

    function contractUnpaidAmount() {
      return Math.max(contractTotalAmount() - contractPaidAmount(), 0)
    }

    function synchronizeContractLedgerAmounts() {
      contractForm.initialAuditContractAmount = Number(contractForm.initialCertificationFee || 0)
      contractForm.supervisionAuditContractAmount = Number(contractForm.annualSupervisionFee || 0)
      contractForm.recertificationAuditContractAmount = Number(contractForm.enterpriseMaterialFee || 0) + Number(contractForm.otherFeeAmount || 0)
      contractForm.initialAuditPaymentAmount = contractForm.initialPaid ? Number(contractForm.initialPaymentAmount || 0) : 0
      contractForm.supervisionAuditPaymentAmount = contractForm.annualPaid ? Number(contractForm.annualPaymentAmount || 0) : 0
      contractForm.recertificationAuditPaymentAmount = (contractForm.materialPaid ? Number(contractForm.materialPaymentAmount || 0) : 0) + (contractForm.otherPaid ? Number(contractForm.otherPaymentAmount || 0) : 0)
    }

    async function saveContract(closeAfterSave = true) {
      synchronizeContractLedgerAmounts()
      if (contractForm.id) {
        await api.put(`/contracts/${contractForm.id}`, contractForm)
        if (closeAfterSave) contractDialog.value = false
        else ElMessage.success('合同草稿已保存')
      } else {
        const res = await api.post('/contracts', contractForm)
        contractForm.id = res.data?.data?.id || ''
        contractForm.contractNo = res.data?.data?.contractNo || contractForm.contractNo
        if (closeAfterSave) contractDialog.value = false
        else ElMessage.success('已保存，可继续上传合同档案')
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
    const uploadContractOrder = option => uploadContractFile(option, '下单材料')
    const uploadContractInvoice = option => uploadContractFile(option, '发票资料')
    const uploadContractPayment = option => uploadContractFile(option, '回款凭证')
    const uploadContractAcceptance = option => uploadContractFile(option, '验收资料')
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
      activeNotification.value = nex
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
        if (mobileReviewAlerts.value.length) notifications.push({ id: 1, title: '认证年审提醒', body: `${mobileReviewAlerts.value.length} 项认证需在60天内处理`, schedule: { at: new Date(Date.now() + 5000) } })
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

    function cancelAuth() {
          authModalVisible.value = false
          authConfirmToken.value = ''
        }

    function cancelDeleteConfirm() {
          deleteConfirmVisible.value = false
          authConfirmToken.value = ''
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

    function editReport(row) {
          selectedReport.value = row
          Object.assign(reportEditForm, row)
          reportEditDialog.value = true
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

    function handleBatchDelete() { openAuthModal('delete') }

    function handleBatchUpdate() { openAuthModal('update') }

    function onBatchSelect(selection) {
          batchSelectedIds.value = selection.map(r => r.id)
        }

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

    return { ...companyInfo, ...quotationModule, ...customerProfilesModule, ...administrationModule, token, user, userRoleCodes, hasRole, permissions, can, isRetiredPage, canUseAi, active, appLogo, appBrand, appCompany, appWebsite, appPlatformTitle, appPlatformEn, loginSupportQr, aiAssistantIcon, appVersions, appDownloadUrl, showMobileGuide, guidePage, finishGuide, nextGuide, biometricEnabled, biometricAvailable, biometricLogin, enableBiometricLogin, disableBiometricLogin, mobilePageTitle, mobileCanBack, mobileSlideDirection, mobileTrendBars, mobileContractFilter, contractLedgerType, contractLedgerFilter, certContractRows, otherContractRows, filteredContractLedgerRows, contractLedgerRows, activeContractPrototype, selectedContractPrototype, contractPrototypeDrawer, contractArchiveAction, contractLedgerSummary, contractLedgerMoneySummary, contractLedgerNodeSummary, contractLedgerTypeTabs, contractLedgerFilterTabs, contractLedgerTodoRows, contractPrototypeActions, certStageSummary, contractPaymentPlans, contractPaymentPlanTone, contractPaymentPlanPercent, contractPaymentPlanStatus, contractPaymentPercent, contractDueDate, contractDueLabel, contractDueBadgeType, contractArchiveMissing, contractArchivePercent, tablePage, tableTotal, pagedRows, setTablePage, setTablePageSize, resetTablePage, openContractByKind, openContractByCategory, openContractPrototype, updateContractPaymentPlan, addContractFollow, markContractAlert, markContractAlertHandled, completeContractArchive, filteredMobileContracts, notificationsEnabled, unreadNotifications, activeNotification, notificationDialog, isGlobalPopupNotification, closeNotificationPopup, goNotificationTarget, mobileReviewAlerts, unpaidProjects, dashboardPeriod, dashboardPeriodDraft, dashboardYears, quarterOptions, monthOptions, dashboardPeriodText, periodDialog, summaryFilters, activeSummaryType, overviewDrilldownType, overviewDrilldownTitle, overviewSubjectRows, overviewDetailRows, categoryChartMax, categoryChartScale, filteredSummaryCards, desktopSummaryCards, useUnifiedProjectChart, unifiedProjectChartRows, projectOverviewTotal, projectOverviewActiveTypes, projectOverviewDonutStyle, activeSummaryChartRows, desktopPatentRows, filteredDrilldownRows, dashboardClockInfo, dashboardWeather, aiOpen, assistantVisible, aiQuestion, aiSending, aiMessages, aiSuggestions, reportMode, aiReportDraftVisible, reportScope, reportDraftSections, reportCenterTab, workReportVisible, reportDataSources, weekDays, workDailyRows, workDailySaved, workWeekLabel, workDayMetas, callRate, changeWorkWeek, resetWorkWeek, selectedWorkReportOwnerId, workReportOwnerOptions, changeWorkReportOwner, selectedReportOwner, currentSavedWorkReport, isSalesConsultant, canManageOperationReports, canMaintainSalesDaily, canSendSalesDailyReminder, canViewOperationReportTabs, salesDailyDate, salesDailyLoading, salesDailyData, salesDailyStatusFilter, salesDailyViewTab, selectedSalesDailyRow, salesDailyRows, salesDailySummaryCards, salesDailyContext, salesDailyAiVisible, salesDailyAiSummary, salesDailyReminderDialog, salesDailyReminderTarget, salesDailyReminderRemark, salesDailyReminderSending, openSalesDailyReminder, sendSalesDailyReminder, loadSalesDailyDashboard, selectSalesDailyRow, editSalesDailyRow, createSalesDailyForMissing, deleteSalesDailyRow, generateSalesDailyAiSummary, exportSalesDaily, operationReportTitle, weeklyStats, monthlyStats, weeklyOperationStatsData, monthlyStats, weeklyOperationStatsData, monthlyOperationStatsData, staffWorkWeeklies, weeklyReportSections, monthlyReportSections, opportunityStageReportRows, opportunityReportRows, operatorPatentCarrierRows, workReportSections, activeGeneratedTitle, generateWeeklyReport, generateMonthlyReport, generateWorkReport, loadWeeklyOperationStats, loadMonthlyOperationStats, loadStaffWorkWeeklies, addWorkDailyRow, removeWorkDailyRow, saveWorkDailyRows, saveGeneratedReport, previewGeneratedReport, exportGeneratedReport, exportSavedReport, onDraftEdit, reports, filteredReports, reportArchiveRows, reportViewDialog, reportEditDialog, selectedReport, reportEditForm, knowledgeKeyword, knowledgeCategories, knowledgeCategory, knowledgeFiles, filteredKnowledgeFiles, knowledgeUploadDialog, knowledgePreviewDialog, selectedKnowledgeFile, knowledgeUploadFile, knowledgeUploadForm, isSystemAdmin, canManageAnnouncements, canManageGlobalPopups, isSalesConsultant, announcements, announcementDialog, announcementDetailDialog, announcementForm, selectedAnnouncement, publishedAnnouncements, dashboardAnnouncementRows, openAnnouncement, saveAnnouncement, deleteAnnouncement, viewAnnouncement, globalPopups, globalPopupDialog, globalPopupReceiptDialog, globalPopupForm, selectedGlobalPopup, globalPopupReceipts, globalPopupTargets, loadGlobalPopupTargets, openGlobalPopup, saveGlobalPopup, publishGlobalPopup, stopGlobalPopup, deleteGlobalPopup, viewGlobalPopupReceipts, crmCustomerKeyword, privateCustomers, publicCustomers, crmPrivateCreatedRange, crmPrivateMarkerColor, crmPrivateCommunicationStatus, crmPrivateReleaseRange, crmPrivateReleaseDue, crmPrivateKpiFilter, crmPrivatePage, crmPrivatePageSize, crmPrivateFilterStats, crmPrivatePagedRows, crmPrivateDisplayTotal, crmPrivateFilterSummary, loadPrivateCustomersFromFirstPage, handleCrmPrivatePageChange, handleCrmPrivatePageSizeChange, setCrmPrivateReleaseDue, resetCrmPrivateFilters, crmCustomerDialog, crmCustomerPool, crmCustomerForm, crmCustomerReadOnly, canManageCrmCustomer, crmCanAppendCommunication, crmCanSaveCustomer, crmCommunicationRecords, crmPublicCustomerDetail, crmPublicCommunicationContent, crmClaimDialog, crmClaimTarget, crmClaimReason, crmMarkerColorOptions, crmCommunicationStatusOptions, crmServiceInterestOptions, crmCommunicationMethodOptions, crmRegionOptions, crmRegionCascaderProps, crmCustomerMotiveOptions, crmPriceSensitivityOptions, crmNeedClarityOptions, crmTimeUrgencyOptions, crmDecisionRoleOptions, crmDemandMotiveScores, crmDemandScoreParts, crmDemandScore, crmDemandLevel, crmDemandStrategy, crmDemandRadarRows, crmDemandRadarPoints, crmDemandRadarRingPoints, crmDemandRadarAxisPoint, crmDemandRadarScorePoint, crmReleaseDialog, crmReleaseTarget, crmReleaseForm, crmPublicFilterServiceInterest, crmPublicFilterCustomerLevel, crmPublicFilterPublicDaysMin, crmPublicFilterPublicDaysMax, crmPublicFilterPrevOwner, crmPublicViewMode, crmTodayClaimCount, crmDailyClaimMax, crmTimeoutWarnings, crmTimeoutWarningVisible, crmAssignDialog, crmAssignTarget, crmAssignForm, crmAssignUserOptions, crmPrivateFieldDialog, crmPrivateFieldTarget, crmPrivateFieldForm, crmOpportunityStageOptions, loadTimeoutWarnings, acknowledgeTimeoutWarning, openAssignCrmCustomer, confirmAssignCrmCustomer, openPrivateFieldEdit, savePrivateFields, crmDeleteDialog, crmDeleteTarget, crmDeleteAuthForm, crmDeleteError, crmDeleteSubmitting, openCrmDelete, executeCrmDelete, crmImportDialog, crmImportLoading, crmImportBatch, crmImportBatches, crmImportStrategy, crmTyyCustomers, crmTyyKeyword, crmTyyFilterServiceInterest, crmTyyFilterCustomerLevel, crmTyyFilterPrevOwner, crmTyyFilterPublicSourceStart, crmTyyFilterPublicSourceEnd, crmTyyFilterCreatedStart, crmTyyFilterCreatedEnd, crmTyyFilterPublicDays, crmTyyFilterPhoneState, crmTyyFilterSource, crmTyySortBy, crmTyyMoreFilters, crmTyyPage, crmTyyPageSize, crmTyyTotal, crmTyyLoading, crmTyyLevelTiles, crmTyyTodayClaimCount, crmTyyDailyClaimMax, crmTyyPublicCustomerDetail, crmTyyCommunicationContent, crmTyyCommunicationRecords, crmTyyClaimDialog, crmTyyClaimTarget, loadTyyCustomers, setTyyLevelFilter, resetTyyFilters, handleTyyPageChange, handleTyyPageSizeChange, claimTyyCustomer, confirmClaimTyyCustomer, openTyyCustomerDetail, closeTyyCustomerDetail, submitTyyCommunicationRecord, uploadTyyExcel, crmCustomerStats, crmTodayFollowRows, crmHighIntentRows, crmOverdueReleaseRows, loadCrmCustomers, loadCrmAll, openCrmCustomer, openPublicCrmCustomerDetail, closePublicCrmCustomerDetail, submitPublicCommunicationRecord, saveCrmCustomer, addCrmCommunicationRecord, removeCrmCommunicationRecord, claimCrmCustomer, confirmClaimCrmCustomer, openReleaseCrmCustomer, releaseCrmCustomer, autoReleaseOverdueCustomers, openCrmImport, downloadCrmImportTemplate, previewCrmImport, viewCrmImportBatch, confirmCrmImport, opportunityKeyword, opportunityStageFilter, opportunityView, opportunityDialog, opportunityStages, opportunities, opportunityForm, opportunityStats, opportunityFunnel, opportunityQuoteRows, opportunityNegotiationRows, filteredOpportunities, waitingOpportunities, dashboardOpportunityRows, latestOpportunityRecord, openOpportunity, saveOpportunity, addOpportunityRecord, removeOpportunityRecord, archiveOpportunity, returnOpportunityToPublic, convertOpportunity, convertOpportunityToContract, deleteOpportunity, handleOpportunityAttachmentChange, downloadOpportunityAttachments, removeOpportunityAttachment, persistLocalRows, projectType, projectTypes, certificationSubjectOptions, splitCertificationSubjects, loading, loginForm, loginTimeText, dashboard, projects, projectSummary, certifications, annualReviewSummary, annualReviewRows, annualReviewTotal, annualReviewPage, annualReviewPageSize, annualReviewFilter, annualReviewKeyword, annualReviewBodyFilter, annualReviewBodyList, annualReviewSelected, annualReviewTable, annualReviewRemarkVisible, annualReviewRemarkRow, annualReviewRemarkText, annualReviewBatchModifyVisible, annualReviewBatchStatus, annualReviewBatchAction, annualReviewBatchRemark, annualReviewAuthVisible, annualReviewAuthForm, annualReviewAuthSubmitting, annualReviewAuthError, annualReviewPendingOp, annualReviewDeleteConfirmVisible, annualReviewDeleteConfirmChecked, annualReviewDedupLoading, annualReviewStats, annualReviewImportSummary, annualReviewFilterLabel, annualReviewPages, annualReviewImporting, canDownloadAnnualReview, uploadAnnualReviewExcel, loadAnnualReviewData, dedupAnnualReview, downloadAnnualReview, applyAnnualReviewFilter, applyBodyFilter, onAnnualReviewSelect, cellBg, batchDeleteAnnualReviewRows, openBatchModify, saveBatchModify, submitAnnualReviewAuth, executeAnnualReviewBatchDelete, openAnnualReviewRemark, saveAnnualReviewRemark, operatorPatents, operatorPatentSummary, operatorPatentFiles, trademarks, trademarkSummary, trademarkFiles, contracts, contractSummary, contractFiles, papers, paperSummary, projectFiles, paperFiles, certFiles, stagingFiles, syncLogs, showSyncLogs, costs, files, systemUsers, systemRoles, systemPermissions, systemLoginLogs, selectedRolePermissions, keyword,
      selectedLoginLogIds, onLoginLogSelectionChange, deleteLoginLog, batchDeleteLoginLogs,
      productServiceKeyword, suppliers, productServiceItems, productServiceLoading, supplierDialog, productServiceDialog,
      canViewOperationReport, canEditOperationReport, canExportOperationReport,
      supplierForm, productServiceForm, supplierSummary, productServiceSummary, canMaintainProductServices,
      loadProductServices, openSupplier, saveSupplier, deleteSupplier, openProductServiceItem, saveProductServiceItem, deleteProductServiceItem,
      // 鎵归噺鎿嶄綔 + 绠＄悊鍛橀獙璇?
      authModalVisible, authForm, authSubmitting, authErrorMsg, authConfirmToken, authOperationDesc,
      deleteConfirmVisible, deleteConfirmChecked, batchSelectedIds, batchSelectedReports,
      handleBatchDelete, handleBatchUpdate, submitAuth, executeBatchDelete, cancelAuth, cancelDeleteConfirm, onBatchSelect,
      // 鏁版嵁澶囦唤涓撳尯
      dataBackupList, dataBackupLoading, dataBackupKeyword, dataBackupDateRange, dataBackupReason, dataBackupExpandedRows, fullBackupList, fullBackupExpandedRows, dataBackupStats,
      restoreAuthVisible, restoreAuthForm, purgeAuthVisible, purgeConfirmVisible, purgeConfirmChecked, purgeTargetBatchId,
      dataViewVisible, viewingBackupData,
      loadFullBackups, createFullBackup, loadFullBackupLogs, downloadFullBackup,
      loadDataBackup, loadBackupDetail, viewBackupData, openRestoreAuth, submitRestore, openPurgeAuth, submitPurgeAuth, executePurge, formatBackupSize, lastExcelName, projectDialog, certDialog, operatorPatentDialog, trademarkDialog, contractDialog, paperDialog, costDialog, userDialog, roleDialog, permissionDialog, projectForm, certForm, operatorPatentForm, trademarkForm, contractForm, paperForm, costForm, userForm, roleForm, projectOptions, login, logout, selectMenu, openMobilePage, goMobileBack, onMobileTouchStart, onMobileTouchMove, onMobileTouchEnd, enableNotifications, shareOverview, callPhone, refreshAll, loadOpportunities, loadProjects, loadCertifications, loadOperatorPatents, loadTrademarks, loadContracts, loadPapers, loadExcelStaging, loadSystemUsers, loadSystemRoles, loadSystemPermissions, loadSystemLoginLogs, openPeriodDialog, confirmDashboardPeriod, sendAiQuestion, generateAiReportDraft, saveReportDraft, submitReport, viewReport, editReport, saveReportEdit, deleteReport, previewCurrentReport, openKnowledgeUpload, handleKnowledgeFileChange, saveKnowledgeUpload, previewKnowledge, downloadKnowledge, canDeleteKnowledge, deleteKnowledge, changeDashboardPeriod, syncLatestExcel, syncExcelFile, downloadProjectReport, downloadStagingFile, uploadStagingExcel, uploadAndSyncStagingExcel, chooseLocalExcelAndSync, syncLastLocalExcel, money, amountOf, amountPercent, progressTagType, selectSummaryType, clearSummaryType, openOverviewDrilldown, toggleSummaryType, drilldownRows, barWidth, reviewTagType, reviewClass, daysLeftText, openProject, saveProject, deleteProject, openCert, saveCert, deleteCert, openOperatorPatent, saveOperatorPatent, deleteOperatorPatent, loadOperatorPatentFiles, uploadOperatorPatentFile, uploadDisclosureFile, uploadSearchReportFile, uploadOtherPatentFile, deleteOperatorPatentFile, openTrademark, saveTrademark, deleteTrademark, uploadTrademarkEntrust, uploadTrademarkLicense, uploadTrademarkPattern, uploadTrademarkReceipt, uploadTrademarkAcceptance, uploadTrademarkCertificate, uploadTrademarkOther, deleteTrademarkFile, openContract, contractTotalAmount, contractPaidAmount, contractUnpaidAmount, saveContract, deleteContract, loadContractFiles, uploadContractScan, uploadContractOrder, uploadContractInvoice, uploadContractPayment, uploadContractAcceptance, uploadContractOther, deleteContractFile, loadBusinessFiles, uploadProjectApply, uploadProjectSource, uploadProjectManual, uploadProjectDisclosure, uploadProjectSearch, uploadProjectDelivery, uploadProjectAcceptance, uploadProjectOther, deleteProjectFile, uploadPaperDraft, uploadPaperPublication, uploadPaperIndex, uploadPaperOther, deletePaperFile, uploadCertOrder, uploadPaperAcceptance, uploadPaperPublication, uploadPaperIndex, uploadPaperOther, deletePaperFile, uploadCertOrder, uploadCertApply, uploadCertPlan, uploadCertCertificate, uploadCertReview, uploadCertRectification, uploadCertOther, deleteCertFile, openFileUrl, openPaper, savePaper, deletePaper, saveCost, uploadFile, importExcel, openUser, saveUser, toggleUserStatus, deleteUser, resetUserPassword, openRole, saveRole, editRolePermissions, saveRolePermissions }
  },
  template: appTemplate
}

const app = createApp(App)
for (const [key, component] of Object.entries(Icons)) app.component(key, component)
app.use(ElementPlus, { locale: zhCn })
app.mount('#app')
