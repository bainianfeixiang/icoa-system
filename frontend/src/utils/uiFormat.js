export function formatBackupSize(bytes) {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

export function money(value) {
  return Number(value || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function amountOf(value) {
  return Number(value || 0)
}

export function amountPercent(done, total) {
  const base = amountOf(total)
  if (!base) return 0
  return Math.max(0, Math.min(100, Math.round((amountOf(done) / base) * 100)))
}

export function progressTagType(value) {
  const text = String(value || '')
  if (text.includes('完成') || text.includes('已')) return 'success'
  if (text.includes('暂停') || text.includes('终止')) return 'info'
  if (text.includes('补') || text.includes('逾期') || text.includes('异常')) return 'warning'
  return 'primary'
}

export function barWidth(value, rows, field = 'value') {
  const max = Math.max(1, ...(rows || []).map(row => Number(row[field] || 0)))
  return `${Math.max(4, Number(value || 0) / max * 100)}%`
}

export function reviewTagType(value) {
  if (value === '逾期暂停') return 'danger'
  if (value === '15天预警') return 'danger'
  if (value === '30天预警') return 'warning'
  return 'primary'
}

export function reviewClass(value) {
  if (value === '逾期暂停') return 'danger'
  if (value === '15天预警') return 'urgent'
  if (value === '30天预警') return 'warning'
  return 'primary'
}

export function daysLeftText(days) {
  const value = Number(days || 0)
  if (value < 0) return `已逾期 ${Math.abs(value)} 天`
  if (value === 0) return '今天到期'
  return `还有 ${value} 天`
}
