import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'

const field = (row, camel, snake = camel) => row?.[camel] ?? row?.[snake] ?? ''
const listOf = value => Array.isArray(value) ? value.filter(Boolean) : String(value || '').split(/[、,，;；]/).map(item => item.trim()).filter(Boolean)
const clamp = value => Math.max(0, Math.min(100, Math.round(value)))

function radarPoints(values) {
  return values.map((value, index) => {
    const angle = (-90 + index * 72) * Math.PI / 180
    const radius = 78 * clamp(value) / 100
    return `${(110 + Math.cos(angle) * radius).toFixed(1)},${(110 + Math.sin(angle) * radius).toFixed(1)}`
  }).join(' ')
}

export function useCustomerProfiles({ api, privateCustomers, opportunities, loadCrmCustomers, loadOpportunities }) {
  const customerProfileKeyword = ref('')
  const selectedCustomerProfileId = ref('')
  const customerProfileScene = ref('quote')
  const customerProfileTone = ref('稳健专业')
  const customerProfileContext = ref('')
  const customerProfileScript = ref('请选择客户后生成跟进话术。')
  const customerProfileTasks = ref([])
  const customerProfileLoading = ref(false)
  const detailById = reactive({})

  const opportunityByCustomer = computed(() => {
    const map = new Map()
    for (const row of opportunities.value || []) {
      const id = String(row.crmCustomerId || row.crm_customer_id || '')
      if (!id) continue
      const current = map.get(id)
      if (!current || String(row.createdAt || row.created_at || '') > String(current.createdAt || current.created_at || '')) map.set(id, row)
    }
    return map
  })

  function decorate(row) {
    const id = String(row.id || '')
    const detail = detailById[id] || {}
    const source = { ...row, ...detail }
    const latestOpportunity = opportunityByCustomer.value.get(id) || null
    const serviceInterest = field(source, 'serviceInterest', 'service_interest')
    const contactName = field(source, 'contactName', 'contact_name')
    const contactPhone = field(source, 'contactPhone', 'contact_phone')
    const nextFollowDate = field(source, 'nextFollowDate', 'next_follow_date')
    const tags = listOf(source.tags)
    const communicationRecords = source.communicationRecords || []
    const demand = clamp(serviceInterest ? 84 : 42)
    const urgency = clamp(nextFollowDate ? 82 : latestOpportunity ? 68 : 45)
    const clarity = clamp((source.remark || tags.length || latestOpportunity?.title) ? 76 : 46)
    const decision = clamp(contactName && contactPhone ? 82 : contactName || contactPhone ? 62 : 38)
    const estimatedAmount = Number(source.estimatedAmount || source.estimated_amount || latestOpportunity?.amount || 0)
    const price = clamp(estimatedAmount > 0 ? 74 : 44)
    const values = [demand, urgency, clarity, decision, price]
    const score = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
    const missing = [!serviceInterest && '需求', !contactName && '联系人', !contactPhone && '电话', !nextFollowDate && '跟进时间'].filter(Boolean)
    const level = score >= 80 ? '高价值' : score >= 65 ? '重点培育' : '持续培育'
    const riskLevel = missing.length >= 3 ? '高' : missing.length ? '中' : '低'
    const customerName = field(source, 'customerName', 'customer_name') || '未命名客户'
    const timeline = communicationRecords.map(item => ({
      key: item.id || `${item.communicationTime || item.communication_time}-${item.content}`,
      date: item.communicationTime || item.communication_time || item.createdAt || item.created_at,
      title: `${item.communicationMethod || item.communication_method || '沟通记录'} · ${item.operatorName || item.operator_name || field(source, 'ownerName', 'owner_name') || '未填写'}`,
      content: item.content || '未填写沟通内容'
    }))
    return {
      ...source,
      id,
      customerName,
      shortName: customerName.slice(0, 2),
      contactName,
      contactPhone,
      serviceInterest,
      ownerName: field(source, 'ownerName', 'owner_name'),
      nextFollowDate,
      tags: [...new Set([...tags, level, riskLevel === '高' ? '资料待补' : '画像有效'])],
      latestOpportunity,
      estimatedAmount,
      score,
      probability: clamp(score - (riskLevel === '高' ? 18 : riskLevel === '中' ? 8 : 2)),
      level,
      riskLevel,
      stage: latestOpportunity?.stage || latestOpportunity?.resultStatus || '客户培育',
      demandMotives: serviceInterest ? listOf(serviceInterest) : [],
      decisionRoles: contactName ? [contactName] : [],
      certPackage: serviceInterest || '待确认业务方案',
      blocker: missing.length ? `待补充：${missing.join('、')}` : '暂无明显阻塞项',
      decisionPoint: {
        primary: serviceInterest ? '需求匹配' : '需求澄清',
        secondary: nextFollowDate ? ['时间节点'] : ['跟进计划'],
        watch: estimatedAmount > 0 ? ['预算接受'] : ['预算确认'],
        reason: missing.length ? `先补齐${missing.join('、')}，再推进报价或方案。` : '客户关键资料较完整，可进入方案和报价推进。'
      },
      radarPoints: radarPoints(values),
      radarBars: [
        { label: '需求匹配', value: demand },
        { label: '时间紧迫', value: urgency },
        { label: '需求明确', value: clarity },
        { label: '决策角色', value: decision },
        { label: '价格接受', value: price }
      ],
      aiSummary: `${customerName}当前意向为${serviceInterest || '待确认'}，画像评分${score}分，${riskLevel === '高' ? '关键资料缺失较多' : '具备持续推进基础'}。`,
      dealJudgement: `预计成交概率${clamp(score - (riskLevel === '高' ? 18 : 8))}%。${estimatedAmount > 0 ? `当前预计金额为${estimatedAmount}元。` : '建议尽快确认预算范围。'}`,
      nextAction: nextFollowDate ? `按${nextFollowDate}的跟进计划，确认需求范围、预算和决策流程。` : '先约定下一次明确沟通时间，再补齐需求范围、预算和决策人。',
      riskChain: missing.length ? `${missing.join('、')}缺失 → 方案判断不完整 → 报价和成交周期存在不确定性。` : '关键资料完整 → 可形成针对性方案 → 建议推进报价确认。',
      riskTags: missing.map(item => `${item}待补`),
      timeline
    }
  }

  const customerProfiles = computed(() => (privateCustomers.value || []).map(decorate))
  const filteredCustomerProfiles = computed(() => {
    const keyword = customerProfileKeyword.value.trim().toLowerCase()
    if (!keyword) return customerProfiles.value
    return customerProfiles.value.filter(row => [row.customerName, row.contactName, row.contactPhone, row.serviceInterest, row.ownerName, row.stage].some(value => String(value || '').toLowerCase().includes(keyword)))
  })
  const selectedCustomerProfile = computed(() => customerProfiles.value.find(row => row.id === String(selectedCustomerProfileId.value)) || filteredCustomerProfiles.value[0] || null)
  const customerProfileMetrics = computed(() => {
    const rows = customerProfiles.value
    return {
      total: rows.length,
      highValue: rows.filter(row => row.score >= 80).length,
      avgScore: rows.length ? Math.round(rows.reduce((sum, row) => sum + row.score, 0) / rows.length) : 0,
      amount: rows.reduce((sum, row) => sum + Number(row.estimatedAmount || 0), 0),
      risk: rows.filter(row => row.riskLevel === '高').length
    }
  })

  async function selectCustomerProfile(row) {
    if (!row?.id) return
    selectedCustomerProfileId.value = String(row.id)
    if (detailById[row.id]?.communicationRecords) return
    try {
      const [customerResponse, recordsResponse] = await Promise.all([
        api.get(`/crm/customers/${row.id}`),
        api.get(`/crm/customers/${row.id}/communication-records`)
      ])
      detailById[row.id] = {
        ...(customerResponse.data?.data || {}),
        communicationRecords: recordsResponse.data?.data || []
      }
    } catch (error) {
      ElMessage.warning(error?.response?.data?.message || '客户画像详情加载失败')
    }
  }

  async function loadCustomerProfiles() {
    customerProfileLoading.value = true
    try {
      await Promise.allSettled([loadCrmCustomers('private'), loadOpportunities()])
      const first = filteredCustomerProfiles.value[0]
      if (first) await selectCustomerProfile(first)
    } finally {
      customerProfileLoading.value = false
    }
  }

  function generateCustomerProfileScript() {
    const row = selectedCustomerProfile.value
    if (!row) return ElMessage.warning('请先选择客户')
    const sceneMap = { quote: '报价后的疑问', budget: '预算范围', material: '资料清单', contract: '合同确认', silent: '近期沉默原因', lost: '重新合作机会' }
    customerProfileScript.value = `${row.contactName || '您好'}，结合贵司${row.serviceInterest || '当前业务'}需求，想和您确认${sceneMap[customerProfileScene.value] || '下一步安排'}。我们可以按您关注的时间、预算和交付要求进一步细化方案，方便本周确定下一次沟通时间吗？（语气：${customerProfileTone.value}${customerProfileContext.value ? `；补充：${customerProfileContext.value}` : ''}）`
    ElMessage.success('跟进话术已生成')
  }

  async function copyCustomerProfileScript() {
    await navigator.clipboard?.writeText(customerProfileScript.value)
    ElMessage.success('话术已复制')
  }

  function generateCustomerProfileActionPlan() {
    const row = selectedCustomerProfile.value
    if (!row) return ElMessage.warning('请先选择客户')
    customerProfileTasks.value = [
      { text: row.nextAction, done: false },
      { text: row.blocker === '暂无明显阻塞项' ? '准备针对性方案和报价说明' : row.blocker, done: false },
      { text: '确认下一次沟通时间并更新客户档案', done: false }
    ]
    generateCustomerProfileScript()
    ElMessage.success('客户画像行动方案已生成')
  }

  function addCustomerProfileFollowRecord() {
    const row = selectedCustomerProfile.value
    if (!row) return ElMessage.warning('\u8bf7\u5148\u9009\u62e9\u5ba2\u6237')
    const id = String(row.id)
    const detail = detailById[id] || {}
    const communicationRecords = [...(detail.communicationRecords || [])]
    communicationRecords.unshift({
      id: `profile-${Date.now()}`,
      communicationTime: new Date().toLocaleString('zh-CN', { hour12: false }),
      communicationMethod: '\u7535\u8bdd',
      operatorName: row.ownerName || '\u5f53\u524d\u8d1f\u8d23\u4eba',
      content: '\u6a21\u62df\u8ddf\u8fdb\u8bb0\u5f55\uff1a\u5df2\u4e0e\u5ba2\u6237\u786e\u8ba4\u5f53\u524d\u9700\u6c42\u548c\u4e0b\u4e00\u6b65\u6c9f\u901a\u5b89\u6392\u3002'
    })
    detailById[id] = { ...detail, communicationRecords }
    ElMessage.success('\u5df2\u6a21\u62df\u65b0\u589e\u4e00\u6761\u901a\u8bdd\u8bb0\u5f55')
  }

  function createCustomerProfileTasks() {
    generateCustomerProfileActionPlan()
  }
  const customerProfileTagType = tag => tag === '高价值' || tag === '画像有效' ? 'success' : tag.includes('待补') ? 'danger' : 'info'

  return {
    customerProfileKeyword,
    customerProfileLoading,
    filteredCustomerProfiles,
    selectedCustomerProfile,
    customerProfileMetrics,
    customerProfileScene,
    customerProfileTone,
    customerProfileContext,
    customerProfileScript,
    customerProfileTasks,
    loadCustomerProfiles,
    selectCustomerProfile,
    generateCustomerProfileActionPlan,
    addCustomerProfileFollowRecord,
    createCustomerProfileTasks,
    generateCustomerProfileScript,
    copyCustomerProfileScript,
    customerProfileTagType
  }
}
