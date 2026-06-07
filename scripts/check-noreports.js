const fs = require('fs');

const target = process.argv[2];
const s = fs.readFileSync(target, 'utf8');

console.log(JSON.stringify({
  reportCenterMenu: s.includes('index="reportCenter"'),
  reportsMenu: s.includes('index="reports"'),
  liveReportCenter: s.includes("active==='reportCenter'"),
  liveReports: s.includes("active==='reports'"),
  reportOverview: s.includes('周报/月报概览'),
  aiDialogMarkup: s.includes('<el-dialog v-model="aiReportDraftVisible"'),
  reportViewDialogMarkup: s.includes('<el-dialog v-model="reportViewDialog"'),
  reportEditDialogMarkup: s.includes('<el-dialog v-model="reportEditDialog"'),
  opportunities: s.includes('index="opportunities"'),
  announcements: s.includes('index="announcements"'),
  contracts: s.includes('index="contracts"'),
  loginLogs: s.includes('index="systemLoginLogs"'),
  badChar: s.includes('�')
}, null, 2));
