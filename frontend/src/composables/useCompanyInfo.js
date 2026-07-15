import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

const defaultCompany = () => ({
  id: '', companyName: '', shortName: '', creditCode: '', legalRepresentative: '', registeredCapital: '', establishedDate: '',
  registeredAddress: '', businessAddress: '', contactPhone: '', contactEmail: '', businessScope: '',
  invoiceTitle: '', invoiceTaxNo: '', invoiceAddressPhone: '', invoiceBankAccount: '',
  isDefault: false, status: '正常', remark: ''
})

const defaultLicense = () => ({ licenseType: '营业执照', certificateNo: '', issuer: '', validFrom: '', validTo: '', longTerm: true, status: '有效', remark: '' })
const defaultTemplate = () => ({ templateName: '', templateCategory: '体系认证', versionNo: 'V1.0', effectiveDate: '', status: '启用', description: '' })
const defaultAccount = () => ({ id: '', accountType: '银行账户', accountName: '', accountValue: '', bankName: '', branchName: '', boundPhone: '', boundEmail: '', accountPurpose: '', managerName: '', isDefault: false, status: '启用', remark: '' })

const toCompanyForm = row => ({
  id: row.id || '', companyName: row.company_name || '', shortName: row.short_name || '', creditCode: row.credit_code || '',
  legalRepresentative: row.legal_representative || '', registeredCapital: row.registered_capital || '', establishedDate: row.established_date || '',
  registeredAddress: row.registered_address || '', businessAddress: row.business_address || '', contactPhone: row.contact_phone || '',
  contactEmail: row.contact_email || '', businessScope: row.business_scope || '', invoiceTitle: row.invoice_title || '',
  invoiceTaxNo: row.invoice_tax_no || '', invoiceAddressPhone: row.invoice_address_phone || '', invoiceBankAccount: row.invoice_bank_account || '',
  isDefault: Boolean(row.is_default), status: row.status || '正常', remark: row.remark || ''
})

const toAccountForm = row => ({
  id: row.id || '', accountType: row.account_type || '银行账户', accountName: row.account_name || '', accountValue: '',
  bankName: row.bank_name || '', branchName: row.branch_name || '', boundPhone: row.bound_phone || '', boundEmail: row.bound_email || '',
  accountPurpose: row.account_purpose || '', managerName: row.manager_name || '', isDefault: Boolean(row.is_default),
  status: row.status || '启用', remark: row.remark || ''
})

