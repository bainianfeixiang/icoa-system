export const certificationSubjectOptions = [
  'ISO9001 质量管理体系',
  'ISO14001 环境管理体系',
  'ISO45001 职业健康安全管理体系',
  'ISO27001 信息安全管理体系',
  'ISO20000 信息技术服务管理体系',
  'HSE 管理体系',
  'GJB9001C 武器装备质量管理体系',
  'CMMI',
  'ITSS',
  'CS 信息系统建设和服务能力',
  'DCMM 数据管理能力成熟度',
  '两化融合管理体系',
  '知识产权管理体系',
  '其他'
]

export function splitCertificationSubjects(value) {
  const raw = String(value || '').trim()
  if (!raw) return { selected: [], other: '' }
  let normalized = raw
    .replace(/三体系/g, 'ISO9001 质量管理体系、ISO14001 环境管理体系、ISO45001 职业健康安全管理体系')
    .replace(/[，,\/;；\n]+/g, '、')
  const parts = normalized.split('、').map(item => item.trim()).filter(Boolean)
  const selected = []
  const other = []
  for (const item of parts) {
    const option = certificationSubjectOptions.find(opt => opt !== '其他' && (opt === item || opt.startsWith(item) || item.startsWith(opt.split(' ')[0])))
    if (option && !selected.includes(option)) selected.push(option)
    else if (!other.includes(item)) other.push(item)
  }
  if (other.length && !selected.includes('其他')) selected.push('其他')
  return { selected, other: other.join('、') }
}



export function joinCertificationSubjects(selected, other) {
  const values = (selected || []).filter(item => item && item !== '其他')
  const custom = String(other || '').trim()
  if (custom) values.push(custom)
  return [...new Set(values)].join('、')
}


