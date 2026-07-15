const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const frontend = path.join(root, 'frontend')
const source = ['src/main.js', 'src/app-template.js']
  .map(file => fs.readFileSync(path.join(frontend, file), 'utf8'))
  .join('\n')
const index = fs.readFileSync(path.join(frontend, 'dist', 'index.html'), 'utf8')
const assetsDir = path.join(frontend, 'dist', 'assets')
const dist = fs.readdirSync(assetsDir)
  .filter(name => name.endsWith('.js'))
  .map(name => fs.readFileSync(path.join(assetsDir, name), 'utf8'))
  .join('\n')

const required = [
  '私域客户档案',
  '客户实际需求',
  '客户实际需求五维评分',
  '需求雷达图',
  '转公海',
  '转商机',
  '客户画像',
  '报价单管理',
  '运营事务管理',
  '信息发布',
  '周报日报',
  '外采管理',
  '行政管理',
  '合同管理',
  '公司信息',
  '日报填报',
  '团队日报',
  '团队周报',
  '团队月报',
  '销售报告',
  '通知中心',
  '基础目标',
  '挑战目标',
  '基础目标完成率',
  '挑战目标完成率'
]
const missingSource = required.filter(marker => !source.includes(marker))
const missingDist = required.filter(marker => !dist.includes(marker))
const errors = []
if (missingSource.length) errors.push(`源码缺失: ${missingSource.join('、')}`)
if (missingDist.length) errors.push(`构建产物缺失: ${missingDist.join('、')}`)
if (!index.includes('boya-shaohua-logo.png')) errors.push('首页缺失博雅韶华图标')
if (!index.includes('/icoa/assets/')) errors.push('生产构建缺失 /icoa/ 子路径')
if (errors.length) {
  console.error(`RZ 发布门禁失败\n- ${errors.join('\n- ')}`)
  process.exit(1)
}
console.log('ICOA 发布门禁通过：客户需求、画像、报价单及运营事务模块均已固化。')
