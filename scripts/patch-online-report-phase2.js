const fs = require('fs');
const path = require('path');

const distDir = process.argv[2];
if (!distDir) throw new Error('Usage: node patch-online-report-phase2.js <dist-dir>');

const indexPath = path.join(distDir, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
const jsMatch = html.match(/src="\/icoa\/assets\/([^"]+\.js)"/);
if (!jsMatch) throw new Error('main js not found in index.html');

const jsPath = path.join(distDir, 'assets', jsMatch[1]);
let js = fs.readFileSync(jsPath, 'utf8');

const requiredBefore = ['商机中心', '登录日志', '运营报告中心', '/export/word', 'exportReportWord'];
for (const marker of requiredBefore) {
  if (!js.includes(marker)) throw new Error(`baseline missing marker: ${marker}`);
}

if (!js.includes('/reports/operation-stats')) {
  const stateMarker = 'he=k(()=>He.value.filter(F=>F.type===et.value)),';
  const statePatch = 'reportStats=I(null),reportStatsLoading=I(!1),reportSourceRows=k(()=>{var F;return ((F=reportStats.value)==null?void 0:F.sources)||[]}),';
  if (!js.includes(stateMarker)) throw new Error('report state marker not found');
  js = js.replace(stateMarker, stateMarker + statePatch);

  const oldBlockStart = 'function Zx(){wt.value=!0,xt.success(`已生成${et.value}初稿，可继续人工补充`)}function kc(){';
  const newBlockStart = 'async function loadReportStats(){if(da(e.value))return;reportStatsLoading.value=!0;try{const F=await St.get("/reports/operation-stats",{params:{...Uf(v.value),type:et.value==="月报"?"monthly":"weekly"}});F.data.code===200&&(reportStats.value=F.data.data)}catch(F){xt.warning("真实统计加载失败，将使用当前页面数据")}finally{reportStatsLoading.value=!1}}function reportSnapshot(){try{return reportStats.value?JSON.stringify(reportStats.value):""}catch{return ""}}async function Zx(){await loadReportStats(),wt.value=!0,xt.success(`已生成${et.value}初稿，可继续人工补充`)}function kc(){';
  if (!js.includes(oldBlockStart)) throw new Error('generate report marker not found');
  js = js.replace(oldBlockStart, newBlockStart);

  const oldContent = 'function xc(){return ot.map(F=>`${F.title}\n${F.content}`).join(`\n\n`)}';
  const newContent = 'function xc(){var de,Ze,jt,hn,ga,Ar,sn,yr,za,ba,xa,oa,ra;const F=reportStats.value;if(F&&F.summary){const ca=F.summary,Ja=((de=F.period)==null?void 0:de.label)||x.value;return [`一、本周期经营概览\\n统计周期：${Ja}。本期商机 ${ca.opportunityCount||0} 个，预计金额 ${um(ca.opportunityAmount||0)} 元；落单合同 ${ca.contractCount||0} 个，合同金额 ${um(ca.contractAmount||0)} 元；项目台账 ${ca.projectCount||0} 项，运营商专利 ${ca.operatorPatentCount||0} 项。`,`二、项目与经营数据\\n运营大屏统一口径：项目金额 ${um(ca.dashboardProjectAmount||0)} 元，采购额 ${um(ca.dashboardPurchaseAmount||0)} 元，净销售额 ${um(ca.dashboardNetSalesAmount||0)} 元，已回款 ${um(ca.dashboardPaymentAmount||0)} 元，未回款 ${um(ca.dashboardUnpaidAmount||0)} 元。风险项目 ${ca.riskProjectCount||0} 项。`,`三、来源校验\\n${(((Ze=F.sources)==null?void 0:Ze.map(jt=>`${jt.module}：${jt.status}，${jt.count||0}条，来源${jt.sourceTable}，更新时间${jt.lastSyncTime||"无"}`))||[]).join("\\n")}`,`四、下周期工作计划\\n围绕商机推进、合同回款、项目风险闭环和运营商专利资料补齐继续跟进，处理结果同步回填到对应业务模块。`].join(`\\n\\n`)}return ot.map(F=>`${F.title}\\n${F.content}`).join(`\\n\\n`)}';
  if (!js.includes(oldContent)) throw new Error('report content marker not found');
  js = js.replace(oldContent, newContent);

  js = js.replace(
    'await St.post("/reports",{title:kc(),type:et.value,period:x.value,scope:Vt.value,status:"草稿",content:xc()})',
    'await St.post("/reports",{title:kc(),type:et.value,period:x.value,scope:Vt.value,status:"草稿",content:xc(),sourceSnapshot:reportSnapshot()})'
  );
  js = js.replace(
    'await St.post("/reports",{title:kc(),type:et.value,period:x.value,scope:Vt.value,status:"已提交",content:xc()})',
    'await St.post("/reports",{title:kc(),type:et.value,period:x.value,scope:Vt.value,status:"已提交",content:xc(),sourceSnapshot:reportSnapshot()})'
  );

  const exposeMarker = 'reportMode:et,';
  if (!js.includes(exposeMarker)) throw new Error('return expose marker not found');
  js = js.replace(exposeMarker, exposeMarker + 'reportStats,reportStatsLoading,reportSourceRows,');

  const tabsMarker = '<div class="report-center-tabs"><button class="active">运营周报/月报</button><button>工作周报</button><button>公司下周计划</button></div>';
  const sourcePanel = '<div class="report-center-tabs"><button class="active">运营周报/月报</button><button>工作周报</button><button>公司下周计划</button></div><section class="panel report-source-check-panel"><div class="report-module-head"><div><h2>来源校验表</h2><p>{{ reportStats?.period?.label || dashboardPeriodText }} · {{ reportStats?.generatedAt || "待生成" }}</p></div><el-button :loading="reportStatsLoading" @click="generateAiReportDraft">刷新真实统计</el-button></div><el-table :data="reportSourceRows" stripe empty-text="点击生成运营周报/月报后展示真实数据来源"><el-table-column prop="module" label="模块" width="130" /><el-table-column prop="content" label="统计内容" min-width="220" /><el-table-column prop="sourceTable" label="来源表" width="150" /><el-table-column prop="dateField" label="口径字段" min-width="180" /><el-table-column prop="count" label="记录数" width="100" align="right" /><el-table-column prop="status" label="校验状态" width="110" /><el-table-column prop="lastSyncTime" label="最近更新" width="150" /></el-table></section>';
  if (!js.includes(tabsMarker)) throw new Error('report source table marker not found');
  js = js.replace(tabsMarker, sourcePanel);

  const metricReplacements = [
    ['<b>{{ opportunities.length }}</b><span>预计金额 {{ money(opportunities.reduce((sum,row)=>sum+Number(row.amount||0),0)) }}</span>', '<b>{{ reportStats?.summary?.opportunityCount ?? opportunities.length }}</b><span>预计金额 {{ money(reportStats?.summary?.opportunityAmount ?? opportunities.reduce((sum,row)=>sum+Number(row.amount||0),0)) }}</span>'],
    ['<b>{{ contracts.length }}</b><span>合同金额 {{ money(contracts.reduce((sum,row)=>sum+Number(row.contract_amount||row.amount||0),0)) }}</span>', '<b>{{ reportStats?.summary?.contractCount ?? contracts.length }}</b><span>合同金额 {{ money(reportStats?.summary?.contractAmount ?? contracts.reduce((sum,row)=>sum+Number(row.contract_amount||row.amount||0),0)) }}</span>'],
    ['<b>{{ projects.length }}</b><span>项目台账当前记录</span>', '<b>{{ reportStats?.summary?.projectCount ?? projects.length }}</b><span>风险项目 {{ reportStats?.summary?.riskProjectCount ?? 0 }} 项</span>'],
    ['<b>{{ operatorPatents.length || (dashboard.operatorPatentStatus?.total || 0) }}</b><span>移动/联通/电信专题</span>', '<b>{{ reportStats?.summary?.operatorPatentCount ?? (operatorPatents.length || (dashboard.operatorPatentStatus?.total || 0)) }}</b><span>移动/联通/电信专题</span>']
  ];
  for (const [from, to] of metricReplacements) {
    if (!js.includes(from)) throw new Error(`metric marker not found: ${from.slice(0, 40)}`);
    js = js.replace(from, to);
  }
}

for (const marker of [...requiredBefore, '/reports/operation-stats', '来源校验表', 'reportSnapshot']) {
  if (!js.includes(marker)) throw new Error(`patched output missing marker: ${marker}`);
}

const newJsName = jsMatch[1].replace(/\.js$/, '-phase2.js');
const newJsPath = path.join(distDir, 'assets', newJsName);
fs.writeFileSync(newJsPath, js, 'utf8');
html = html.replace(jsMatch[1], newJsName);
fs.writeFileSync(indexPath, html, 'utf8');

console.log(JSON.stringify({
  js: newJsName,
  hasOpportunityCenter: js.includes('商机中心'),
  hasLoginLog: js.includes('登录日志'),
  hasReportCenter: js.includes('运营报告中心'),
  hasExportWord: js.includes('/export/word'),
  hasOperationStats: js.includes('/reports/operation-stats'),
  hasSourceCheck: js.includes('来源校验表')
}, null, 2));
