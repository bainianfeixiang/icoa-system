import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'

const field = (row, camel, snake = camel) => row?.[camel] ?? row?.[snake] ?? ''
const listOf = value => Array.isArray(value) ? value.filter(Boolean) : String(value || '').split(/[、,，;；]/).map(item => item.trim()).filter(Boolean)
const clamp = value => Math.max(0, Math.min(100, Math.round(value)))
const objectOf = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {}

function apiData(response) {
  const body = response?.data || {}
  if (Number(body.code || 200) !== 200) throw new Error(body.message || '请求失败')
  return body.data && typeof body.data === 'object' ? body.data : {}
}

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
  const customerProfileScriptSource = ref('rule')
  const customerAssistantInput = ref('')
  const customerAssistantSending = ref(false)
  const customerAssistantSource = ref('rule')
  const customerAssistantMessages = ref([{ role: 'assistant', text: '选择客户后，我会结合当前画像解释评分、风险和下一步行动。' }])
  const customerAssistantSuggestions = ['为什么这样评判？', '当前最大风险是什么？', '下一步应该怎么跟进？', '生成一段沟通话术']
  const customerProfileTasks = ref([])
  const customerProfileLoading = ref(false)
  const customerAiLoading = ref(false)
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
    const ai = objectOf(detail.aiProfile)
    const latestOpportunity = opportunityByCustomer.value.get(id) || null
    const serviceInterest = field(source, 'serviceInterest', 'service_interest')
    const contactName = field(source, 'contactName', 'contact_name')
    const contactPhone = field(source, 'contactPhone', 'contact_phone')
    const nextFollowDate = field(source, 'nextFollowDate', 'next_follow_date')
    const tags = listOf(source.tags)
    const communicationRecords = Array.isArray(source.communicationRecords) ? source.communicationRecords : []
    const demand = clamp(serviceInterest ? 84 : 42)
    const urgency = clamp(nextFollowDate ? 82 : latestOpportunity ? 68 : 45)
    const clarity = clamp((source.remark || tags.length || latestOpportunity?.title) ? 76 : 46)
    const decision = clamp(contactName && contactPhone ? 82 : contactName || contactPhone ? 62 : 38)
    const estimatedAmount = Number(source.estimatedAmount || source.estimated_amount || latestOpportunity?.amount || 0)
    const price = clamp(estimatedAmount > 0 ? 74 : 44)
    const aiDimensionMap = new Map((Array.isArray(ai.dimensions) ? ai.dimensions : []).map(item => [item?.key, clamp(item?.value)]))
    const values = [aiDimensionMap.get('demandFit') ?? demand, aiDimensionMap.get('urgency') ?? urgency, aiDimensionMap.get('clarity') ?? clarity, aiDimensionMap.get('decision') ?? decision, aiDimensionMap.get('price') ?? price]
    const ruleScore = Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
    const score = ai.score === undefined || ai.score === null || ai.score === '' ? ruleScore : clamp(Number(ai.score))
    const missing = [!serviceInterest && '需求', !contactName && '联系人', !contactPhone && '电话', !nextFollowDate && '跟进时间'].filter(Boolean)
    const ruleLevel = score >= 80 ? '高价值' : score >= 65 ? '重点培育' : '持续培育'
    const level = String(ai.grade || ai.opportunityLevel || ruleLevel)
    const riskLevel = missing.length >= 3 ? '高' : missing.length ? '中' : '低'
    const customerName = field(source, 'customerName', 'customer_name') || '未命名客户'
    const timeline = communicationRecords.map(item => ({
      key: item.id || `${item.communicationTime || item.communication_time}-${item.content}`,
      date: item.communicationTime || item.communication_time || item.createdAt || item.created_at,
      title: `${item.communicationMethod || item.communication_method || '沟通记录'} · ${item.operatorName || item.operator_name || field(source, 'ownerName', 'owner_name') || '未填写'}`,
      content: item.content || '未填写沟通内容'
    }))
    const aiDecisionPoint = objectOf(ai.decisionPoint)
    const decisionPoint = Object.keys(aiDecisionPoint).length ? {
      primary: aiDecisionPoint.primary || '需求澄清',
      secondary: listOf(aiDecisionPoint.secondary),
      watch: listOf(aiDecisionPoint.watch),
      reason: aiDecisionPoint.reason || '根据当前证据继续补充关键信息。'
    } : {
      primary: serviceInterest ? '需求匹配' : '需求澄清',
      secondary: nextFollowDate ? ['时间节点'] : ['跟进计划'],
      watch: estimatedAmount > 0 ? ['预算接受'] : ['预算确认'],
      reason: missing.length ? `先补齐${missing.join('、')}，再推进报价或方案。` : '客户关键资料较完整，可进入方案和报价推进。'
    }
    const ruleSummary = `${customerName}当前意向为${serviceInterest || '待确认'}，画像评分${score}分，${riskLevel === '高' ? '关键资料缺失较多' : '具备持续推进基础'}。`
    const ruleDeal = `当前规则参考分为${score}分。${estimatedAmount > 0 ? `当前预计金额为${estimatedAmount}元。` : '建议尽快确认预算范围。'}`
    const ruleNext = nextFollowDate ? `按${nextFollowDate}的跟进计划，确认需求范围、预算和决策流程。` : '先约定下一次明确沟通时间，再补齐需求范围、预算和决策人。'
    const ruleRisk = missing.length ? `${missing.join('、')}缺失 → 方案判断不完整 → 报价和成交周期存在不确定性。` : '关键资料完整 → 可形成针对性方案 → 建议推进报价确认。'
    const evidence = Array.isArray(ai.evidence) ? ai.evidence : []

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
      tags: [...new Set([...tags, level, riskLevel === '高' ? '资料待补' : '画像有效', ai.source === 'deepseek' ? 'DeepSeek画像' : '规则画像'])],
      latestOpportunity,
      estimatedAmount,
      score,
      assessmentConclusion: ai.assessmentConclusion || ruleSummary,
      positiveSignals: listOf(ai.positiveSignals),
      riskSignals: listOf(ai.riskSignals).length ? listOf(ai.riskSignals) : missing.map(item => `${item}尚未确认`),
      evidenceGaps: listOf(ai.evidenceGaps).length ? listOf(ai.evidenceGaps) : missing,
      probability: clamp(score - (riskLevel === '高' ? 18 : riskLevel === '中' ? 8 : 2)),
      level,
      riskLevel,
      stage: ai.lifecycleStage || latestOpportunity?.stage || latestOpportunity?.resultStatus || '客户培育',
      demandMotives: listOf(ai.demandMotives).length ? listOf(ai.demandMotives) : serviceInterest ? listOf(serviceInterest) : [],
      decisionRoles: listOf(ai.decisionRoles).length ? listOf(ai.decisionRoles) : contactName ? [contactName] : [],
      certPackage: ai.certPackage || serviceInterest || '待确认业务方案',
      blocker: listOf(ai.blockers).length ? listOf(ai.blockers).join('、') : missing.length ? `待补充：${missing.join('、')}` : '暂无明显阻塞项',
      decisionPoint,
      radarPoints: radarPoints(values),
      radarBars: [
        { label: '需求匹配', value: demand },
        { label: '时间紧迫', value: urgency },
        { label: '需求明确', value: clarity },
        { label: '决策角色', value: decision },
        { label: '价格接受', value: price }
      ],
      aiSummary: ai.summary || ruleSummary,
      dealJudgement: ai.dealJudgement || ruleDeal,
      nextAction: ai.nextAction || ruleNext,
      riskChain: ai.riskChain || ruleRisk,
      riskTags: listOf(ai.riskTags).length ? listOf(ai.riskTags) : missing.map(item => `${item}待补`),
      suggestedQuestions: listOf(ai.suggestedQuestions),
      aiProfileId: ai.id || null,
      aiSource: ai.source || 'rule',
      aiStatus: ai.status || 'not-generated',
      aiModel: ai.model || '',
      aiConfidence: Number(ai.confidence || 0),
      aiGeneratedAt: ai.generatedAt || '',
      aiStale: Boolean(ai.stale),
      aiEnabled: Boolean(ai.enabled),
      aiEvidence: evidence,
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

  function applyAiProfile(id, profile) {
    const key = String(id || '')
    if (!key || !profile || typeof profile !== 'object') return
    detailById[key] = { ...(detailById[key] || {}), aiProfile: profile }
  }

  async function selectCustomerProfile(row) {
    if (!row?.id) return
    const id = String(row.id)
    if (id !== String(selectedCustomerProfileId.value || '')) resetCustomerAssistant(row)
    selectedCustomerProfileId.value = id
    if (detailById[id]?.communicationRecords && detailById[id]?.aiProfile) return
    const results = await Promise.allSettled([
      api.get(`/crm/customers/${id}`),
      api.get(`/crm/customers/${id}/communication-records`),
      api.get(`/crm/customer-ai/customers/${id}/profile`)
    ])
    const customer = results[0].status === 'fulfilled' ? apiData(results[0].value) : {}
    const recordsBody = results[1].status === 'fulfilled' ? results[1].value?.data : {}
    const records = Number(recordsBody?.code || 200) === 200 && Array.isArray(recordsBody?.data) ? recordsBody.data : []
    const aiProfile = results[2].status === 'fulfilled' ? apiData(results[2].value) : { source: 'rule', status: 'unavailable', enabled: false }
    detailById[id] = { ...(detailById[id] || {}), ...customer, communicationRecords: records, aiProfile }
    if (results[0].status === 'rejected' && results[1].status === 'rejected') {
      ElMessage.warning('客户详情暂时无法加载，已保留列表中的规则画像')
    }
  }

  async function loadCustomerProfiles() {
    customerProfileLoading.value = true
    try {
      await Promise.allSettled([loadCrmCustomers('private'), loadOpportunities()])
      const first = filteredCustomerProfiles.value[0]
      if (first) await selectCustomerProfile(first)
    } catch {
      ElMessage.warning('客户画像加载失败，请稍后重试')
    } finally {
      customerProfileLoading.value = false
    }
  }

  function resetCustomerAssistant(row) {
    customerAssistantInput.value = ''
    customerAssistantSource.value = 'rule'
    customerAssistantMessages.value = [{
      role: 'assistant',
      text: row?.assessmentConclusion || `已进入${row?.customerName || '当前客户'}画像上下文。可以问我评分依据、风险或下一步行动。`
    }]
  }

  async function sendCustomerProfileAssistant(question = '') {
    const row = selectedCustomerProfile.value
    const message = String(question || customerAssistantInput.value || '').trim()
    if (!row) return ElMessage.warning('请先选择客户')
    if (!message || customerAssistantSending.value) return
    customerAssistantMessages.value.push({ role: 'user', text: message })
    customerAssistantInput.value = ''
    customerAssistantSending.value = true
    try {
      const response = await api.post(`/crm/customer-ai/customers/${row.id}/assistant/chat`, {
        message,
        profileId: row.aiProfileId,
        history: customerAssistantMessages.value.slice(-7)
      })
      const result = apiData(response)
      customerAssistantMessages.value.push({ role: 'assistant', text: result.reply || '当前没有可用回答。' })
      customerAssistantSource.value = result.source || 'rule'
    } catch (error) {
      customerAssistantMessages.value.push({
        role: 'assistant',
        text: row.assessmentConclusion || row.nextAction || 'AI服务暂时不可用，请先依据当前规则画像继续跟进。'
      })
      customerAssistantSource.value = 'rule-fallback'
      ElMessage.warning(error?.response?.data?.message || 'AI助手暂不可用，已返回规则评判')
    } finally {
      customerAssistantSending.value = false
    }
  }

  function localTalkTrack(row) {
    const sceneMap = { first: '当前认证需求', clarify: '认证范围和使用场景', quote: '报价后的疑问', budget: '预算范围', material: '资料清单', contract: '合同确认', silent: '近期沉默原因', lost: '重新合作机会' }
    return `${row.contactName || '您好'}，结合贵司${row.serviceInterest || '当前业务'}需求，想和您确认${sceneMap[customerProfileScene.value] || '下一步安排'}。我们可以按您关注的时间、预算和交付要求进一步细化方案，方便本周确定下一次沟通时间吗？`
  }

  async function generateCustomerProfileScript() {
    const row = selectedCustomerProfile.value
    if (!row) return ElMessage.warning('请先选择客户')
    customerAiLoading.value = true
    try {
      const response = await api.post(`/crm/customer-ai/customers/${row.id}/talk-tracks`, {
        scene: customerProfileScene.value,
        tone: customerProfileTone.value,
        context: customerProfileContext.value
      })
      const result = apiData(response)
      const script = String(result.script || '').trim()
      if (!script) throw new Error('返回话术为空')
      customerProfileScript.value = row.contactName && !script.startsWith(row.contactName)
        ? `${row.contactName}，${script}`
        : script
      customerProfileScriptSource.value = result.source || 'deepseek'
      ElMessage.success(result.source === 'deepseek' ? 'DeepSeek话术已生成' : '已生成安全回退话术')
    } catch (error) {
      customerProfileScript.value = localTalkTrack(row)
      customerProfileScriptSource.value = 'rule-fallback'
      ElMessage.warning(error?.response?.data?.message || error?.message || 'AI暂不可用，已生成规则话术')
    } finally {
      customerAiLoading.value = false
    }
  }

  async function copyCustomerProfileScript() {
    try {
      await navigator.clipboard?.writeText(customerProfileScript.value)
      ElMessage.success('话术已复制')
    } catch {
      ElMessage.warning('浏览器未允许复制，请手动选择话术')
    }
  }

  function updateTasks(row) {
    customerProfileTasks.value = [
      { text: row.nextAction, done: false },
      { text: row.blocker === '暂无明显阻塞项' ? '准备针对性方案和报价说明' : row.blocker, done: false },
      { text: row.suggestedQuestions?.length ? `下次重点提问：${row.suggestedQuestions.slice(0, 2).join('；')}` : '确认下一次沟通时间并更新客户档案', done: false }
    ]
  }

  async function generateCustomerProfileActionPlan() {
    const row = selectedCustomerProfile.value
    if (!row) return ElMessage.warning('请先选择客户')
    customerAiLoading.value = true
    try {
      const response = await api.post(`/crm/customer-ai/customers/${row.id}/profile/generate`, { force: true })
      applyAiProfile(row.id, apiData(response))
      const refreshed = selectedCustomerProfile.value || row
      updateTasks(refreshed)
      resetCustomerAssistant(refreshed)
      ElMessage.success(refreshed.aiSource === 'deepseek' ? 'DeepSeek智能画像已更新' : 'AI暂不可用，已更新规则画像')
    } catch (error) {
      updateTasks(row)
      ElMessage.warning(error?.response?.data?.message || error?.message || '画像生成失败，已保留规则行动方案')
    } finally {
      customerAiLoading.value = false
    }
  }

  async function submitCustomerAiFeedback(rating) {
    const row = selectedCustomerProfile.value
    if (!row) return
    try {
      await api.post('/crm/customer-ai/feedback', {
        customerId: row.id,
        targetType: customerProfileScript.value ? 'talk-track' : 'profile',
        targetId: row.aiProfileId,
        rating,
        finalContent: customerProfileScript.value
      })
      ElMessage.success('感谢反馈')
    } catch {
      ElMessage.warning('反馈暂未保存，不影响当前画像使用')
    }
  }

  function addCustomerProfileFollowRecord() {
    generateCustomerProfileActionPlan()
  }

  function createCustomerProfileTasks() {
    const row = selectedCustomerProfile.value
    if (!row) return ElMessage.warning('请先选择客户')
    updateTasks(row)
    ElMessage.success('待办已生成')
  }

  const customerProfileTagType = tag => tag === '高价值' || tag === '画像有效' || tag === 'DeepSeek画像' ? 'success' : tag.includes('待补') ? 'danger' : 'info'

  return {
    customerProfileKeyword,
    customerProfileLoading,
    customerAiLoading,
    filteredCustomerProfiles,
    selectedCustomerProfile,
    customerProfileMetrics,
    customerProfileScene,
    customerProfileTone,
    customerProfileContext,
    customerProfileScript,
    customerProfileScriptSource,
    customerAssistantInput,
    customerAssistantSending,
    customerAssistantSource,
    customerAssistantMessages,
    customerAssistantSuggestions,
    customerProfileTasks,
    loadCustomerProfiles,
    selectCustomerProfile,
    generateCustomerProfileActionPlan,
    addCustomerProfileFollowRecord,
    createCustomerProfileTasks,
    generateCustomerProfileScript,
    copyCustomerProfileScript,
    sendCustomerProfileAssistant,
    submitCustomerAiFeedback,
    customerProfileTagType
  }
}
