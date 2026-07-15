export const appVersions = [
  { version: 'V2.2', name: 'PC 最新版同步版 Build 28', file: 'operations-platform-v2.2-build28-android.apk', date: '2026-05-29', latest: true, features: ['同步最新版 PC 端', 'AI 权限控制', '项目台账同步优化'] },
  { version: 'V2.1.1', name: '品牌预警安全版 Build 27', file: 'operations-platform-v2.1.1-build27-android.apk', date: '2026-05-27', latest: false, features: ['新版品牌标识', '年审与专利动态', '指纹登录与开屏引导'] },
  { version: 'V2.1.0', name: '柱状趋势滑动版 Build 26', file: 'operations-platform-v2.1.0-build26-android.apk', date: '2026-05-27', latest: false, features: ['回款趋势柱状图', '五模块滑动切换', '仅纵向内容滚动'] },
  { version: 'V2.1.0', name: '原型界面新版 Build 25', file: 'operations-platform-v2.1.0-build25-android.apk', date: '2026-05-27', latest: false, features: ['五模块新版界面', '独立合同与 AI 助手', 'PC 同款品牌标识'] },
  { version: 'V2.0.1', name: '智能协同修复版', file: 'operations-platform-v2.0.1-android.apk', date: '2026-05-26', latest: false, features: ['优化手机二级页面返回', '支持系统返回键', '附件移动卡片适配'] },
  { version: 'V2.0.0', name: '智能协同首发版', file: 'operations-platform-v2.0.0-android.apk', date: '2026-05-26', latest: false, features: ['移动工作台', '风险提醒', '业务卡片视图'] }
]

export const projectTypes = ['论文', '软著', '认证', '专利', '商标', '其他']
export const useUnifiedProjectChart = true
export const defaultLocationText = '西安'
export const zhWeekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
export const workWeekdayLabels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
export const cnWeekdayToWorkDay = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
export const workDailyFixedProjects = ['电话数量', '意向客户', '微信数量', '其他']

export const mobileTrendBars = [
  { month: '12月', value: 18 },
  { month: '1月', value: 32 },
  { month: '2月', value: 45 },
  { month: '3月', value: 68 },
  { month: '4月', value: 62 },
  { month: '本月', value: 82 }
]

export const defaultAiSuggestions = ['统计项目情况', '查看未回款', '认证年审提醒', '论文情况']

export function createReportDraftSections() {
  return [
    { title: '一、本周期经营概览', content: '本周期项目台账共128项，合同金额128.60万元，采购额42.60万元，净销售额86.00万元，已回款92.40万元，未回款36.80万元。' },
    { title: '二、项目进展情况', content: '论文、软著、认证、专利、其他项目整体推进平稳，其中认证年审和专利补正存在临期事项，需要优先跟进。' },
    { title: '三、回款与风险事项', content: '本周期回款随大屏筛选周期统计。当前重点风险为已交付未回款项目和年审逾期项目，建议本周优先处理2项回款异常。' },
    { title: '四、下周期工作计划', content: '完成逾期年审安排、推进合同回款确认、补齐专利材料，并将本周待办处理结果同步回填项目台账。' }
  ]
}

export const reportDataSources = [
  { module: '合同管理', content: '落单合同、合同金额、客户项目', status: '已接入' },
  { module: '项目台账', content: '项目阶段、进度、风险、负责人', status: '已接入' },
  { module: '运营大屏', content: '项目总量、销售额、采购额、回款额', status: '已接入' }
]

export const knowledgeCategories = ['全部', '论文知识库', '认证知识库', '前沿技术知识库', '专利案例库', '制度模板库']

export function createKnowledgeFiles() {
  return [
    { title: 'SCI论文结构与投稿检查模板', category: '论文知识库', type: 'DOCX', updated: '2026-05-26', owner: '成果组', uploader: '系统管理员' },
    { title: 'ISO27001 年审审核要点解读', category: '认证知识库', type: 'PDF', updated: '2026-05-27', owner: '认证组', uploader: '系统管理员' },
    { title: 'ISO9001 监督审核资料清单', category: '认证知识库', type: 'XLSX', updated: '2026-05-25', owner: '认证组', uploader: '系统管理员' },
    { title: '大模型可信评估白皮书', category: '前沿技术知识库', type: 'PDF', updated: '2026-05-27', owner: '研究中心', uploader: '系统管理员' },
    { title: '通信领域发明专利授权案例', category: '专利案例库', type: 'PDF', updated: '2026-05-24', owner: '专利组', uploader: '系统管理员' },
    { title: '项目交付材料标准模板', category: '制度模板库', type: 'DOCX', updated: '2026-05-23', owner: '运营部', uploader: '系统管理员' }
  ]
}

export function createDefaultAnnouncementRows() {
  return [
    { title: '6月认证项目资料归档要求', scope: '全员', publisher: '运营部', publishDate: '2026-06-01', expireDate: '2026-06-30', status: '已发布', pinned: true, summary: '所有认证项目需在交付后3个工作日内完成证书、审核计划、整改记录归档。' },
    { title: '客户响应与交付事项值班安排', scope: '商务组、项目组', publisher: '综合部', publishDate: '2026-06-03', expireDate: '2026-06-10', status: '已发布', pinned: true, summary: '客户咨询由值班商务统一登记，紧急交付事项同步到信息发布和周报日报。' },
    { title: '知识库模板更新：ISO9001审核清单', scope: '认证组', publisher: '认证组', publishDate: '2026-05-27', expireDate: '2026-07-31', status: '草稿', pinned: false, summary: '新版监督审核资料清单已上传，请认证组按最新版模板准备客户材料。' }
  ]
}

export const crmMarkerColorOptions = [
  { value: 'high', label: '高意向', color: '#168247' },
  { value: 'middle', label: '中意向', color: '#1d65d8' },
  { value: 'low', label: '低意向', color: '#667085' },
  { value: 'none', label: '无意向', color: '#d92d20' }
]

export const crmCommunicationStatusOptions = ['第一次沟通', '二次沟通', '多次沟通', '深度洽谈', '已报价', '待签约']
export const crmServiceInterestOptions = ['ISO9001', 'ISO9001质量管理体系', 'ISO三体系', 'AAA信用认证', 'AAA信用等级企业', '国军标', '商标', '商标注册', '软件著作权', '软件著作权申报', '实用新型', '发明专利', '高新企业', '工程建设体系-50430', 'ISO27001信息安全', 'ISO22000食品安全', 'HSE健康安全环境体系', 'HACCP危害分析关键控制点', '综合服务认证', '企业资质办理', '企业联系认证', '其他']
export const crmCommunicationMethodOptions = ['电话', '微信', '现场拜访']
export const crmOpportunityStageOptions = ['初步沟通', '需求确认', '方案报价', '合同谈判', '赢单成交', '成交', '丢单']

export function createDefaultSummaryCards() {
  return [
    { name: '论文', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
    { name: '软著', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
    { name: '认证', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
    { name: '专利', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
    { name: '商标', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 },
    { name: '其他', projectCount: 0, projectAmount: 0, purchaseAmount: 0, netSalesAmount: 0, paymentAmount: 0, unpaidAmount: 0, runningCount: 0 }
  ]
}
