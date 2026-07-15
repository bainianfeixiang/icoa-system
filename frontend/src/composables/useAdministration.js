import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

export const administrationCategories = [
  { key: 'VEHICLE', label: '用车管理', short: '用车', description: '用车申请、审批派车、出车及还车登记' },
  { key: 'REIMBURSEMENT', label: '报销管理', short: '报销', description: '费用申请、财务审核、付款及归档' },
  { key: 'TRAVEL', label: '差旅管理', short: '差旅', description: '出差申请、行程安排及返程报销' },
  { key: 'SEAL', label: '印章管理', short: '印章', description: '用印申请、外带、归还及文件归档' },
  { key: 'SUPPLIES', label: '办公用品', short: '用品', description: '库存查询、领用申请及出库登记' },
  { key: 'EXPRESS', label: '快递收发', short: '快递', description: '寄件申请、收件登记及签收跟踪' },
  { key: 'VISITOR', label: '访客接待', short: '访客', description: '来访预约、到访登记及接待记录' }
]

const emptyForm = () => ({
  id: '', category: 'VEHICLE', title: '', department: '', expectedDate: '', amount: 0,
  description: '', relatedBizType: '', relatedBizId: '', remark: ''
})

export function useAdministration({ api, isSystemAdmin, hasRole }) {
  const administrationSection = ref('dashboard')
  const administrationKeyword = ref('')
  const administrationStatus = ref('')
  const administrationRows = ref([])
  const administrationSummary = ref({ pending: 0, todayVehicle: 0, reimbursementAmount: 0, completed: 0, total: 0, categoryCounts: [] })
  const administrationLoading = ref(false)
  const administrationDialog = ref(false)
  const administrationDetailDialog = ref(false)
  const administrationSelected = ref(null)
  const administrationForm = reactive(emptyForm())
  const administrationTransitionStatus = ref('行政处理')
  const administrationTransitionRemark = ref('')
  const canManageAdministration = computed(() => isSystemAdmin.value || hasRole('super_admin') || hasRole('operation_manager'))
  const currentAdministrationCategory = computed(() => administrationCategories.find(item => item.key === administrationSection.value) || null)
  const administrationMetrics = computed(() => {
    const summary = administrationSummary.value || {}
    const total = Number(summary.total || 0)
    const completed = Number(summary.completed || 0)
    return {
      pending: Number(summary.pending || 0),
      todayVehicle: Number(summary.todayVehicle || 0),
      reimbursementAmount: Number(summary.reimbursementAmount || 0),
      completedRate: total ? Math.round(completed / total * 1000) / 10 : 0
    }
  })

  const administrationCategoryLabel = key => administrationCategories.find(item => item.key === key)?.label || key || '-'
  const administrationStatusType = status => {
    if (['已完成', '已归档', '已付款', '已领取', '已签收'].includes(status)) return 'success'
    if (['已驳回', '已取消'].includes(status)) return 'danger'
    if (['待审批', '财务审核', '待付款'].includes(status)) return 'warning'
    return 'primary'
  }

  async function loadAdministration() {
    administrationLoading.value = true
    try {
      const params = { keyword: administrationKeyword.value.trim(), status: administrationStatus.value }
      if (currentAdministrationCategory.value) params.category = currentAdministrationCategory.value.key
      const [summaryRes, rowsRes] = await Promise.all([
        api.get('/administration/summary'),
        api.get('/administration/requests', { params })
      ])
      administrationSummary.value = summaryRes.data?.data || administrationSummary.value
      administrationRows.value = rowsRes.data?.data || []
    } catch (error) {
      administrationRows.value = []
      ElMessage.error(error?.response?.data?.message || '行政管理数据加载失败')
    } finally {
      administrationLoading.value = false
    }
  }

  async function selectAdministrationSection(section) {
    administrationSection.value = section
    administrationStatus.value = ''
    await loadAdministration()
  }

  function openAdministrationRequest(category = '', row = null) {
    const normalized = row ? {
      id: row.id,
      category: row.category || category || 'VEHICLE',
      title: row.title || '',
      department: row.department || '',
      expectedDate: row.expected_date || '',
      amount: Number(row.amount || 0),
      description: row.description || '',
      relatedBizType: row.related_biz_type || '',
      relatedBizId: row.related_biz_id || '',
      remark: row.remark || ''
    } : { ...emptyForm(), category: category || currentAdministrationCategory.value?.key || 'VEHICLE' }
    Object.assign(administrationForm, normalized)
    administrationDialog.value = true
  }

  async function saveAdministrationRequest() {
    if (!administrationForm.title.trim()) return ElMessage.warning('请填写申请主题')
    const payload = { ...administrationForm }
    if (administrationForm.id) await api.put(`/administration/requests/${administrationForm.id}`, payload)
    else await api.post('/administration/requests', payload)
    administrationDialog.value = false
    ElMessage.success(administrationForm.id ? '行政申请已更新' : '行政申请已提交')
    await loadAdministration()
  }

  function viewAdministrationRequest(row) {
    administrationSelected.value = row
    administrationTransitionStatus.value = row.status === '待审批' ? '行政处理' : row.status || '行政处理'
    administrationTransitionRemark.value = ''
    administrationDetailDialog.value = true
  }

  async function transitionAdministrationRequest() {
    const row = administrationSelected.value
    if (!row?.id || !canManageAdministration.value) return
    await api.post(`/administration/requests/${row.id}/transition`, {
      status: administrationTransitionStatus.value,
      currentNode: administrationTransitionStatus.value,
      remark: administrationTransitionRemark.value
    })
    administrationDetailDialog.value = false
    ElMessage.success('行政事项状态已更新')
    await loadAdministration()
  }

  async function deleteAdministrationRequest(row) {
    await ElMessageBox.confirm(`确定删除行政申请“${row.title}”吗？`, '删除确认', { type: 'warning' })
    await api.delete(`/administration/requests/${row.id}`)
    ElMessage.success('行政申请已删除')
    await loadAdministration()
  }

  function resetAdministrationFilters() {
    administrationKeyword.value = ''
    administrationStatus.value = ''
    loadAdministration()
  }

  return {
    administrationCategories, administrationSection, administrationKeyword, administrationStatus, administrationRows,
    administrationSummary, administrationLoading, administrationDialog, administrationDetailDialog, administrationSelected,
    administrationForm, administrationTransitionStatus, administrationTransitionRemark, administrationMetrics,
    canManageAdministration, currentAdministrationCategory, administrationCategoryLabel, administrationStatusType,
    loadAdministration, selectAdministrationSection, openAdministrationRequest, saveAdministrationRequest,
    viewAdministrationRequest, transitionAdministrationRequest, deleteAdministrationRequest, resetAdministrationFilters
  }
}
