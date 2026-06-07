const fs = require('fs');
const path = require('path');

const distDir = process.argv[2];
if (!distDir) throw new Error('Usage: node patch-online-report-phase3.js <dist-dir>');

const indexPath = path.join(distDir, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
const jsMatch = html.match(/src="\/icoa\/assets\/([^"]+\.js)"/);
if (!jsMatch) throw new Error('main js not found in index.html');

const jsPath = path.join(distDir, 'assets', jsMatch[1]);
let js = fs.readFileSync(jsPath, 'utf8');

const requiredBefore = ['商机中心', '登录日志', '运营报告中心', '/reports/operation-stats', '来源校验表', '/export/word'];
for (const marker of requiredBefore) {
  if (!js.includes(marker)) throw new Error(`baseline missing marker: ${marker}`);
}

if (!js.includes('/reports/ai-analysis')) {
  const stateMarker = 'reportStats=I(null),reportStatsLoading=I(!1),reportSourceRows=k(()=>{var F;return ((F=reportStats.value)==null?void 0:F.sources)||[]}),';
  const statePatch = 'reportAiAnalysis=I(null),reportRegenerationRows=I([]),reportRegenerationDialog=I(!1),';
  if (!js.includes(stateMarker)) throw new Error('phase2 report state marker not found');
  js = js.replace(stateMarker, stateMarker + statePatch);

  const functionMarker = 'async function loadReportStats(){';
  const extraFns = 'async function runReportAiAnalysis(){await loadReportStats();try{const F=await St.post("/reports/ai-analysis",{title:kc(),type:et.value,period:x.value,content:xc(),sourceSnapshot:reportStats.value||{}});F.data.code===200&&(reportAiAnalysis.value=F.data.data,xt.success("AI分析已生成"))}catch(F){xt.warning("AI分析暂时不可用")}}async function exportReportPdf(F){if(!F||!F.id||da(e.value)){xt.warning("请先保存报告后再导出PDF");return}const de=await St.get(`/reports/${F.id}/export/pdf`,{responseType:"blob"}),Ze=new Blob([de.data],{type:"application/pdf"}),jt=URL.createObjectURL(Ze),hn=document.createElement("a");hn.href=jt,hn.download=`${F.title||"报告"}.pdf`,hn.click(),URL.revokeObjectURL(jt)}async function regenerateSavedReport(F){if(!F||!F.id){xt.warning("请先保存报告");return}await loadReportStats();const de=await St.post(`/reports/${F.id}/regenerate`,{title:F.title,content:F.content||xc(),sourceSnapshot:reportSnapshot()});de.data.code===200&&(reportAiAnalysis.value=de.data.data.analysis,xt.success("报告已重生成并记录"),await Ec())}async function viewReportRegenerations(F){if(!F||!F.id){xt.warning("暂无重生成记录");return}const de=await St.get(`/reports/${F.id}/regenerations`);reportRegenerationRows.value=de.data.data||[],reportRegenerationDialog.value=!0}';
  if (!js.includes(functionMarker)) throw new Error('loadReportStats marker not found');
  js = js.replace(functionMarker, extraFns + functionMarker);

  const exposeMarker = 'reportStats,reportStatsLoading,reportSourceRows,';
  const exposePatch = 'reportAiAnalysis,reportRegenerationRows,reportRegenerationDialog,runReportAiAnalysis,exportReportPdf,regenerateSavedReport,viewReportRegenerations,';
  if (!js.includes(exposeMarker)) throw new Error('expose marker not found');
  js = js.replace(exposeMarker, exposeMarker + exposePatch);

  const aiButtonOld = '<el-button type="primary" @click="generateAiReportDraft">AI生成图文报告</el-button>';
  const aiButtonNew = '<div class="report-center-actions"><el-button type="primary" @click="generateAiReportDraft">AI生成图文报告</el-button><el-button @click="runReportAiAnalysis">AI分析</el-button></div>';
  if (!js.includes(aiButtonOld)) throw new Error('ai button marker not found');
  js = js.replace(aiButtonOld, aiButtonNew);

  const sourcePanelEnd = '</el-table></section><section class="panel report-module-panel">';
  const aiPanel = '</el-table><div v-if="reportAiAnalysis" class="report-ai-panel"><h3>AI分析与证据链提示</h3><p>{{ reportAiAnalysis.analysis }}</p><div v-if="reportAiAnalysis.emptyDataWarnings?.length" class="report-warning-list"><b>空数据约束</b><span v-for="item in reportAiAnalysis.emptyDataWarnings" :key="item">{{ item }}</span></div><div class="report-evidence-list"><span v-for="item in reportAiAnalysis.evidencePrompts" :key="item.module">{{ item.module }}：{{ item.prompt }}</span></div></div></section><section class="panel report-module-panel">';
  if (!js.includes(sourcePanelEnd)) throw new Error('source panel end marker not found');
  js = js.replace(sourcePanelEnd, aiPanel);

  const actionOld = '<el-table-column label="操作" width="290"><template #default="{row}"><el-button text @click="viewReport(row)">查看</el-button><el-button text @click="editReport(row)">编辑</el-button><el-button text @click="exportReportWord(row)">导出Word</el-button><el-button v-if="isSystemAdmin" text type="danger" @click="deleteReport(row)">删除</el-button></template></el-table-column>';
  const actionNew = '<el-table-column label="操作" width="430"><template #default="{row}"><el-button text @click="viewReport(row)">查看</el-button><el-button text @click="editReport(row)">编辑</el-button><el-button text @click="exportReportWord(row)">导出Word</el-button><el-button text @click="exportReportPdf(row)">导出PDF</el-button><el-button text @click="regenerateSavedReport(row)">重生成</el-button><el-button text @click="viewReportRegenerations(row)">记录</el-button><el-button v-if="isSystemAdmin" text type="danger" @click="deleteReport(row)">删除</el-button></template></el-table-column>';
  if (!js.includes(actionOld)) throw new Error('action column marker not found');
  js = js.replace(actionOld, actionNew);

  const dialogMarker = '<el-dialog v-model="reportEditDialog" title="编辑报告" width="760px">';
  const regenDialog = '<el-dialog v-model="reportRegenerationDialog" title="报告重生成记录" width="760px"><el-table :data="reportRegenerationRows" stripe><el-table-column prop="created_at" label="时间" width="150" /><el-table-column prop="action_type" label="动作" width="120" /><el-table-column prop="operator_name" label="操作人" width="120" /><el-table-column prop="before_status" label="原状态" width="100" /><el-table-column prop="ai_analysis" label="AI记录" min-width="260" show-overflow-tooltip /></el-table></el-dialog>';
  if (!js.includes(dialogMarker)) throw new Error('dialog marker not found');
  js = js.replace(dialogMarker, regenDialog + dialogMarker);
}

for (const marker of [...requiredBefore, '/reports/ai-analysis', '/export/pdf', '/regenerate', 'AI分析与证据链提示']) {
  if (!js.includes(marker)) throw new Error(`patched output missing marker: ${marker}`);
}

const newJsName = jsMatch[1].replace(/\.js$/, '-phase3.js');
fs.writeFileSync(path.join(distDir, 'assets', newJsName), js, 'utf8');
html = html.replace(jsMatch[1], newJsName);
fs.writeFileSync(indexPath, html, 'utf8');

console.log(JSON.stringify({
  js: newJsName,
  hasOpportunityCenter: js.includes('商机中心'),
  hasLoginLog: js.includes('登录日志'),
  hasOperationStats: js.includes('/reports/operation-stats'),
  hasAiAnalysis: js.includes('/reports/ai-analysis'),
  hasPdf: js.includes('/export/pdf'),
  hasRegenerate: js.includes('/regenerate')
}, null, 2));
