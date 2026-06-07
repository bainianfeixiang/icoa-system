const fs = require('fs');

const dist = 'C:/Users/world/icoa-system/stable-online-work/dist';
const input = `${dist}/assets/index-BiMDIg28-noreports.js`;
const output = `${dist}/assets/index-BiMDIg28-optracking.js`;
let s = fs.readFileSync(input, 'utf8');

function replaceOnce(search, replacement) {
  if (!s.includes(search)) {
    console.error('Missing patch target:', search);
    process.exit(1);
  }
  s = s.replace(search, replacement);
}

replaceOnce(
  'mobileTasks:"待办提醒",mobileAi:"AI助手"',
  'mobileTasks:"任务代办",operationTracking:"运营事务管理",mobileAi:"AI助手"'
);

replaceOnce(
  'F==="mobileTasks"&&Jg(),F.startsWith("knowledge")',
  'F==="mobileTasks"&&Jg(),F==="operationTracking"&&Ec(),F.startsWith("knowledge")'
);

replaceOnce(
  `<el-menu-item index="announcements">运营事务通知</el-menu-item>
          <el-menu-item index="mobileTasks">任务待办</el-menu-item>
          <el-menu-item v-if="can('contracts:view')" index="contracts">合同管理</el-menu-item>`,
  `<el-menu-item index="announcements">运营事务通知</el-menu-item>
          <el-menu-item index="operationTracking">运营事务管理</el-menu-item>
          <el-menu-item index="mobileTasks">任务代办</el-menu-item>
          <el-menu-item v-if="can('contracts:view')" index="contracts">合同管理</el-menu-item>`
);

const page = `
        <section v-if="active==='operationTracking'" class="report-management operation-tracking-page" style="height:calc(100vh - 96px);padding:0;overflow:hidden">
          <iframe src="/icoa/operation-tracking.html" title="运营事务管理" style="width:100%;height:100%;border:0;background:#f6f8fb"></iframe>
        </section>
`;

replaceOnce(
  `<section v-if="active==='files'">`,
  `${page}
        <section v-if="active==='files'">`
);

fs.writeFileSync(output, s, 'utf8');

const indexPath = `${dist}/index.html`;
let html = fs.readFileSync(indexPath, 'utf8');
html = html.replace('/icoa/assets/index-BiMDIg28-noreports.js', '/icoa/assets/index-BiMDIg28-optracking.js');
fs.writeFileSync(indexPath, html, 'utf8');

console.log(JSON.stringify({ output, length: s.length }, null, 2));
