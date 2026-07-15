import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'

export function useDataBackup({ api, loadReports, authForm, authErrorMsg, authSubmitting }) {
  const dataBackupList = ref([])
  const dataBackupLoading = ref(false)
  const dataBackupKeyword = ref('')
  const dataBackupDateRange = ref(null)
  const dataBackupReason = ref('')
  const dataBackupExpandedRows = reactive({})
  const fullBackupList = ref([])
  const fullBackupExpandedRows = reactive({})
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

  async function loadFullBackups() {
    try {
      const params = dataBackupKeyword.value ? { keyword: dataBackupKeyword.value } : {}
      const res = await api.get('/system/full-backups', { params })
      if (res.data.code === 200) fullBackupList.value = res.data.data || []
    } catch (err) {
      fullBackupList.value = []
      ElMessage.error(err?.response?.data?.message || '加载全量备份记录失败')
    }
  }

  async function createFullBackup() {
    dataBackupLoading.value = true
    try {
      ElMessage.info('正在执行全量备份，请稍候')
      const res = await api.post('/system/full-backups')
      if (res.data.code === 200) {
        ElMessage.success(`全量备份已完成${res.data.data?.backup_no ? `：${res.data.data.backup_no}` : ''}`)
        await loadFullBackups()
      } else ElMessage.error(res.data.message || '全量备份失败')
    } catch (err) {
      ElMessage.error(err?.response?.status === 403 ? '当前账号无系统管理员权限，无法执行全量备份' : err?.response?.data?.message || '全量备份失败')
    } finally {
      dataBackupLoading.value = false
    }
  }

  async function loadFullBackupLogs(row) {
    if (fullBackupExpandedRows[row.id]) return
    try {
      const res = await api.get(`/system/full-backups/${row.id}/logs`)
      if (res.data.code === 200) fullBackupExpandedRows[row.id] = res.data.data || { logText: row.log_text || row.message || '' }
    } catch {
      fullBackupExpandedRows[row.id] = { logText: row.log_text || row.message || '' }
    }
  }

  async function downloadFullBackup(row) {
    const file = row.file_name || `${row.backup_no || 'full-backup'}.zip`
    const url = `/system/full-backups/${row.id}/download`
    const res = await api.get(url, { responseType: 'blob' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(res.data)
    link.download = file
    link.target = '_blank'
    link.rel = 'noopener'
    link.click()
  }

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
      const [res] = await Promise.all([api.get('/system/backups', { params }), loadFullBackups()])
      if (res.data.code === 200) dataBackupList.value = res.data.data || []
    } catch {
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

  return {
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
  }
}
