import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { createDefaultAnnouncementRows } from '../config/appConstants'
import { defaultAnnouncement, defaultGlobalPopup } from '../domain/defaults'

export function useAnnouncements({
  api,
  token,
  canManageAnnouncements,
  canManageGlobalPopups,
  isDemoToken
}) {
  const announcements = ref(isDemoToken(token.value) ? createDefaultAnnouncementRows() : [])
  const announcementDialog = ref(false)
  const announcementDetailDialog = ref(false)
  const announcementForm = reactive(defaultAnnouncement())
  const selectedAnnouncement = ref(null)
  const publishedAnnouncements = computed(() => announcements.value
    .filter(row => row.status === '已发布')
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || String(b.publishDate || '').localeCompare(String(a.publishDate || ''))))
  const dashboardAnnouncementRows = computed(() => publishedAnnouncements.value.slice(0, 4))

  const globalPopups = ref([])
  const globalPopupDialog = ref(false)
  const globalPopupReceiptDialog = ref(false)
  const globalPopupForm = reactive(defaultGlobalPopup())
  const selectedGlobalPopup = ref(null)
  const globalPopupReceipts = ref([])
  const globalPopupTargets = reactive({ roles: [], departments: [], users: [] })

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
    ElMessage.success(row.status === '已发布' ? '信息已发布' : '信息草稿已保存')
  }

  async function deleteAnnouncement(row) {
    if (isDemoToken(token.value)) {
      ElMessage.warning('演示模式不保存业务数据，请登录后操作')
      return
    } else if (row?.id) {
      await api.delete(`/announcements/${row.id}`)
      await loadAnnouncements()
    }
    ElMessage.success('信息已删除')
  }

  function viewAnnouncement(row) {
    selectedAnnouncement.value = row
    announcementDetailDialog.value = true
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
      ElMessage.warning('本地信息迁移失败，请稍后重新进入发布管理')
    }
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

  return {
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
  }
}
