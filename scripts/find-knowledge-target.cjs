const fs = require('fs');
const s = fs.readFileSync('C:/Users/world/icoa-system/stable-online-work/dist/assets/index-BiMDIg28-noreports.js', 'utf8');
for (const needle of ['knowledge-management', "['knowledgeHome'", 'includes(active)']) {
  const i = s.indexOf(needle);
  console.log('---', needle, i);
  console.log(s.slice(Math.max(0, i - 300), i + 500));
}