export function useCompanyInfo({ api, can, token, isDemoToken }) {
  const companyInfoLoading = ref(false)
  const companyKeyword = ref('')
  const companyProfiles = ref([])
  const selectedCompanyId = ref('')
  const companyInfoTab = ref('basic')
  const companyLicenses = ref([])
  const companyTemplates = ref([])
  const companyAccounts = ref([])
  const contractTemplateOptions = ref([])
  const companyDialog = ref(false)
  const companyLicenseDialog = ref(false)
  const companyTemplateDialog = ref(false)
  const companyAccountDialog = ref(false)
  const companyForm = reactive(defaultCompany())
  const companyLicenseForm = reactive(defaultLicense())
  const companyTemplateForm = reactive(defaultTemplate())
  const companyAccountForm = reactive(defaultAccount())

  const selectedCompany = computed(() => companyProfiles.value.find(row => String(row.id) === String(selectedCompanyId.value)) || companyProfiles.value[0] || null)
  const activeCompanyTemplates = computed(() => companyTemplates.value.filter(row => row.status === '启用'))
  const companyInfoSummary = computed(() => ({
    companies: companyProfiles.value.length,
    licenses: companyProfiles.value.reduce((sum, row) => sum + Number(row.license_count || 0), 0),
    templates: companyProfiles.value.reduce((sum, row) => sum + Number(row.template_count || 0), 0),
    alerts: companyProfiles.value.reduce((sum, row) => sum + Number(row.expiring_license_count || 0), 0)
  }))

  async function loadCompanyProfiles(preserveSelection = true) {
    if (isDemoToken(token.value) || !can('companyInfo:view')) return
    companyInfoLoading.value = true
    try {
      const response = await api.get('/company-info/companies', { params: { keyword: companyKeyword.value } })
      companyProfiles.value = response.data?.data || []
      if (!preserveSelection || !companyProfiles.value.some(row => String(row.id) === String(selectedCompanyId.value))) {
        selectedCompanyId.value = companyProfiles.value[0]?.id || ''
      }
      if (selectedCompanyId.value) await loadSelectedCompanyAssets()
    } finally {
      companyInfoLoading.value = false
    }
  }

  async function ensureCompanyInfo() {
    if (!companyProfiles.value.length && can('companyInfo:view')) await loadCompanyProfiles(false)
  }

  async function loadSelectedCompanyAssets() {
    if (!selectedCompanyId.value || !can('companyInfo:view')) {
      companyLicenses.value = []
      companyTemplates.value = []
      companyAccounts.value = []
      return
    }
    const id = selectedCompanyId.value
    const [licenses, templates, accounts] = await Promise.all([
      api.get(`/company-info/companies/${id}/licenses`),
      api.get(`/company-info/companies/${id}/templates`),
      api.get(`/company-info/companies/${id}/accounts`)
    ])
    companyLicenses.value = licenses.data?.data || []
    companyTemplates.value = templates.data?.data || []
    companyAccounts.value = accounts.data?.data || []
  }

  async function loadContractTemplateOptions(companyId) {
    if (!companyId || !can('companyInfo:view')) { contractTemplateOptions.value = []; return }
    const response = await api.get(`/company-info/companies/${companyId}/templates`)
    contractTemplateOptions.value = (response.data?.data || []).filter(row => row.status === '启用')
  }

  async function selectCompany(row) {
    selectedCompanyId.value = row?.id || ''
    await loadSelectedCompanyAssets()
  }

  function openCompany(row = null) {
    Object.assign(companyForm, defaultCompany(), row ? toCompanyForm(row) : {})
    companyDialog.value = true
  }

  async function saveCompany() {
    if (!companyForm.companyName.trim()) { ElMessage.warning('请填写公司全称'); return }
    if (companyForm.id) await api.put(`/company-info/companies/${companyForm.id}`, companyForm)
    else await api.post('/company-info/companies', companyForm)
    companyDialog.value = false
    ElMessage.success('公司档案已保存')
    await loadCompanyProfiles(false)
  }

  async function deleteCompany(row) {
    await ElMessageBox.confirm(`确定删除公司档案“${row.company_name}”吗？`, '删除确认', { type: 'warning' })
    await api.delete(`/company-info/companies/${row.id}`)
    ElMessage.success('公司档案已删除')
    await loadCompanyProfiles(false)
  }

  function openCompanyLicense() {
    if (!selectedCompany.value) { ElMessage.warning('请先新增公司'); return }
    Object.assign(companyLicenseForm, defaultLicense())
    companyLicenseDialog.value = true
  }

  async function uploadCompanyLicense(option) {
    const form = new FormData()
    form.append('file', option.file)
    Object.entries(companyLicenseForm).forEach(([key, value]) => form.append(key, value ?? ''))
    await api.post(`/company-info/companies/${selectedCompanyId.value}/licenses`, form)
    companyLicenseDialog.value = false
    ElMessage.success('证照资料已上传')
    await loadCompanyProfiles()
  }

  async function deleteCompanyLicense(row) {
    await ElMessageBox.confirm(`确定删除“${row.license_type}”吗？`, '删除确认', { type: 'warning' })
    await api.delete(`/company-info/licenses/${row.id}`)
    await loadCompanyProfiles()
  }

  function openCompanyTemplate() {
    if (!selectedCompany.value) { ElMessage.warning('请先新增公司'); return }
    Object.assign(companyTemplateForm, defaultTemplate())
    companyTemplateDialog.value = true
  }

  async function uploadCompanyTemplate(option) {
    const form = new FormData()
    form.append('file', option.file)
    Object.entries(companyTemplateForm).forEach(([key, value]) => form.append(key, value ?? ''))
    await api.post(`/company-info/companies/${selectedCompanyId.value}/templates`, form)
    companyTemplateDialog.value = false
    ElMessage.success('合同模板已上传')
    await loadCompanyProfiles()
  }

  async function toggleCompanyTemplate(row) {
    const status = row.status === '启用' ? '停用' : '启用'
    await api.put(`/company-info/templates/${row.id}/status`, { status })
    await loadSelectedCompanyAssets()
  }

  async function deleteCompanyTemplate(row) {
    await ElMessageBox.confirm(`确定删除或停用模板“${row.template_name}”吗？`, '操作确认', { type: 'warning' })
    await api.delete(`/company-info/templates/${row.id}`)
    await loadCompanyProfiles()
  }

  function openCompanyAccount(row = null) {
    if (!selectedCompany.value) { ElMessage.warning('请先新增公司'); return }
    Object.assign(companyAccountForm, defaultAccount(), row ? toAccountForm(row) : {})
    companyAccountDialog.value = true
  }

  async function saveCompanyAccount() {
    if (!companyAccountForm.accountName.trim()) { ElMessage.warning('请填写账号名称'); return }
    if (companyAccountForm.id) await api.put(`/company-info/accounts/${companyAccountForm.id}`, companyAccountForm)
    else await api.post(`/company-info/companies/${selectedCompanyId.value}/accounts`, companyAccountForm)
    companyAccountDialog.value = false
    ElMessage.success('账号信息已保存')
    await loadCompanyProfiles()
  }

  async function revealCompanyAccount(row) {
    const response = await api.get(`/company-info/accounts/${row.id}/reveal`)
    row.account_value_masked = response.data?.data?.accountValue || '-'
    row.revealed = true
    ElMessage.success('完整账号已显示，本次查看已记录')
  }

  async function deleteCompanyAccount(row) {
    await ElMessageBox.confirm(`确定删除账号“${row.account_name}”吗？`, '删除确认', { type: 'warning' })
    await api.delete(`/company-info/accounts/${row.id}`)
    await loadCompanyProfiles()
  }

  async function downloadCompanyFile(row) {
    const response = await api.get(row.download_url, { responseType: 'blob' })
    const href = URL.createObjectURL(response.data)
    const anchor = document.createElement('a')
    anchor.href = href
    anchor.download = row.file_name || '公司资料'
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(href)
  }

  return {
    companyInfoLoading, companyKeyword, companyProfiles, selectedCompanyId, selectedCompany, companyInfoTab,
    companyLicenses, companyTemplates, activeCompanyTemplates, companyAccounts, contractTemplateOptions, companyInfoSummary,
    companyDialog, companyLicenseDialog, companyTemplateDialog, companyAccountDialog,
    companyForm, companyLicenseForm, companyTemplateForm, companyAccountForm,
    loadCompanyProfiles, ensureCompanyInfo, loadSelectedCompanyAssets, loadContractTemplateOptions, selectCompany, openCompany, saveCompany, deleteCompany,
    openCompanyLicense, uploadCompanyLicense, deleteCompanyLicense,
    openCompanyTemplate, uploadCompanyTemplate, toggleCompanyTemplate, deleteCompanyTemplate,
    openCompanyAccount, saveCompanyAccount, revealCompanyAccount, deleteCompanyAccount, downloadCompanyFile
  }
}
