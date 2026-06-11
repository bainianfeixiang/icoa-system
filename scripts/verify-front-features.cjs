const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const sourcePath = path.join(root, 'frontend', 'src', 'main.js')
const templatePath = path.join(root, 'frontend', 'src', 'app-template.js')
const distDir = path.join(root, 'frontend', 'dist', 'assets')

const source = [
  fs.readFileSync(sourcePath, 'utf8'),
  fs.existsSync(templatePath) ? fs.readFileSync(templatePath, 'utf8') : ''
].join('\n')
const distText = fs.existsSync(distDir)
  ? fs.readdirSync(distDir)
    .filter(name => name.endsWith('.js'))
    .map(name => fs.readFileSync(path.join(distDir, name), 'utf8'))
    .join('\n')
  : ''

const requiredSourceMarkers = [
  "active==='opportunities'",
  "index=\"announcements\"",
  "active==='announcements'",
  'opportunityStats',
  'publishedAnnouncements',
  '商机管理',
  '运营事务通知'
]

const requiredDistMarkers = [
  '商机管理',
  '运营事务通知',
  'opportunities',
  'announcements'
]

const missingSource = requiredSourceMarkers.filter(marker => !source.includes(marker))
const missingDist = requiredDistMarkers.filter(marker => !distText.includes(marker))

if (missingSource.length || missingDist.length) {
  console.error('Feature verification failed.')
  if (missingSource.length) console.error(`Missing from frontend source: ${missingSource.join(', ')}`)
  if (missingDist.length) console.error(`Missing from frontend/dist assets: ${missingDist.join(', ')}`)
  process.exit(1)
}

console.log('Feature verification passed: opportunity page and announcements are present.')
