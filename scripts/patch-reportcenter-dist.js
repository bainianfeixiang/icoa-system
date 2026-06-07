const fs = require('fs');
const path = require('path');

const srcDir = path.resolve('restore-dist-1925');
const outDir = path.resolve('frontend/dist_reportcenter');
fs.rmSync(outDir, { recursive: true, force: true });
fs.cpSync(srcDir, outDir, { recursive: true });

const oldJs = 'index-BiMDIg28-annreader.js';
const newJs = 'index-BiMDIg28-reportcenter.js';
const jsPath = path.join(outDir, 'assets', oldJs);
let js = fs.readFileSync(jsPath, 'utf8');

const menuOld = '<el-menu-item index="reports">周报/月报管理</el-menu-item>';
const menuNew = '<el-menu-item index="reportCenter">运营报告中心</el-menu-item>\n          <el-menu-item index="reports">周报/月报管理</el-menu-item>';
if (!js.includes(menuOld)) {
  throw new Error('menu marker not found');
}
js = js.replace(menuOld, menuNew);

const sectionMarker = `        <section v-if="active==='reports'" class="report-management">`;
const reportCenterSection = `        <section v-if="active==='reportCenter'" class="operation-report-center">
          <div class="screen-title"><div><h1>运营报告中心</h1><p>运营周报/月报、工作周报和公司下周计划统一生成，保留商机管理、运营事务通知、登录日志等现有模块</p></div><div class="report-center-actions"><el-button @click="reportMode='周报';generateAiReportDraft()">生成运营周报</el-button><el-button type="primary" @click="reportMode='月报';generateAiReportDraft()">生成运营月报</el-button></div></div>
          <section class="panel report-center-hero"><div><h2>{{ dashboardPeriodText }}运营数据底稿</h2><p>数据来源：商机管理、项目台账、运营大屏、专题跟踪、合同管理。AI文字只基于当前系统数据生成，数据为空时不虚构内容。</p></div><div class="report-source-grid"><article><strong>商机管理</strong><span>商机数量、金额、阶段、转化</span></article><article><strong>合同管理</strong><span>落单合同、合同金额、回款节点</span></article><article><strong>项目台账</strong><span>项目阶段、进度、风险、负责人</span></article><article><strong>专题跟踪</strong><span>移动、联通、电信专利跟进</span></article></div></section>
          <div class="report-center-tabs"><button class="active">运营周报/月报</button><button>工作周报</button><button>公司下周计划</button></div>
          <section class="panel report-module-panel"><div class="report-module-head"><div><h2>运营周报/月报</h2><p>仅运营主管和系统管理员使用，围绕本周商机、落单、项目进展、运营商专利跟进生成图文报告</p></div><el-button type="primary" @click="generateAiReportDraft">AI生成图文报告</el-button></div><div class="report-metric-grid"><article><label>本期商机</label><b>{{ opportunities.length }}</b><span>预计金额 {{ money(opportunities.reduce((sum,row)=>sum+Number(row.amount||0),0)) }}</span></article><article><label>本期落单</label><b>{{ contracts.length }}</b><span>合同金额 {{ money(contracts.reduce((sum,row)=>sum+Number(row.contract_amount||row.amount||0),0)) }}</span></article><article><label>项目进展</label><b>{{ projects.length }}</b><span>项目台账当前记录</span></article><article><label>运营商专利</label><b>{{ operatorPatents.length || (dashboard.operatorPatentStatus?.total || 0) }}</b><span>移动/联通/电信专题</span></article></div><div class="report-chart-grid"><article><h3>商机阶段分布</h3><div v-for="row in opportunityFunnel" :key="row.stage" class="report-bar-row"><span>{{ row.stage }}</span><i><em :style="{width: barWidth(row.count, opportunityFunnel, 'count')}"></em></i><b>{{ row.count }}</b></div></article><article><h3>项目进展概览</h3><div v-for="row in projects.slice(0,6)" :key="row.id || row.project_name" class="report-line-row"><strong>{{ row.project_name || row.projectName || '未命名项目' }}</strong><span>{{ row.current_progress || row.currentStage || row.status || '推进中' }}</span></div></article></div><el-table :data="contracts.slice(0,6)" stripe><el-table-column prop="contract_no" label="合同编号" width="150" /><el-table-column prop="customer_name" label="客户名称" min-width="160" /><el-table-column prop="project_name" label="项目" min-width="180" /><el-table-column label="合同金额" width="130" align="right"><template #default="{row}">{{ money(row.contract_amount || row.amount) }}</template></el-table-column><el-table-column prop="contract_status" label="状态" width="110" /></el-table></section>
          <section class="panel report-module-panel"><div class="report-module-head"><div><h2>工作周报</h2><p>按周一至周日登记工作日报，AI汇总为工作周报</p></div><el-button @click="reportMode='周报';generateAiReportDraft()">AI总结工作周报</el-button></div><el-table :data="[{no:1,day:'周一',project:'认证资料归档',content:'完成客户交付资料核对与清单整理',due:'周一'},{no:2,day:'周二',project:'重点商机推进',content:'跟进报价确认与合同签署节点',due:'周二'},{no:3,day:'周三',project:'项目台账维护',content:'同步项目进度、风险和回款状态',due:'周三'},{no:4,day:'周四',project:'运营商专利专题',content:'梳理移动、联通、电信专利材料状态',due:'周四'},{no:5,day:'周五',project:'周报整理',content:'汇总本周完成事项与风险问题',due:'周五'}]" stripe><el-table-column prop="no" label="序号" width="80" /><el-table-column prop="day" label="日期" width="90" /><el-table-column prop="project" label="项目" min-width="160" /><el-table-column prop="content" label="完成内容" min-width="260" /><el-table-column prop="due" label="计划完成时间" width="130" /></el-table></section>
          <section class="panel report-module-panel"><div class="report-module-head"><div><h2>公司下周计划</h2><p>公司级统一计划，支持按表格维护并生成图文并茂的下周计划</p></div><el-button @click="reportMode='周报';generateAiReportDraft()">AI生成下周计划</el-button></div><el-table :data="[{no:1,project:'重点商机推进',task:'跟进报价确认和合同签署节点',due:'下周三',description:'商务、运营共同确认客户反馈'},{no:2,project:'项目交付',task:'完成临期项目资料归档和验收确认',due:'下周五',description:'优先处理交付临期和资料缺失项目'},{no:3,project:'运营商专利专题',task:'梳理移动、联通、电信专利材料状态',due:'下周五',description:'识别需补充交底书和查新报告的项目'}]" stripe><el-table-column prop="no" label="序号" width="80" /><el-table-column prop="project" label="项目" min-width="150" /><el-table-column prop="task" label="计划任务" min-width="240" /><el-table-column prop="due" label="预期结束时间" width="130" /><el-table-column prop="description" label="项目描述" min-width="220" /></el-table></section>
          <section class="panel report-module-panel"><div class="report-module-head"><div><h2>AI报告预览</h2><p>生成后可继续使用原报告草稿、提交、查看、编辑和导出能力</p></div><el-button @click="selectMenu('reports')">进入原周报/月报管理</el-button></div><div class="report-preview-list"><article v-for="section in reportDraftSections" :key="section.title"><strong>{{ section.title }}</strong><p>{{ section.content }}</p></article></div></section>
        </section>

`;
if (!js.includes(sectionMarker)) {
  throw new Error('section marker not found');
}
js = js.replace(sectionMarker, reportCenterSection + sectionMarker);
fs.writeFileSync(path.join(outDir, 'assets', newJs), js, 'utf8');
fs.rmSync(jsPath);

