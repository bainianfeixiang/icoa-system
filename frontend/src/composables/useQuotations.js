import { computed, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'

const today = () => new Date().toISOString().slice(0, 10)
const defaultItem = () => ({ itemName: '', specification: '', quantity: 1, unitName: '项', unitPrice: 0, taxRate: 0.06 })
const defaultForm = () => ({
  id: '', quoteNo: '', opportunityId: '', companyId: '', companyName: '', customerName: '', contactName: '',
  quoteDate: today(), validDays: 30, paymentTerms: '合同签订后一次性支付', serviceCycle: '合同生效后30个工作日内',
  notes: '', status: '草稿', invoiceType: '专票', sealId: '', sealName: '', sealPositionX: 78, sealPositionY: 82, versionNo: 1, rejectReason: '', formalFilePath: '', formalFileHash: '', items: [defaultItem()]
})

const defaultQuotationCompany = () => ({
  id: '', companyName: '', shortName: '', creditCode: '', invoiceTitle: '', invoiceTaxNo: '',
  invoiceAddressPhone: '', invoiceBankAccount: '', isDefault: false, status: '\u6b63\u5e38'
})

const number = value => Number(value || 0)
const mapItem = row => ({
  itemName: row.item_name || '', specification: row.specification || '', quantity: number(row.quantity) || 1,
  unitName: row.unit_name || '项', unitPrice: number(row.unit_price), taxRate: number(row.tax_rate)
})

export function useQuotations({ api, can, token, isDemoToken }) {
  const quotationLoading = ref(false)
  const quotationKeyword = ref('')
  const quotationStatus = ref('全部')
  const quotations = ref([])
  const quotationDialog = ref(false)
  const quotationPreviewDialog = ref(false)
  const quotationForm = reactive(defaultForm())
  const quotationOpportunityOptions = ref([])
  const quotationOpportunityLoading = ref(false)
  const quotationSaving = ref(false)
  const quotationSeals = ref([])
  const quotationSealPreviewUrl = ref('')
  const quotationSealUploadName = ref('')
  const quotationSealPositioning = ref(true)
  const quotationCompanies = ref([])
  const quotationCompanyDialog = ref(false)
  const quotationCompanySaving = ref(false)
  const quotationWorkflowLoading = ref('')
  const quotationAuditDialog = ref(false)
  const quotationAudits = ref([])
  const quotationCompanyForm = reactive(defaultQuotationCompany())
  const canManageQuotationCompanies = computed(() => can('quotations:company'))
  const canApproveQuotation = computed(() => can('quotations:approve'))
  const selectedQuotationCompany = computed(() => quotationCompanies.value.find(item => String(item.id) === String(quotationForm.companyId)) || null)
  const selectedQuotationOpportunity = computed(() => quotationOpportunityOptions.value.find(item => String(item.id) === String(quotationForm.opportunityId)) || null)
  const quotationOpportunityReferenceAmount = computed(() => number(selectedQuotationOpportunity.value?.confirmedInitialAuditPrice || selectedQuotationOpportunity.value?.finalQuote || selectedQuotationOpportunity.value?.initialAuditQuote || selectedQuotationOpportunity.value?.amount))

  let quotationOpportunityTimer = null
  let quotationOpportunityRequest = 0
  let quotationFormSnapshot = ''
  let lastOpportunityAutofill = { customerName: '', contactName: '', itemName: '' }

  const quotationItems = computed(() => quotationForm.items || [])
  const quotationSubtotal = computed(() => quotationItems.value.reduce((sum, item) => sum + number(item.quantity) * number(item.unitPrice), 0))
  const quotationTax = computed(() => quotationItems.value.reduce((sum, item) => sum + number(item.quantity) * number(item.unitPrice) * number(item.taxRate), 0))
  const quotationTotal = computed(() => quotationSubtotal.value + quotationTax.value)
  const quotationStats = computed(() => ({
    total: quotations.value.length,
    draft: quotations.value.filter(row => row.status === '草稿').length,
    pending: quotations.value.filter(row => row.status === '待审批').length,
    accepted: quotations.value.filter(row => row.status === '客户已接受').length,
    amount: quotations.value.reduce((sum, row) => sum + number(row.total_amount), 0)
  }))

  async function loadQuotations() {
    if (isDemoToken(token.value) || !can('quotations:view')) return
    quotationLoading.value = true
    try {
      const response = await api.get('/quotations', { params: { keyword: quotationKeyword.value, status: quotationStatus.value } })
      quotations.value = response.data?.data || []
    } catch (error) {
      ElMessage.error(error?.response?.data?.message || error?.message || '报价单加载失败')
    } finally {
      quotationLoading.value = false
    }
  }

  async function loadQuotationCompanies() {
    if (isDemoToken(token.value) || !can('quotations:view')) return
    const response = await api.get('/quotations/companies')
    quotationCompanies.value = response.data?.data || []
  }

  async function prepareQuotationOptions() {
    if (!quotationCompanies.value.length) await loadQuotationCompanies()
  }

  async function loadSelectedQuotationOpportunity(id) {
    if (!id) return
    const response = await api.get('/opportunities/options', { params: { selectedId: id } })
    quotationOpportunityOptions.value = response.data?.data || []
  }

  function searchQuotationOpportunities(keyword) {
    clearTimeout(quotationOpportunityTimer)
    const term = String(keyword || '').trim()
    const selected = selectedQuotationOpportunity.value
    const requestId = ++quotationOpportunityRequest
    if (!term) {
      quotationOpportunityLoading.value = false
      quotationOpportunityOptions.value = selected ? [selected] : []
      return
    }
    quotationOpportunityLoading.value = true
    quotationOpportunityTimer = setTimeout(async () => {
      try {
        const response = await api.get('/opportunities/options', { params: { keyword: term, limit: 30 } })
        if (requestId !== quotationOpportunityRequest) return
        const rows = response.data?.data || []
        if (selected && !rows.some(item => String(item.id) === String(selected.id))) rows.unshift(selected)
        quotationOpportunityOptions.value = rows
      } catch (error) {
        if (requestId === quotationOpportunityRequest) ElMessage.error(error?.response?.data?.message || error?.message || '商机搜索失败')
      } finally {
        if (requestId === quotationOpportunityRequest) quotationOpportunityLoading.value = false
      }
    }, 300)
  }

  async function openQuotation(row = null) {
    await prepareQuotationOptions()
    Object.assign(quotationForm, defaultForm())
    quotationOpportunityOptions.value = []
    lastOpportunityAutofill = { customerName: '', contactName: '', itemName: '' }
    if (row?.id) {
      const response = await api.get(`/quotations/${row.id}`)
      const data = response.data?.data || {}
      Object.assign(quotationForm, {
        id: data.id, quoteNo: data.quote_no || '', opportunityId: data.opportunity_id || '', companyId: data.company_id || '',
        companyName: data.company_name || '', customerName: data.customer_name || '', contactName: data.contact_name || '',
        quoteDate: data.quote_date || today(), validDays: number(data.valid_days) || 30, paymentTerms: data.payment_terms || '',
        serviceCycle: data.service_cycle || '', notes: data.notes || '', status: data.status || '草稿',
        invoiceType: data.invoice_type || (data.status === '草稿' ? '专票' : '未指定'),
        sealId: data.seal_id || '', sealName: data.seal_name || '', sealPositionX: number(data.seal_position_x) || 78,
        sealPositionY: number(data.seal_position_y) || 82, versionNo: number(data.version_no) || 1,
        rejectReason: data.reject_reason || '', formalFilePath: data.formal_file_path || '', formalFileHash: data.formal_file_hash || '',
        items: (data.items || []).map(mapItem)
      })
      if (!quotationForm.items.length) quotationForm.items = [defaultItem()]
      await loadSelectedQuotationOpportunity(quotationForm.opportunityId)
      lastOpportunityAutofill = { customerName: quotationForm.customerName, contactName: quotationForm.contactName, itemName: '' }
    } else {
      const company = quotationCompanies.value.find(item => item.is_default && item.status === '\u6b63\u5e38') || quotationCompanies.value.find(item => item.status === '\u6b63\u5e38')
      if (company) {
        quotationForm.companyId = company.id
        quotationForm.companyName = company.company_name
      }
    }
    await loadQuotationSeals(quotationForm.companyId)
    quotationSealPositioning.value = quotationForm.status === '草稿'
    quotationFormSnapshot = JSON.stringify(quotationPayload())
    quotationDialog.value = true
  }

  function addQuotationItem() { quotationForm.items.push(defaultItem()) }
  function removeQuotationItem(index) {
    if (quotationForm.items.length === 1) { ElMessage.warning('至少保留一个报价项目'); return }
    quotationForm.items.splice(index, 1)
  }

  function onQuotationOpportunityChange(id) {
    const row = quotationOpportunityOptions.value.find(item => String(item.id) === String(id))
    if (!row) {
      if (quotationForm.customerName === lastOpportunityAutofill.customerName) quotationForm.customerName = ''
      if (quotationForm.contactName === lastOpportunityAutofill.contactName) quotationForm.contactName = ''
      if (quotationForm.items[0]?.itemName === lastOpportunityAutofill.itemName) quotationForm.items[0].itemName = ''
      lastOpportunityAutofill = { customerName: '', contactName: '', itemName: '' }
      return
    }
    const itemName = row.title || row.type || '咨询服务'
    quotationForm.customerName = row.customer || ''
    quotationForm.contactName = row.contact || ''
    if (!quotationForm.items[0]?.itemName || quotationForm.items[0].itemName === lastOpportunityAutofill.itemName) quotationForm.items[0].itemName = itemName
    lastOpportunityAutofill = { customerName: quotationForm.customerName, contactName: quotationForm.contactName, itemName }
  }

  function cleanupQuotationDialog() {
    clearTimeout(quotationOpportunityTimer)
    revokeSealPreview()
  }

  async function confirmCloseQuotation(done) {
    if (quotationForm.status === '草稿' && quotationFormSnapshot && JSON.stringify(quotationPayload()) !== quotationFormSnapshot) {
      try { await ElMessageBox.confirm('当前报价单有未保存修改，确定关闭吗？', '放弃修改', { type: 'warning' }) }
      catch { return }
    }
    cleanupQuotationDialog()
    done()
  }

  async function requestCloseQuotation() {
    await confirmCloseQuotation(() => { quotationDialog.value = false })
  }

  async function onQuotationCompanyChange(id) {
    const row = quotationCompanies.value.find(item => String(item.id) === String(id))
    quotationForm.companyName = row?.company_name || ''
    quotationForm.sealId = ''
    quotationForm.sealName = ''
    await loadQuotationSeals(id)
  }

  function mapQuotationCompany(row = {}) {
    return {
      id: row.id || '', companyName: row.company_name || '', shortName: row.short_name || '',
      creditCode: row.credit_code || '', invoiceTitle: row.invoice_title || row.company_name || '',
      invoiceTaxNo: row.invoice_tax_no || '', invoiceAddressPhone: row.invoice_address_phone || '',
      invoiceBankAccount: row.invoice_bank_account || '', isDefault: Boolean(row.is_default),
      status: row.status || '\u6b63\u5e38'
    }
  }

  async function openQuotationCompany(row = null) {
    if (!canManageQuotationCompanies.value) { ElMessage.warning('\u65e0\u6743\u7ef4\u62a4\u62a5\u4ef7\u516c\u53f8'); return }
    Object.assign(quotationCompanyForm, defaultQuotationCompany())
    if (row?.id) {
      const response = await api.get('/quotations/companies/' + row.id)
      Object.assign(quotationCompanyForm, mapQuotationCompany(response.data?.data || row))
    }
    quotationCompanyDialog.value = true
  }

  async function saveQuotationCompany() {
    if (!quotationCompanyForm.companyName.trim()) { ElMessage.warning('\u8bf7\u586b\u5199\u516c\u53f8\u5168\u79f0'); return }
    quotationCompanySaving.value = true
    try {
      let id = quotationCompanyForm.id
      if (id) await api.put('/quotations/companies/' + id, quotationCompanyForm)
      else {
        const response = await api.post('/quotations/companies', quotationCompanyForm)
        id = response.data?.data?.id
      }
      await loadQuotationCompanies()
      if (id) { quotationForm.companyId = id; await onQuotationCompanyChange(id) }
      quotationCompanyDialog.value = false
      ElMessage.success('\u62a5\u4ef7\u516c\u53f8\u5df2\u4fdd\u5b58')
    } catch (error) {
      ElMessage.error(error?.response?.data?.message || error?.message || '\u62a5\u4ef7\u516c\u53f8\u4fdd\u5b58\u5931\u8d25')
    } finally { quotationCompanySaving.value = false }
  }
  function revokeSealPreview() {
    if (quotationSealPreviewUrl.value) URL.revokeObjectURL(quotationSealPreviewUrl.value)
    quotationSealPreviewUrl.value = ''
  }

  async function loadQuotationSeals(companyId) {
    quotationSeals.value = []
    revokeSealPreview()
    if (!companyId) return
    const response = await api.get('/quotations/seals', { params: { companyId } })
    quotationSeals.value = response.data?.data || []
    if (!quotationForm.sealId && quotationSeals.value.length) {
      const selected = quotationSeals.value.find(item => item.is_default) || quotationSeals.value[0]
      quotationForm.sealId = selected.id
      quotationForm.sealName = selected.seal_name
    }
    await loadQuotationSealPreview(quotationForm.sealId)
  }

  async function selectQuotationSeal(id) {
    const selected = quotationSeals.value.find(item => String(item.id) === String(id))
    quotationForm.sealName = selected?.seal_name || ''
    await loadQuotationSealPreview(id)
  }

  async function loadQuotationSealPreview(id) {
    revokeSealPreview()
    if (!id) return
    const response = await api.get(`/quotations/seals/${id}/content`, { responseType: 'blob' })
    quotationSealPreviewUrl.value = URL.createObjectURL(response.data)
  }

  async function replaceQuotationSeal(option) {
    if (!quotationForm.companyId) { ElMessage.warning('请先选择报价公司'); return }
    const sealName = quotationSealUploadName.value.trim() || `${quotationForm.companyName}电子印章`
    const form = new FormData()
    form.append('companyId', quotationForm.companyId)
    form.append('sealName', sealName)
    form.append('isDefault', 'false')
    form.append('file', option.file)
    const response = await api.post('/quotations/seals', form)
    const id = response.data?.data?.id
    quotationSealUploadName.value = ''
    await loadQuotationSeals(quotationForm.companyId)
    if (id) {
      quotationForm.sealId = id
      await selectQuotationSeal(id)
    }
    ElMessage.success('电子印章已替换并用于当前报价单')
  }

  let quotationSealDrag = null
  function updateQuotationSealPosition(event) {
    if (!quotationSealDrag) return
    const { paper, target } = quotationSealDrag
    const rect = paper.getBoundingClientRect()
    const halfX = target.offsetWidth / 2 / rect.width * 100
    const halfY = target.offsetHeight / 2 / rect.height * 100
    quotationForm.sealPositionX = Math.round(Math.max(Math.max(8, halfX), Math.min(Math.min(92, 100 - halfX), (event.clientX - rect.left) / rect.width * 100)) * 1000) / 1000
    quotationForm.sealPositionY = Math.round(Math.max(Math.max(8, halfY), Math.min(Math.min(92, 100 - halfY), (event.clientY - rect.top) / rect.height * 100)) * 1000) / 1000
  }

  function startQuotationSealDrag(event) {
    if (quotationForm.status !== '草稿' || !quotationSealPositioning.value) return
    const target = event.currentTarget
    const paper = target.closest('.quotation-paper')
    if (!paper) return
    quotationSealDrag = { pointerId: event.pointerId, paper, target }
    target.setPointerCapture(event.pointerId)
    target.classList.add('dragging')
    updateQuotationSealPosition(event)
  }

  function moveQuotationSealDrag(event) {
    if (quotationSealDrag?.pointerId === event.pointerId) updateQuotationSealPosition(event)
  }

  function endQuotationSealDrag(event) {
    if (quotationSealDrag?.pointerId !== event.pointerId) return
    quotationSealDrag.target.classList.remove('dragging')
    if (quotationSealDrag.target.hasPointerCapture(event.pointerId)) quotationSealDrag.target.releasePointerCapture(event.pointerId)
    quotationSealDrag = null
  }

  function resetQuotationSealPosition() {
    quotationForm.sealPositionX = 78
    quotationForm.sealPositionY = 82
    ElMessage.success('电子印章已恢复默认位置')
  }

  function toggleQuotationSealPositioning() {
    if (quotationForm.status !== '草稿') return
    quotationSealPositioning.value = !quotationSealPositioning.value
  }

  function quotationPayload() {
    return {
      ...quotationForm,
      items: quotationForm.items.map(item => ({ ...item, quantity: number(item.quantity), unitPrice: number(item.unitPrice), taxRate: number(item.taxRate) }))
    }
  }

  async function saveQuotation(submit = false) {
    if (quotationSaving.value) return
    if (!quotationForm.opportunityId) { ElMessage.warning('请选择关联商机'); return }
    if (!quotationForm.companyId) { ElMessage.warning('请选择报价公司'); return }
    if (!['专票', '普票'].includes(quotationForm.invoiceType)) { ElMessage.warning('请选择发票类型'); return }
    if (!String(quotationForm.customerName || '').trim()) { ElMessage.warning('请填写客户名称'); return }
    if (!quotationForm.quoteDate) { ElMessage.warning('请选择报价日期'); return }
    if (!quotationForm.items.length || quotationForm.items.some(item => !String(item.itemName || '').trim())) { ElMessage.warning('请完善报价项目'); return }
    if (quotationForm.items.some(item => number(item.quantity) <= 0)) { ElMessage.warning('报价项目数量必须大于0'); return }
    if (submit && !quotationForm.sealId) { ElMessage.warning('提交前请选择电子印章'); return }
    if (submit && quotationTotal.value <= 0) { ElMessage.warning('提交前报价总金额必须大于0'); return }
    if (submit && !String(quotationForm.paymentTerms || '').trim()) { ElMessage.warning('提交前请填写付款方式'); return }
    if (submit && !String(quotationForm.serviceCycle || '').trim()) { ElMessage.warning('提交前请填写服务周期'); return }

    quotationSaving.value = true
    try {
      let id = quotationForm.id
      if (id) await api.put(`/quotations/${id}`, quotationPayload())
      else {
        const response = await api.post('/quotations', quotationPayload())
        id = response.data?.data?.id
        if (!id) throw new Error('报价草稿保存失败')
        quotationForm.id = id
        quotationForm.quoteNo = response.data?.data?.quoteNo || quotationForm.quoteNo
      }
      quotationFormSnapshot = JSON.stringify(quotationPayload())
      if (submit) {
        await api.post(`/quotations/${id}/submit`)
        ElMessage.success('报价单已提交审批')
      } else ElMessage.success('报价草稿已保存')
      quotationDialog.value = false
      quotationPreviewDialog.value = false
      cleanupQuotationDialog()
      await loadQuotations()
    } catch (error) {
      ElMessage.error(error?.response?.data?.message || error?.message || (submit ? '报价单提交失败' : '报价草稿保存失败'))
    } finally {
      quotationSaving.value = false
    }
  }

  async function deleteQuotation(row) {
    await ElMessageBox.confirm(`确定删除报价草稿“${row.quote_no}”吗？`, '删除确认', { type: 'warning' })
    await api.delete(`/quotations/${row.id}`)
    ElMessage.success('报价草稿已删除')
    await loadQuotations()
  }

  async function runQuotationWorkflow(row, action, request, successMessage) {
    const key = String(row.id) + '-' + action
    quotationWorkflowLoading.value = key
    try {
      const response = await request()
      if (successMessage) ElMessage.success(successMessage)
      await loadQuotations()
      return response?.data?.data
    } catch (error) {
      ElMessage.error(error?.response?.data?.message || error?.message || '报价流程操作失败')
      throw error
    } finally {
      quotationWorkflowLoading.value = ''
    }
  }

  async function approveQuotation(row) {
    await ElMessageBox.confirm('审批通过后将生成锁定的正式 PDF，确定继续吗？', '审批报价单', { type: 'warning' })
    await runQuotationWorkflow(row, 'approve', () => api.post('/quotations/' + row.id + '/approve'), '审批通过，正式 PDF 已生成')
  }

  async function rejectQuotation(row) {
    const { value } = await ElMessageBox.prompt('请填写需要修改的具体原因', '驳回报价单', {
      confirmButtonText: '确认驳回', cancelButtonText: '取消', inputType: 'textarea',
      inputValidator: value => Boolean(String(value || '').trim()) || '驳回原因不能为空'
    })
    await runQuotationWorkflow(row, 'reject', () => api.post('/quotations/' + row.id + '/reject', { reason: String(value).trim() }), '报价单已驳回')
  }

  async function copyQuotationVersion(row) {
    await ElMessageBox.confirm('将以当前内容复制一个可编辑的新版本，原版本保持不变。', '新建版本', { type: 'info' })
    const data = await runQuotationWorkflow(row, 'copy', () => api.post('/quotations/' + row.id + '/copy'), '新版本草稿已创建')
    if (data?.id) await openQuotation({ id: data.id })
  }

  async function markQuotationSent(row) {
    await ElMessageBox.confirm('确认正式报价文件已经发送给客户？', '标记已发送', { type: 'info' })
    await runQuotationWorkflow(row, 'sent', () => api.post('/quotations/' + row.id + '/mark-sent'), '已标记发送客户')
  }

  async function acceptQuotation(row) {
    await ElMessageBox.confirm('确认客户已接受该报价？', '客户接受确认', { type: 'success' })
    await runQuotationWorkflow(row, 'accept', () => api.post('/quotations/' + row.id + '/accept'), '已记录客户接受')
  }

  async function voidQuotation(row) {
    const { value } = await ElMessageBox.prompt('请填写作废原因；作废后正式文件仍保留供审计。', '作废报价单', {
      confirmButtonText: '确认作废', cancelButtonText: '取消', inputType: 'textarea',
      inputValidator: value => Boolean(String(value || '').trim()) || '作废原因不能为空'
    })
    await runQuotationWorkflow(row, 'void', () => api.post('/quotations/' + row.id + '/void', { reason: String(value).trim() }), '报价单已作废')
  }

  async function downloadFormalQuotation(row) {
    quotationWorkflowLoading.value = String(row.id) + '-download'
    try {
      const response = await api.get('/quotations/' + row.id + '/formal', { responseType: 'blob' })
      const url = URL.createObjectURL(response.data)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = (row.quote_no || 'quotation') + '-V' + (row.version_no || 1) + '.pdf'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      ElMessage.error(error?.response?.data?.message || error?.message || '正式 PDF 下载失败')
    } finally {
      quotationWorkflowLoading.value = ''
    }
  }

  async function openQuotationAudits(row) {
    quotationWorkflowLoading.value = String(row.id) + '-audit'
    try {
      const response = await api.get('/quotations/' + row.id + '/audits')
      quotationAudits.value = response.data?.data || []
      quotationAuditDialog.value = true
    } catch (error) {
      ElMessage.error(error?.response?.data?.message || error?.message || '操作记录加载失败')
    } finally {
      quotationWorkflowLoading.value = ''
    }
  }

  function quotationAuditActionLabel(action) {
    return ({ CREATE: '创建', UPDATE: '更新', SUBMIT: '提交审批', APPROVE: '审批通过', REJECT: '审批驳回',
      COPY_SOURCE: '复制来源', COPY_VERSION: '创建版本', MARK_SENT: '标记发送', ACCEPT: '客户接受', VOID: '作废' })[action] || action || '-'
  }

  function previewQuotation() { quotationPreviewDialog.value = true }
  function quotationStatusType(status) {
    return ({ 草稿: 'info', 待审批: 'warning', 已驳回: 'danger', 已通过: 'success', 已发送: 'primary', 客户已接受: 'success', 已作废: 'danger' })[status] || 'info'
  }

  return {
    quotationLoading, quotationKeyword, quotationStatus, quotations, quotationDialog, quotationPreviewDialog, quotationForm,
    quotationOpportunityOptions, quotationOpportunityLoading, quotationOpportunityReferenceAmount, quotationSaving,
    quotationSeals, quotationSealPreviewUrl, quotationSealUploadName, quotationSealPositioning, quotationCompanies, quotationCompanyDialog,
    quotationCompanySaving, quotationWorkflowLoading, quotationAuditDialog, quotationAudits, quotationCompanyForm,
    canManageQuotationCompanies, canApproveQuotation, selectedQuotationCompany, selectedQuotationOpportunity, quotationItems, quotationSubtotal, quotationTax,
    quotationTotal, quotationStats, loadQuotations, openQuotation, addQuotationItem, removeQuotationItem,
    searchQuotationOpportunities, onQuotationOpportunityChange, onQuotationCompanyChange, loadQuotationCompanies, openQuotationCompany, saveQuotationCompany,
    confirmCloseQuotation, requestCloseQuotation,
    loadQuotationSeals, selectQuotationSeal, replaceQuotationSeal, startQuotationSealDrag, moveQuotationSealDrag,
    endQuotationSealDrag, resetQuotationSealPosition, toggleQuotationSealPositioning,
    saveQuotation, deleteQuotation, approveQuotation, rejectQuotation, copyQuotationVersion, markQuotationSent,
    acceptQuotation, voidQuotation, downloadFormalQuotation, openQuotationAudits, quotationAuditActionLabel, previewQuotation, quotationStatusType
  }
}
