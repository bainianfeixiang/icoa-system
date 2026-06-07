const fs = require('fs');
const path = require('path');

const distDir = process.argv[2];
if (!distDir) throw new Error('Usage: node patch-online-report-phase1.js <dist-dir>');

const indexPath = path.join(distDir, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
const jsMatch = html.match(/src="\/icoa\/assets\/([^"]+\.js)"/);
if (!jsMatch) throw new Error('main js not found in index.html');

const jsPath = path.join(distDir, 'assets', jsMatch[1]);
let js = fs.readFileSync(jsPath, 'utf8');

const requiredBefore = ['商机中心', '登录日志', '运营报告中心'];
for (const marker of requiredBefore) {
  if (!js.includes(marker)) throw new Error(`baseline missing marker: ${marker}`);
}

if (!js.includes('/export/word')) {
  const insertBefore = 'function o7(){var F;it.value=';
  const exportFn = 'async function rpWord(F){if(!F||!F.id||da(e.value)){xt.warning("请先保存报告后再导出Word");return}const de=await St.get(`/reports/${F.id}/export/word`,{responseType:"blob"}),Ze=new Blob([de.data],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}),jt=URL.createObjectURL(Ze),hn=document.createElement("a");hn.href=jt,hn.download=`${F.title||"报告"}.docx`,hn.click(),URL.revokeObjectURL(jt)}';
  if (!js.includes(insertBefore)) throw new Error('preview function marker not found');
  js = js.replace(insertBefore, exportFn + insertBefore);

  const exposeMarker = 'previewCurrentReport:o7,';
  if (!js.includes(exposeMarker)) throw new Error('return expose marker not found');
  js = js.replace(exposeMarker, exposeMarker + 'exportReportWord:rpWord,');

  const actionOld = '<el-table-column label="操作" width="220"><template #default="{row}"><el-button text @click="viewReport(row)">查看</el-button><el-button text @click="editReport(row)">编辑</el-button><el-button v-if="isSystemAdmin" text type="danger" @click="deleteReport(row)">删除</el-button></template></el-table-column>';
  const actionNew = '<el-table-column label="操作" width="290"><template #default="{row}"><el-button text @click="viewReport(row)">查看</el-button><el-button text @click="editReport(row)">编辑</el-button><el-button text @click="exportReportWord(row)">导出Word</el-button><el-button v-if="isSystemAdmin" text type="danger" @click="deleteReport(row)">删除</el-button></template></el-table-column>';
  if (!js.includes(actionOld)) throw new Error('report action column marker not found');
  js = js.replace(actionOld, actionNew);

  const draftButtonOld = '<el-button type="primary">导出Word</el-button>';
  const draftButtonNew = '<el-button type="primary" @click="previewCurrentReport">导出Word</el-button>';
  js = js.replace(draftButtonOld, draftButtonNew);
}

for (const marker of [...requiredBefore, '/export/word', 'exportReportWord']) {
  if (!js.includes(marker)) throw new Error(`patched output missing marker: ${marker}`);
}

const newJsName = jsMatch[1].replace(/\.js$/, '-phase1.js');
const newJsPath = path.join(distDir, 'assets', newJsName);
fs.writeFileSync(newJsPath, js, 'utf8');
html = html.replace(jsMatch[1], newJsName);
fs.writeFileSync(indexPath, html, 'utf8');

console.log(JSON.stringify({
  js: newJsName,
  hasOpportunityCenter: js.includes('商机中心'),
  hasLoginLog: js.includes('登录日志'),
  hasReportCenter: js.includes('运营报告中心'),
  hasExportWord: js.includes('/export/word')
}, null, 2));
