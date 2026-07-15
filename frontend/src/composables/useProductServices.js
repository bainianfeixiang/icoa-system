import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'

export function useProductServices({ api, isSystemAdmin, hasRole }) {
  const productServiceKeyword = ref('')
  const suppliers = ref([])
  const productServiceItems = ref([])
  const productServiceLoading = ref(false)
  const supplierDialog = ref(false)
  const productServiceDialog = ref(false)
  const supplierForm = reactive({ id: '', supplierName: '', contactName: '', contactPhone: '', supplierType: '综合供应商', status: '合作中', remark: '' })
  const productServiceForm = reactive({ id: '', itemName: '', itemType: '服务', supplierId: '', supplierName: '', specContent: '', unit: '', referencePrice: 0, status: '启用', remark: '' })
  const supplierSummary = computed(() => ({
    total: suppliers.value.length,
    active: suppliers.value.filter(row => row.status === '合作中').length
  }))
  const productServiceSummary = computed(() => ({
    total: productServiceItems.value.length,
    active: productServiceItems.value.filter(row => row.status === '启用').length
  }))
  const canMaintainProductServices = computed(() => isSystemAdmin.value || hasRole('super_admin') || hasRole('business_admin') || hasRole('operation_manager'))

  const loadProductServices = async () => {
    productServiceLoading.value = true
    try {
      const keyword = productServiceKeyword.value.trim()
      const [supplierRes, itemRes] = await Promise.all([
        api.get('/product-services/suppliers', { params: { keyword } }),
        api.get('/product-services/items', { params: { keyword } })
      ])
      suppliers.value = supplierRes.data?.data || []
      productServiceItems.value = itemRes.data?.data || []
    } catch (error) {
      suppliers.value = []
      productServiceItems.value = []
      ElMessage.error(error?.response?.data?.message || '外采管理数据加载失败')
    } finally {
      productServiceLoading.value = false
    }
  }

  const resetSupplierForm = row => Object.assign(supplierForm, row ? {
    id: row.id,
    supplierName: row.supplier_name || '',
    contactName: row.contact_name || '',
    contactPhone: row.contact_phone || '',
    supplierType: row.supplier_type || '综合供应商',
    status: row.status || '合作中',
    remark: row.remark || ''
  } : { id: '', supplierName: '', contactName: '', contactPhone: '', supplierType: '综合供应商', status: '合作中', remark: '' })
  const openSupplier = row => { resetSupplierForm(row); supplierDialog.value = true }
  const saveSupplier = async () => {
    if (!canMaintainProductServices.value) return ElMessage.warning('当前账号无权维护供应商')
    if (!supplierForm.supplierName.trim()) return ElMessage.warning('请填写供应商名称')
    const payload = { ...supplierForm }
    if (supplierForm.id) await api.put(`/product-services/suppliers/${supplierForm.id}`, payload)
    else await api.post('/product-services/suppliers', payload)
    supplierDialog.value = false
    ElMessage.success('供应商已保存')
    await loadProductServices()
  }
  const deleteSupplier = async row => {
    if (!canMaintainProductServices.value) return ElMessage.warning('当前账号无权停用供应商')
    await api.delete(`/product-services/suppliers/${row.id}`)
    ElMessage.success('供应商已停用')
    await loadProductServices()
  }

  const resetProductServiceForm = row => Object.assign(productServiceForm, row ? {
    id: row.id,
    itemName: row.item_name || '',
    itemType: row.item_type || '服务',
    supplierId: row.supplier_id || '',
    supplierName: row.supplier_name || row.supplier_display_name || '',
    specContent: row.spec_content || '',
    unit: row.unit || '',
    referencePrice: Number(row.reference_price || 0),
    status: row.status || '启用',
    remark: row.remark || ''
  } : { id: '', itemName: '', itemType: '服务', supplierId: '', supplierName: '', specContent: '', unit: '', referencePrice: 0, status: '启用', remark: '' })
  const openProductServiceItem = row => { resetProductServiceForm(row); productServiceDialog.value = true }
  const saveProductServiceItem = async () => {
    if (!canMaintainProductServices.value) return ElMessage.warning('当前账号无权维护外采产品服务')
    if (!productServiceForm.itemName.trim()) return ElMessage.warning('请填写产品或服务名称')
    const payload = { ...productServiceForm }
    if (productServiceForm.id) await api.put(`/product-services/items/${productServiceForm.id}`, payload)
    else await api.post('/product-services/items', payload)
    productServiceDialog.value = false
    ElMessage.success('外采产品服务已保存')
    await loadProductServices()
  }
  const deleteProductServiceItem = async row => {
    if (!canMaintainProductServices.value) return ElMessage.warning('当前账号无权停用外采产品服务')
    await api.delete(`/product-services/items/${row.id}`)
    ElMessage.success('外采产品服务已停用')
    await loadProductServices()
  }

  return { productServiceKeyword, suppliers, productServiceItems, productServiceLoading, supplierDialog, productServiceDialog, supplierForm, productServiceForm, supplierSummary, productServiceSummary, canMaintainProductServices, loadProductServices, openSupplier, saveSupplier, deleteSupplier, openProductServiceItem, saveProductServiceItem, deleteProductServiceItem }
}