const indexPath = path.join(outDir, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
html = html.replace(oldJs, newJs);
fs.writeFileSync(indexPath, html, 'utf8');

const cssName = 'index-BpdZ93mX-annheight310.css';
const cssPath = path.join(outDir, 'assets', cssName);
let css = fs.readFileSync(cssPath, 'utf8');
css += `
.operation-report-center{display:grid;gap:16px}.report-center-actions{display:flex;gap:10px;flex-wrap:wrap}.report-center-hero{display:grid;grid-template-columns:minmax(260px,1.2fr) minmax(280px,1.8fr);gap:18px;align-items:start}.report-center-hero h2{margin:0 0 8px;color:#0f172a}.report-center-hero p{margin:0;color:#475569;line-height:1.7}.report-source-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.report-source-grid article{padding:12px;border:1px solid #dbeafe;border-radius:8px;background:#f8fbff}.report-source-grid strong{display:block;color:#1e40af;margin-bottom:5px}.report-source-grid span{font-size:12px;color:#64748b;line-height:1.5}.report-center-tabs{display:flex;gap:8px;padding:6px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;overflow:auto}.report-center-tabs button{border:0;background:transparent;color:#475569;padding:9px 14px;border-radius:6px;white-space:nowrap}.report-center-tabs button.active{background:#0f4bd8;color:#fff}.report-module-panel{display:grid;gap:14px}.report-module-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.report-module-head h2{margin:0 0 4px;color:#0f172a}.report-module-head p{margin:0;color:#64748b}.report-metric-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.report-metric-grid article{padding:14px;border:1px solid #e2e8f0;border-radius:8px;background:#fff}.report-metric-grid label{display:block;color:#64748b;font-size:12px}.report-metric-grid b{display:block;margin:6px 0;color:#0f172a;font-size:24px}.report-metric-grid span{font-size:12px;color:#475569}.report-chart-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.report-chart-grid article{padding:14px;border:1px solid #e2e8f0;border-radius:8px;background:#fff}.report-chart-grid h3{margin:0 0 12px;color:#0f172a}.report-bar-row{display:grid;grid-template-columns:96px 1fr 42px;gap:8px;align-items:center;margin:8px 0}.report-bar-row span,.report-line-row span{color:#64748b;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.report-bar-row i{height:8px;border-radius:999px;background:#e2e8f0;overflow:hidden}.report-bar-row em{display:block;height:100%;border-radius:999px;background:#0f4bd8}.report-bar-row b{font-size:12px;color:#0f172a;text-align:right}.report-line-row{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #f1f5f9}.report-line-row strong{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#0f172a}.report-preview-list{display:grid;gap:10px}.report-preview-list article{padding:12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc}.report-preview-list strong{display:block;margin-bottom:6px;color:#0f172a}.report-preview-list p{margin:0;color:#475569;line-height:1.7;white-space:pre-wrap}@media(max-width:900px){.report-center-hero,.report-chart-grid{grid-template-columns:1fr}.report-source-grid,.report-metric-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.report-module-head{display:grid}.report-bar-row{grid-template-columns:80px 1fr 34px}}@media(max-width:560px){.report-source-grid,.report-metric-grid{grid-template-columns:1fr}}
`;
fs.writeFileSync(cssPath, css, 'utf8');

console.log(outDir);
