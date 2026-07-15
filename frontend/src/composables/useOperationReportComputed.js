import { computed } from 'vue'
import { money } from '../utils/uiFormat'

export function useOperationReportComputed({ opportunities, operatorPatents, weeklyOperationStatsData, monthlyOperationStatsData, staffWorkWeeklies, weekDays, workDailyRows, workDayMetas, workWeekLabel, callRate }) {
  const opportunityStageReportRows = computed(() => {
    const map = new Map()
    opportunities.value.forEach(row => {
      const stage = row.stage || '未标注'
      const current = map.get(stage) || { name: stage, count: 0, amount: 0 }
      current.count += 1
      current.amount += Number(row.amount || 0)
      map.set(stage, current)
    })
    return Array.from(map.values()).length ? Array.from(map.values()) : [{ name: '暂无商机', count: 0, amount: 0 }]
  })

  function opportunityReportText(data = {}) {
    const summary = data.summary || {}
    const opportunityData = data.opportunities || {}
    const employees = opportunityData.employees || []
    const followMap = new Map((opportunityData.followSummary || []).map(row => [row.employeeName, row]))
    const employeeText = employees.length
      ? employees.slice(0, 8).map(row => {
        const follow = followMap.get(row.employeeName) || {}
        return `${row.employeeName}：跟进中 ${row.trackingOpportunityCount || 0} 个，本期新增 ${row.periodNewOpportunityCount || 0} 个，本期跟进 ${follow.periodFollowOpportunityCount || 0} 个/记录 ${follow.periodFollowRecordCount || 0} 条，成交归档 ${row.wonArchivePeriod || 0} 个，丢单归档 ${row.lostArchivePeriod || 0} 个`
      }).join('\n')
      : '暂无员工维度商机数据。'
    return `数据来源：商机管理。当前跟进中商机 ${summary.trackingOpportunityCount || 0} 个；本期新增 ${summary.periodNewOpportunityCount || 0} 个；本期有跟进记录的商机 ${summary.periodFollowOpportunityCount || 0} 个，跟进记录 ${summary.periodFollowRecordCount || 0} 条；本期成交归档 ${summary.wonArchivePeriod || 0} 个，丢单归档 ${summary.lostArchivePeriod || 0} 个。\n员工维度：\n${employeeText}`
  }

  function opportunityReportRows(data = {}) {
    const opportunityData = data.opportunities || {}
    const followMap = new Map((opportunityData.followSummary || []).map(row => [row.employeeName, row]))
    return (opportunityData.employees || []).map(row => {
      const follow = followMap.get(row.employeeName) || {}
      return { ...row, periodFollowOpportunityCount: follow.periodFollowOpportunityCount || 0, periodFollowRecordCount: follow.periodFollowRecordCount || 0 }
    })
  }

  const operatorPatentCarrierRows = computed(() => {
    const rows = ['移动', '联通', '电信'].map(name => ({ name, count: operatorPatents.value.filter(row => String(row.operator_customer || '').includes(name)).length }))
    const other = Math.max(0, operatorPatents.value.length - rows.reduce((sum, row) => sum + row.count, 0))
    return other ? [...rows, { name: '其他', count: other }] : rows
  })

  const weeklyReportSections = computed(() => {
    const data = weeklyOperationStatsData.value || {}
    const summary = data.summary || {}
    const certAlerts = data.certificationAlerts || {}
    const list = key => certAlerts[key] || []
    const contractRows = data.newContracts || []
    const staffItems = staffWorkWeeklies.value || []
    const alertText = key => list(key).length ? list(key).map(row => `${row.customerName}(${row.expiryDate})`).join('、') : '无'
    return [
      { title: '一、本周工作统计', content: `数据来源：工作周报。电话 ${summary.callCount || 0} 次，接通 ${summary.connectedCount || 0} 次；实际添加微信 ${summary.actualWechatCount || 0}；实际意向客户 ${summary.actualIntentCount || 0}。` },
      { title: '二、商机管理情况', content: opportunityReportText(data) },
      { title: '三、认证到期预警', content: `数据来源：认证跟踪（年审）。已逾期：${alertText('overdue')}；7天内到期：${alertText('within7Days')}；15天内到期：${alertText('within15Days')}；30天内到期：${alertText('within30Days')}。` },
      { title: '四、本周新增合同明细', content: `数据来源：合同管理。${contractRows.length ? contractRows.map((row, i) => `${i + 1}. ${row.customerName || row.contractName} - 签单 ${money(row.contractAmount || 0)} / 回款 ${money(row.periodPaymentAmount || 0)} / 净销售 ${money(row.netSalesAmount || 0)}`).join('\n') : '本周暂无新增合同。'}` },
      { title: '五、员工工作周报汇总', content: `数据来源：工作周报。${staffItems.length ? staffItems.map(row => `${row.owner} 状态：${row.status}，更新时间：${row.updated}`).join('\n') : '暂无员工提交本周工作周报。'}` },
      { title: '六、风险与建议', content: '建议重点跟进已逾期及7天内到期认证客户，推进本期新增与已跟进商机转化，及时处理本周新签合同回款事项，关注未提交工作周报员工。' }
    ]
  })

  const monthlyReportSections = computed(() => {
    const data = monthlyOperationStatsData.value || {}
    const summary = data.summary || {}
    const trends = data.trends || {}
    const weekTrends = trends.weeks || []
    const mom = trends.monthOverMonth || {}
    const certSummary = data.certificationSummary || {}
    const pipeline = data.contractPipeline || {}
    return [
      { title: '一、月度经营概览', content: `数据来源：工作周报 + 商机管理 + 合同管理 + 认证跟踪。本月新签合同 ${summary.contractCount || 0} 份，成交金额 ${money(summary.contractAmount || 0)}，回款 ${money(summary.contractPaymentAmount || 0)}；新增商机 ${summary.periodNewOpportunityCount || 0} 个，跟进中商机 ${summary.trackingOpportunityCount || 0} 个；意向客户 ${summary.actualIntentCount || 0}；电话 ${summary.callCount || 0}，接通 ${summary.connectedCount || 0}。` },
      { title: '二、商机管理分析', content: opportunityReportText(data) },
      { title: '三、各周趋势对比', content: `数据来源：各周汇总。${weekTrends.length ? weekTrends.map((row, i) => `第${i + 1}周(${row.startDate}~${row.endDate})：电话 ${row.callCount || 0}，微信 ${row.actualWechatCount || 0}，意向 ${row.actualIntentCount || 0}，合同 ${row.contractCount || 0} 份/¥${money(row.contractAmount || 0)}`).join('\n') : '暂无周趋势数据。'}环比变化：合同数 ${mom.contractCount?.change || '-'}，合同金额 ${mom.contractAmount?.change || '-'}。` },
      { title: '四、认证年审与到期管理', content: `数据来源：认证跟踪（年审）。本月到期 ${certSummary.dueThisMonth || 0} 项，已逾期 ${certSummary.overdue || 0} 项。${certSummary.byType?.length ? '按类型：' + certSummary.byType.map(row => `${row.type}(${row.count}项)`).join('、') : ''}` },
      { title: '五、合同与回款分析', content: `数据来源：合同管理。本月新签合同明细：${pipeline.recent?.length ? pipeline.recent.map((row, i) => `${i + 1}. ${row.customerName || row.contractName} - 签单 ${money(row.contractAmount || 0)} / 回款 ${money(row.periodPaymentAmount || 0)} / 状态 ${row.contractStatus || '-'}`).join('\n') : '暂无。'}${pipeline.byStatus?.length ? '\n按状态汇总：' + pipeline.byStatus.map(row => `${row.status}: ${row.count}份/¥${money(row.amount || 0)}`).join('；') : ''}` },
      { title: '六、下月工作计划', content: '建议下月优先处理已逾期认证年审，推进未回款合同收款，重点提升新增商机跟进频次与成交转化，关注月内各周趋势波动，对连续两周下降的指标制定改进措施。' }
    ]
  })

  const workReportSections = computed(() => {
    const dailyRows = weekDays.flatMap(day => (workDailyRows[day] || []).map(row => ({ day: workDayMetas.value[day]?.title || day, ...row })))
    const sum = project => dailyRows.filter(row => row.project === project).reduce((acc, row) => ({ target: acc.target + Number(row.target || 0), actual: acc.actual + Number(row.actual || 0), connected: acc.connected + Number(row.connected || 0) }), { target: 0, actual: 0, connected: 0 })
    const call = sum('电话数量')
    const intent = sum('意向客户')
    const wechat = sum('微信数量')
    const otherRows = dailyRows.filter(row => row.project === '其他' && (row.content || row.remark))
    const callRateText = call.actual ? `${((call.connected / call.actual) * 100).toFixed(2)}%` : '0%'
    return [
      { title: '一、本周工作概览', content: `${workWeekLabel.value}工作日报采用固定指标填报。电话数量目标 ${call.target}，实际完成 ${call.actual}，接通 ${call.connected}，接通率 ${callRateText}；意向客户目标 ${intent.target}，实际完成 ${intent.actual}；微信数量目标 ${wechat.target}，实际完成 ${wechat.actual}。` },
      { title: '二、每日完成情况', content: weekDays.map(day => { const title = workDayMetas.value[day]?.title || day; const rows = workDailyRows[day] || []; const c = rows.find(row => row.project === '电话数量') || {}; const i = rows.find(row => row.project === '意向客户') || {}; const w = rows.find(row => row.project === '微信数量') || {}; const o = rows.find(row => row.project === '其他') || {}; return `${title}：电话目标 ${c.target || 0}，实际 ${c.actual || 0}，接通 ${c.connected || 0}，接通率 ${callRate(c)}；意向客户目标 ${i.target || 0}，实际 ${i.actual || 0}；微信目标 ${w.target || 0}，实际 ${w.actual || 0}；其他：${o.content || o.remark || '无'}` }).join('\n') },
      { title: '三、其他事项', content: otherRows.length ? otherRows.map(row => `${row.day}：${row.content || row.remark}`).join('\n') : '本周暂无其他事项。' },
      { title: '四、跟进建议', content: '建议结合电话接通率、意向客户完成情况和微信触达情况复盘获客质量，并对未达成目标的日期补充原因说明。' }
    ]
  })

  return { opportunityStageReportRows, opportunityReportText, opportunityReportRows, operatorPatentCarrierRows, weeklyReportSections, monthlyReportSections, workReportSections }
}
