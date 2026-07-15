import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

export function useSystemAdmin({ api, keyword, token, isDemoToken, isSystemAdmin }) {
  const systemUsers = ref([])
  const systemRoles = ref([])
  const systemPermissions = ref([])
  const systemLoginLogs = ref([])
  const selectedLoginLogIds = ref([])
  const selectedRolePermissions = ref([])
  const userDialog = ref(false)
  const roleDialog = ref(false)
  const permissionDialog = ref(false)
  const userForm = reactive({ id: '', username: '', password: '', realName: '', phone: '', email: '', roleCodes: ['sales_consultant'], status: 'enabled' })
  const roleForm = reactive({ id: '', roleCode: '', roleName: '', roleDesc: '', status: 'enabled' })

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
        inputValidator: value => value && value.length >= 6 ? true : '密码至少6位'
      })
      await api.put(`/system/users/${row.id}/password`, { password: value })
      ElMessage.success('密码已重置')
    } catch {
      // User cancelled.
    }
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

  return {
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
  }
}
