import { computed } from 'vue'
import { money } from '../utils/uiFormat'

export function useOperationStats({ weeklyOperationStatsData, monthlyOperationStatsData }) {
  const weeklyStats = computed(() => {
    const summary = weeklyOperationStatsData.value?.summary
    if (summary) {
      return [
        { label: '电话/接通', value: `${summary.callCount || 0}/${summary.connectedCount || 0}`, hint: `微信 ${summary.actualWechatCount || 0}`, tone: 'green' },
        { label: '意向客户', value: summary.actualIntentCount || 0, hint: `目标 ${summary.targetIntentCount || 0}`, tone: 'amber' },
        { label: '证书到期', value: summary.certExpiring60Count || 0, hint: `7天内 ${summary.certExpiring7Count || 0} / 逾期 ${summary.certOverdueCount || 0}`, tone: 'amber' },
        { label: '商机跟进', value: summary.periodFollowOpportunityCount || 0, hint: `新增 ${summary.periodNewOpportunityCount || 0} / 成交 ${summary.wonArchivePeriod || 0}`, tone: 'cyan' },
        { label: '新签合同', value: summary.contractCount || 0, hint: `成交 ${money(summary.contractAmount || 0)}`, tone: 'green' }
      ]
    }
    return [
      { label: '电话/接通', value: '0/0', hint: '点击生成后读取数据库', tone: 'green' },
      { label: '意向客户', value: 0, hint: '目标 0', tone: 'amber' },
      { label: '证书到期', value: 0, hint: '点击生成后读取数据库', tone: 'amber' },
      { label: '商机跟进', value: 0, hint: '点击生成后读取数据库', tone: 'cyan' },
      { label: '新签合同', value: 0, hint: '点击生成后读取数据库', tone: 'green' }
    ]
  })

  const monthlyStats = computed(() => {
    const summary = monthlyOperationStatsData.value?.summary
    if (summary) {
      return [
        { label: '新签合同', value: summary.contractCount || 0, hint: `成交 ${money(summary.contractAmount || 0)}`, tone: 'green' },
        { label: '意向客户', value: summary.actualIntentCount || 0, hint: `目标 ${summary.targetIntentCount || 0}`, tone: 'amber' },
        { label: '商机新增', value: summary.periodNewOpportunityCount || 0, hint: `跟进中 ${summary.trackingOpportunityCount || 0}`, tone: 'cyan' },
        { label: '证书年审', value: summary.certExpiringCount || 0, hint: `逾期 ${summary.certOverdueCount || 0}`, tone: 'amber' },
        { label: '月度回款', value: money(summary.contractPaymentAmount || 0), hint: `净销售 ${money(summary.contractNetSalesAmount || 0)}`, tone: 'cyan' }
      ]
    }
    return [
      { label: '新签合同', value: 0, hint: '点击生成后读取数据库', tone: 'green' },
      { label: '意向客户', value: 0, hint: '目标 0', tone: 'amber' },
      { label: '商机新增', value: 0, hint: '点击生成后读取数据库', tone: 'cyan' },
      { label: '证书年审', value: 0, hint: '点击生成后读取数据库', tone: 'amber' },
      { label: '月度回款', value: '¥0', hint: '点击生成后读取数据库', tone: 'cyan' }
    ]
  })

  return { weeklyStats, monthlyStats }
}
