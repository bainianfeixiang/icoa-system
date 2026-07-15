import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

export function useAnnualReview({ api, token, isDemoToken, downloadBlob }) {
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
    const labels = { within60: '60天内', within30: '30天内', within15: '15天内', overdue: '已逾期', handled: '已对接', recert: '再认证', monthFocus: '本月' }
    return labels[annualReviewFilter.value] || ''
  })

  const annualReviewPages = computed(() => {
    const totalPages = Math.ceil(annualReviewTotal.value / annualReviewPageSize.value) || 1
    const pages = []
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) pages.push(i)
    } else {
      pages.push(1)
      if (annualReviewPage.value > 3) pages.push('...')
      for (let i = Math.max(2, annualReviewPage.value - 1); i <= Math.min(totalPages - 1, annualReviewPage.value + 1); i += 1) pages.push(i)
      if (annualReviewPage.value < totalPages - 2) pages.push('...')
      pages.push(totalPages)
    }
    return pages
  })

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
      const color = colors[col]
      if (color === 'green') return { background: '#e8ffea', padding: '2px 6px', borderRadius: '3px' }
      if (color === 'yellow') return { background: '#fff7e8', padding: '2px 6px', borderRadius: '3px' }
      if (color === 'red') return { background: '#ffece8', padding: '2px 6px', borderRadius: '3px' }
    } catch {
      // Ignore bad cell color payloads from imported spreadsheets.
    }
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
      const ids = annualReviewSelected.value.map(row => row.id)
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
      const ids = annualReviewSelected.value.map(row => row.id)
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
      const ids = annualReviewSelected.value.map(row => row.id)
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
      if (!remark) {
        annualReviewRemarkVisible.value = false
        return
      }
      await api.put(`/annual-review/rows/${annualReviewRemarkRow.value.id}/remark`, { remark })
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

  return {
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
  }
}
